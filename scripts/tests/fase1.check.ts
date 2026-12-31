import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aiBudgetAllows,
  drainJobs,
  enqueueJob,
  recordAiUsage,
  runRadarJob,
} from "../jobs.ts";
import {
  aiBudgetFor,
  buildRadar,
  jobIdempotencyKey,
  jobRetryDelayMinutes,
  summarizeAiUsage,
  type EditorialJob,
} from "../../src/lib/operacao.ts";
import { callGemini, QuotaError, setAiTelemetry } from "../../src/lib/pipeline-core.ts";

/** Banco falso mínimo: tabelas em memória + RPC de reserva igual ao patch 014. */
function fakeDb(opts: { missing?: boolean } = {}) {
  const jobs: Record<string, unknown>[] = [];
  const usage: Record<string, unknown>[] = [];
  const runs: Record<string, unknown>[] = [];
  let seq = 0;
  class Q {
    table: string;
    mode = "select";
    payload: any = null;
    head = false;
    eqs: [string, unknown][] = [];
    constructor(table: string) {
      this.table = table;
    }
    select(_c?: string, o: any = {}) {
      this.head = !!o.head;
      return this;
    }
    eq(col: string, val: unknown) {
      this.eqs.push([col, val]);
      return this;
    }
    gte() {
      return this;
    }
    in(col: string, vals: unknown[]) {
      this.eqs.push([col, vals]);
      return this;
    }
    order() {
      return this;
    }
    limit() {
      return this;
    }
    maybeSingle() {
      return Promise.resolve({ data: { last_run_at: new Date().toISOString() }, error: null });
    }
    update(v: any) {
      this.mode = "update";
      this.payload = v;
      return this;
    }
    insert(v: any) {
      this.mode = "insert";
      this.payload = v;
      return this;
    }
    rows() {
      return this.table === "editorial_jobs"
        ? jobs
        : this.table === "ai_usage"
          ? usage
          : this.table === "pipeline_runs"
            ? runs
            : [];
    }
    then(resolve: any) {
      if (opts.missing && (this.table === "editorial_jobs" || this.table === "ai_usage"))
        return resolve({
          data: null,
          count: null,
          error: { message: `relation "public.${this.table}" does not exist` },
        });
      const rows = this.rows();
      if (this.mode === "insert") {
        if (
          this.table === "editorial_jobs" &&
          jobs.some((j) => j.idempotency_key === this.payload.idempotency_key)
        )
          return resolve({ data: null, error: { message: "duplicate key value violates unique constraint" } });
        rows.push({ id: `id-${++seq}`, attempts: 0, max_attempts: 4, status: "queued", created_at: new Date().toISOString(), ...this.payload });
        return resolve({ data: null, error: null });
      }
      if (this.mode === "update") {
        for (const r of rows)
          if (this.eqs.every(([c, v]) => r[c] === v)) Object.assign(r, this.payload);
        return resolve({ data: null, error: null });
      }
      const filtered = rows.filter((r) => this.eqs.every(([c, v]) => (Array.isArray(v) ? v.includes(r[c]) : r[c] === v)));
      if (this.head) return resolve({ data: null, count: filtered.length, error: null });
      return resolve({ data: filtered, error: null });
    }
  }
  return {
    jobs,
    usage,
    runs,
    from: (t: string) => new Q(t),
    rpc: async (fn: string, args: any) => {
      if (opts.missing)
        return { data: null, error: { message: `function public.${fn} does not exist` } };
      const now = Date.now();
      const due = jobs
        .filter(
          (j: any) =>
            (!args._kinds || args._kinds.includes(j.kind)) &&
            ((["queued", "failed"].includes(j.status) && new Date(j.run_after).getTime() <= now) ||
              (j.status === "running" && j.locked_until && new Date(j.locked_until).getTime() < now)),
        )
        .sort((a: any, b: any) => a.priority - b.priority)
        .slice(0, args._limit);
      for (const j of due as any[]) {
        j.status = "running";
        j.attempts += 1;
        j.locked_until = new Date(now + 20 * 60_000).toISOString();
      }
      return { data: due, error: null };
    },
  };
}

test("fila: enfileirar não duplica trabalho igual e drenar conclui com resultado", async () => {
  const db = fakeDb();
  const now = new Date("2026-12-29T12:10:00Z");
  assert.equal(await enqueueJob(db as never, "completar_fatos", {}, now), true);
  assert.equal(await enqueueJob(db as never, "completar_fatos", {}, now), true);
  assert.equal(db.jobs.length, 1);
  assert.equal(db.jobs[0]!.idempotency_key, jobIdempotencyKey("completar_fatos", now));
  const drained = await drainJobs(db as never, {
    completar_fatos: async () => ({ atualizados: 2 }),
  });
  assert.deepEqual(drained, { done: 1, failed: 0 });
  assert.equal(db.jobs[0]!.status, "done");
  assert.deepEqual(db.jobs[0]!.result, { atualizados: 2 });
});

test("fila: falha agenda nova tentativa com espera crescente e esgota em dead", async () => {
  const db = fakeDb();
  await enqueueJob(db as never, "capas");
  (db.jobs[0] as any).max_attempts = 1;
  const drained = await drainJobs(db as never, {
    capas: async () => {
      throw new Error("Cloudflare fora do ar");
    },
  });
  assert.deepEqual(drained, { done: 0, failed: 1 });
  assert.equal(db.jobs[0]!.status, "dead");
  assert.match(String(db.jobs[0]!.last_error), /Cloudflare/);
  assert.equal(jobRetryDelayMinutes(1), 5);
  assert.equal(jobRetryDelayMinutes(2), 15);
  assert.equal(jobRetryDelayMinutes(9), 120);
});

test("fila: sem patch 014, drenar devolve null (fallback direto) e nada quebra", async () => {
  const db = fakeDb({ missing: true });
  assert.equal(await enqueueJob(db as never, "radar"), false);
  assert.equal(await drainJobs(db as never, { radar: async () => ({}) }), null);
  assert.equal(await aiBudgetAllows(db as never, "gerar"), true);
  await recordAiUsage(db as never, { provider: "gemini", model: "m", task: "gerar", status: "ok" });
});

test("orçamento: conta chamadas de hoje por tarefa e respeita env (capa tem fallback)", async () => {
  const db = fakeDb();
  for (let i = 0; i < 2; i++)
    await recordAiUsage(db as never, { provider: "gemini", model: "m", task: "capa", status: "ok" });
  assert.equal(await aiBudgetAllows(db as never, "capa", null, { AI_BUDGET_CAPA: "2" }), false);
  // 31/12/2026: caminho de publicação não é bloqueado pelo orçamento interno.
  assert.equal(await aiBudgetAllows(db as never, "gerar", null, { AI_BUDGET_GERAR: "2" }), true);
  assert.equal(aiBudgetFor("capa", {}), 40);
});

test("telemetria do callGemini: tarefa, tokens e orçamento estourado viram QuotaError", async () => {
  const events: unknown[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"ok":true}' }] } }],
        usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as never;
  try {
    setAiTelemetry((e) => events.push(e), async () => true);
    const out = await callGemini<{ ok: boolean }>({ apiKey: "k", model: "m", nicheId: "n1" }, "p", {}, 0.9, "auditar");
    assert.equal(out.ok, true);
    assert.equal((events[0] as any).task, "auditar");
    assert.equal((events[0] as any).totalTokens, 15);
    setAiTelemetry(null, async () => false);
    await assert.rejects(
      callGemini({ apiKey: "k", model: "m" }, "p", {}, 0.9, "gerar"),
      QuotaError,
    );
  } finally {
    setAiTelemetry(null);
    globalThis.fetch = originalFetch;
  }
});

test("radar: pendente velho, capa do fallback, sem dados e trabalho morto aparecem", () => {
  const now = new Date("2026-12-29T12:00:00Z");
  const items = buildRadar({
    now,
    posts: [
      { slug: "velho", status: "pending", created_at: "2026-12-27T12:00:00Z" },
      {
        slug: "com-pexels",
        status: "published",
        created_at: "2026-12-28T12:00:00Z",
        cover_url: "https://images.pexels.com/x.jpg",
        cover_credit: "Foto: Pexels",
        hero_facts: [{ value: "1" }],
        meta_description: "curta",
      },
    ],
    jobs: [
      {
        id: "j1",
        kind: "capas",
        status: "dead",
        priority: 30,
        idempotency_key: "capas:x",
        attempts: 4,
        max_attempts: 4,
        run_after: now.toISOString(),
        last_error: "cota",
        created_at: now.toISOString(),
      } as EditorialJob,
    ],
    aiToday: [
      { provider: "cloudflare", model: "flux", task: "capa", status: "quota", created_at: now.toISOString() },
    ],
    niches: [{ name: "Bolso", active: true, paused_reason: "falhas" }],
    lastRunAt: now.toISOString(),
  });
  const titles = items.map((i) => i.title);
  assert.ok(titles.includes("Posts em reparo automático"));
  assert.ok(titles.includes("Capas ainda em foto do fallback"));
  assert.ok(titles.includes("Artigos com menos de 3 dados de destaque"));
  assert.ok(titles.includes("Trabalhos de manutenção esgotados"));
  assert.ok(titles.includes("Cota de IA atingida hoje"));
  assert.equal(items[0]!.severity, "critico");
});

test("radar: snapshot grava pipeline_runs e resumo de IA soma por tarefa", async () => {
  const db = fakeDb();
  const result = await runRadarJob(db as never);
  assert.ok(Number(result.itens) >= 1);
  assert.equal(db.runs.length, 1);
  assert.equal(db.runs[0]!.step, "radar");
  const summary = summarizeAiUsage([
    { provider: "gemini", model: "m", task: "gerar", status: "ok", total_tokens: 100, latency_ms: 1000, created_at: "" },
    { provider: "gemini", model: "m", task: "gerar", status: "quota", total_tokens: 0, latency_ms: 500, created_at: "" },
    { provider: "cloudflare", model: "flux", task: "capa", status: "ok", neurons_estimate: 118, created_at: "" },
  ]);
  assert.equal(summary.find((s) => s.task === "gerar")!.quota, 1);
  assert.equal(summary.find((s) => s.task === "capa")!.neurons, 118);
});

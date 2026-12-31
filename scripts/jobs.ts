/**
 * Fase 1 inspirada no DeskcommCRM (29/12/2026) — lado do robô (Node):
 * fila explícita de manutenção, telemetria/orçamento de IA e snapshot do
 * radar editorial. Tudo com fallback: sem o patch 014 (tabelas ausentes),
 * cada função devolve "indisponível" e o robô segue no comportamento
 * anterior — manutenção direta, sem telemetria, sem quebrar cadência,
 * cluster ou o 100% automático.
 */
import {
  aiBudgetBlocksTask,
  aiBudgetFor,
  buildRadar,
  jobIdempotencyKey,
  jobRetryDelayMinutes,
  JOB_PRIORITY,
  type AiUsageRow,
  type EditorialJob,
  type JobKind,
  type RadarItem,
} from "../src/lib/operacao.ts";
import { startOfLocalDay } from "../src/lib/cadencia.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DB = any;

let warnedMissing = false;
function warnMissing(what: string, message: string) {
  if (warnedMissing) return;
  warnedMissing = true;
  console.warn(`(Fase 1 indisponível — rode o patch 014 no Supabase; ${what}: ${message})`);
}

const isMissingTable = (message: string) =>
  /editorial_jobs|ai_usage|claim_editorial_jobs|does not exist|schema cache/i.test(message);

/** Enfileira um trabalho de manutenção (idempotente por hora). false = sem tabela/fallback. */
export async function enqueueJob(
  db: DB,
  kind: JobKind,
  payload: Record<string, unknown> = {},
  now = new Date(),
): Promise<boolean> {
  try {
    if (kind !== "radar") {
      const { data: existing, error: checkError } = await db
        .from("editorial_jobs")
        .select("id")
        .eq("kind", kind)
        .in("status", ["queued", "running"])
        .limit(1);
      if (checkError) {
        if (isMissingTable(checkError.message)) warnMissing("fila", checkError.message);
        return false;
      }
      if (existing?.length) return true; // já há trabalho igual na fila/rodando
    }
    const { error } = await db.from("editorial_jobs").insert({
      kind,
      priority: JOB_PRIORITY[kind],
      payload,
      idempotency_key: jobIdempotencyKey(kind, now),
      run_after: now.toISOString(),
    });
    if (error) {
      if (/duplicate|unique/i.test(error.message)) return true; // já enfileirado nesta hora
      if (isMissingTable(error.message)) warnMissing("fila", error.message);
      else console.warn(`fila: não foi possível enfileirar ${kind}: ${error.message}`);
      return false;
    }
    return true;
  } catch (e) {
    warnMissing("fila", e instanceof Error ? e.message : String(e));
    return false;
  }
}

/** Reserva até `limit` trabalhos vencidos. null = fila indisponível (fallback direto). */
export async function claimJobs(db: DB, limit = 3, kinds?: JobKind[]): Promise<EditorialJob[] | null> {
  try {
    const { data, error } = await db.rpc("claim_editorial_jobs", {
      _limit: limit,
      _lease_minutes: 20,
      _kinds: kinds?.length ? kinds : null,
    });
    if (error) {
      if (isMissingTable(error.message)) warnMissing("fila", error.message);
      else console.warn(`fila: reserva falhou: ${error.message}`);
      return null;
    }
    return data == null ? null : (data as EditorialJob[]);
  } catch (e) {
    warnMissing("fila", e instanceof Error ? e.message : String(e));
    return null;
  }
}

export async function finishJob(
  db: DB,
  job: EditorialJob,
  result: Record<string, unknown>,
): Promise<void> {
  try {
    await db
      .from("editorial_jobs")
      .update({
        status: "done",
        result,
        last_error: null,
        locked_until: null,
        finished_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
  } catch {
    /* fechar trabalho nunca derruba a rodada */
  }
}

export async function failJob(db: DB, job: EditorialJob, message: string): Promise<void> {
  const dead = job.attempts >= job.max_attempts;
  try {
    await db
      .from("editorial_jobs")
      .update({
        status: dead ? "dead" : "failed",
        last_error: message.slice(0, 1000),
        locked_until: null,
        run_after: new Date(Date.now() + jobRetryDelayMinutes(job.attempts) * 60_000).toISOString(),
        finished_at: dead ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    console.warn(
      `fila: ${job.kind} falhou (tentativa ${job.attempts}/${job.max_attempts})${dead ? " — esgotado, fica no radar" : ", nova tentativa agendada"}: ${message.slice(0, 200)}`,
    );
  } catch {
    /* idem */
  }
}

export type JobHandler = (job: EditorialJob) => Promise<Record<string, unknown>>;

/**
 * Drena a fila com os handlers conhecidos. Trabalho de tipo desconhecido
 * falha com motivo (nunca some em silêncio). Devolve null se a fila está
 * indisponível — quem chama cai no caminho direto antigo.
 */
export async function drainJobs(
  db: DB,
  handlers: Partial<Record<JobKind, JobHandler>>,
  opts: { limit?: number; hasTime?: () => boolean; kinds?: JobKind[] } = {},
): Promise<{ done: number; failed: number } | null> {
  const jobs = await claimJobs(db, opts.limit ?? 3, opts.kinds);
  if (jobs === null) return null;
  let done = 0;
  let failed = 0;
  for (const job of jobs) {
    if (opts.hasTime && !opts.hasTime()) {
      // Sem tempo nesta rodada: devolve para a fila sem gastar tentativa extra.
      await db
        .from("editorial_jobs")
        .update({ status: "queued", locked_until: null, attempts: Math.max(0, job.attempts - 1) })
        .eq("id", job.id);
      continue;
    }
    const handler = handlers[job.kind as JobKind];
    if (!handler) {
      failed++;
      await failJob(db, job, `sem handler para o trabalho "${job.kind}" nesta versão do robô`);
      continue;
    }
    try {
      const result = await handler(job);
      done++;
      await finishJob(db, job, result);
      console.log(`🧰 fila: ${job.kind} concluído ${JSON.stringify(result).slice(0, 160)}`);
    } catch (e) {
      failed++;
      await failJob(db, job, e instanceof Error ? e.message : String(e));
    }
  }
  return { done, failed };
}

// ---------------------------------------------------------------------------
// Telemetria e orçamento de IA
// ---------------------------------------------------------------------------

export interface AiCallRecord {
  provider: string;
  model: string;
  task: string;
  status: "ok" | "error" | "quota";
  nicheId?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  neuronsEstimate?: number | null;
  latencyMs?: number | null;
  error?: string | null;
}

/** Registra uma chamada de IA. Sem tabela, só avisa uma vez e segue. */
export async function recordAiUsage(db: DB, rec: AiCallRecord): Promise<void> {
  try {
    const { error } = await db.from("ai_usage").insert({
      provider: rec.provider,
      model: rec.model,
      task: rec.task,
      status: rec.status,
      niche_id: rec.nicheId ?? null,
      input_tokens: rec.inputTokens ?? null,
      output_tokens: rec.outputTokens ?? null,
      total_tokens: rec.totalTokens ?? null,
      neurons_estimate: rec.neuronsEstimate ?? null,
      latency_ms: rec.latencyMs ?? null,
      error: rec.error ? rec.error.slice(0, 500) : null,
    });
    if (error && isMissingTable(error.message)) warnMissing("telemetria de IA", error.message);
  } catch (e) {
    warnMissing("telemetria de IA", e instanceof Error ? e.message : String(e));
  }
}

/**
 * Orçamento diário por tarefa: true se ainda pode chamar. Sem tabela ou
 * com erro de leitura, libera (telemetria nunca bloqueia publicação por
 * falha própria). Conta chamadas de hoje no fuso do site.
 */
export async function aiBudgetAllows(
  db: DB,
  task: string,
  timezone?: string | null,
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  // 31/12/2026: tarefa do caminho de publicação nunca é bloqueada pelo
  // orçamento interno (telemetria/alerta no painel) — e nem consulta o
  // banco para isso, o que também corta egress/logs por chamada.
  if (!aiBudgetBlocksTask(task)) return true;
  try {
    const since = startOfLocalDay(new Date(), timezone).toISOString();
    const { count, error } = await db
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .eq("task", task)
      .gte("created_at", since);
    if (error) {
      if (isMissingTable(error.message)) warnMissing("orçamento de IA", error.message);
      return true;
    }
    return (count ?? 0) < aiBudgetFor(task, env);
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------------------
// Radar editorial (snapshot do robô)
// ---------------------------------------------------------------------------

/** Lê o estado atual e monta o radar. Erro de leitura vira item, não exceção. */
export async function radarSnapshot(
  db: DB,
  opts: { windowOpenWithoutPost?: boolean; windowLabel?: string } = {},
): Promise<RadarItem[]> {
  const since = startOfLocalDay(new Date()).toISOString();
  const [posts, jobs, ai, niches, status] = await Promise.all([
    db
      .from("posts")
      .select("slug,title,status,created_at,published_at,cover_url,cover_credit,hero_facts,meta_description")
      .in("status", ["published", "pending"])
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("editorial_jobs")
      .select("id,kind,status,attempts,max_attempts,locked_until,created_at,last_error")
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("ai_usage")
      .select("task,status,total_tokens,neurons_estimate,latency_ms,created_at")
      .gte("created_at", since)
      .limit(500),
    db.from("niches").select("name,active,paused_reason,next_run_at"),
    db.from("robot_status").select("last_run_at").eq("id", 1).maybeSingle(),
  ]);
  return buildRadar({
    now: new Date(),
    posts: posts.data ?? [],
    jobs: jobs.error ? [] : ((jobs.data ?? []) as EditorialJob[]),
    aiToday: ai.error ? [] : ((ai.data ?? []) as AiUsageRow[]),
    niches: niches.data ?? [],
    windowOpenWithoutPost: opts.windowOpenWithoutPost,
    windowLabel: opts.windowLabel,
    lastRunAt: status.data?.last_run_at ?? null,
  });
}

/**
 * Retenção dos logs operacionais (30/12/2026): pipeline_runs/ai_usage/
 * editorial_jobs cresciam para sempre. O radar (a cada 6 h) apaga o que
 * passou da janela útil — tentativas de cluster/reprocesso olham dias,
 * não meses. Falha de limpeza nunca derruba a rodada.
 */
export async function pruneOperationalLogs(db: DB, now = new Date()): Promise<void> {
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  try {
    await db.from("pipeline_runs").delete().lt("created_at", daysAgo(90));
    await db.from("ai_usage").delete().lt("created_at", daysAgo(90));
    await db
      .from("editorial_jobs")
      .delete()
      .in("status", ["done", "dead"])
      .lt("created_at", daysAgo(30));
  } catch {
    /* retenção é faxina, não caminho crítico */
  }
}

/** Handler do trabalho "radar": grava o snapshot em pipeline_runs (passo radar). */
export async function runRadarJob(
  db: DB,
  opts: { windowOpenWithoutPost?: boolean; windowLabel?: string } = {},
): Promise<Record<string, unknown>> {
  await pruneOperationalLogs(db);
  const items = await radarSnapshot(db, opts);
  const criticos = items.filter((i) => i.severity === "critico");
  const resumo = items.map((i) => `[${i.severity}] ${i.title} (${i.count})`).join(" · ");
  try {
    await db.from("pipeline_runs").insert({
      niche_id: null,
      step: "radar",
      status: criticos.length ? "error" : "ok",
      message: `Radar editorial: ${resumo}`.slice(0, 2000),
      source: "robot",
    });
  } catch {
    /* log do radar nunca derruba a rodada */
  }
  console.log(`📡 Radar editorial: ${resumo}`);
  return { itens: items.length, criticos: criticos.length, resumo: resumo.slice(0, 500) };
}

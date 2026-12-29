import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Panel } from "./AdminApp";
import {
  CADENCE_MAX_PER_DAY,
  describeCadence,
  evaluateCadence,
  startOfLocalDay,
} from "@/lib/cadencia";
import {
  buildRadar,
  summarizeAiUsage,
  summarizeJobs,
  JOB_LABELS,
  type AiUsageRow,
  type EditorialJob,
} from "@/lib/operacao";

const db = () => supabase!;
const STALE_MIN = 60; // o robô tenta a cada ~5 min; 1 h sem nada já merece atenção
const REFRESH = 300_000; // 5 min (30/12/2026: polling de 1 min pesava egress/logs do Supabase)

interface RobotStatus {
  last_run_at: string | null;
  last_result: string;
  last_publish_at: string | null;
  last_error: string;
  last_error_at: string | null;
}
interface SiteState {
  content_changed_at: string;
  deploy_requested_at: string;
}
interface NicheRow {
  id: string;
  name: string;
  active: boolean;
  paused_reason: string | null;
  next_run_at: string;
}
interface PendingRow {
  id: string;
  title: string;
  slug: string;
  created_at: string;
  niche: { name: string; require_review: boolean; sensitive: boolean } | null;
}
interface ErrorRow {
  id: string;
  step: string;
  message: string | null;
  created_at: string;
  niche: { name: string } | null;
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR") : "—");

function ago(iso: string | null | undefined) {
  if (!iso) return "nunca";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  if (min < 60 * 48) return `há ${Math.round(min / 60)} h`;
  return `há ${Math.round(min / 1440)} dias`;
}

const tones = {
  green: "border-green-600 bg-green-50 text-green-900",
  amber: "border-amber-500 bg-amber-50 text-amber-900",
  red: "border-red-600 bg-red-50 text-red-900",
} as const;

function nicheState(n: NicheRow) {
  if (!n.active) return { label: "Desativado", cls: "bg-secondary text-muted-foreground" };
  if (n.paused_reason) return { label: "Pausado", cls: "bg-red-100 text-red-800" };
  if (new Date(n.next_run_at).getTime() <= Date.now())
    return { label: "Na fila — publica na próxima rodada", cls: "bg-amber-100 text-amber-900" };
  return { label: "Aguardando a hora", cls: "bg-green-100 text-green-900" };
}

export function HealthTab() {
  const status = useQuery({
    queryKey: ["health-status"],
    refetchInterval: REFRESH,
    queryFn: async () => {
      const r = await db().from("robot_status").select("*").eq("id", 1).maybeSingle();
      return { row: (r.data as RobotStatus | null) ?? null, missing: !!r.error };
    },
  });
  const site = useQuery({
    queryKey: ["health-site"],
    refetchInterval: REFRESH,
    queryFn: async () =>
      ((await db().from("site_state").select("*").eq("id", 1).maybeSingle())
        .data as SiteState | null) ?? null,
  });
  const niches = useQuery({
    queryKey: ["health-niches"],
    refetchInterval: REFRESH,
    queryFn: async () =>
      ((
        await db()
          .from("niches")
          .select("id,name,active,paused_reason,next_run_at")
          .order("sort_order")
          .order("name")
      ).data ?? []) as NicheRow[],
  });
  const lastPosts = useQuery({
    queryKey: ["health-last-posts"],
    refetchInterval: REFRESH,
    queryFn: async () => {
      const { data } = await db()
        .from("posts")
        .select("niche_id,published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(300);
      const map: Record<string, string> = {};
      for (const p of (data ?? []) as { niche_id: string | null; published_at: string | null }[]) {
        if (p.niche_id && p.published_at && !(p.niche_id in map)) map[p.niche_id] = p.published_at;
      }
      return map;
    },
  });
  const cadence = useQuery({
    queryKey: ["health-cadence"],
    refetchInterval: REFRESH,
    queryFn: async () => {
      const { data: settings } = await db()
        .from("site_settings")
        .select("timezone")
        .eq("id", 1)
        .maybeSingle();
      const timezone = (settings as { timezone?: string } | null)?.timezone;
      const { data: posts } = await db()
        .from("posts")
        .select("published_at")
        .eq("status", "published")
        .gte("published_at", startOfLocalDay(new Date(), timezone).toISOString())
        .order("published_at", { ascending: true })
        .limit(100);
      return evaluateCadence(
        new Date(),
        ((posts ?? []) as { published_at: string }[]).map((p) => p.published_at),
        timezone,
      );
    },
  });
  const pending = useQuery({
    queryKey: ["health-pending"],
    refetchInterval: REFRESH,
    queryFn: async () => {
      const { data: posts } = await db()
        .from("posts")
        .select("id,title,slug,created_at,niche:niches(name,require_review,sensitive)")
        .eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(100);
      const rows = (posts ?? []) as unknown as PendingRow[];
      // Motivo resumido: último log de publicação/reprocessamento de cada slug.
      const motivos = new Map<string, string>();
      if (rows.length) {
        const { data: runs } = await db()
          .from("pipeline_runs")
          .select("step,message,created_at")
          .in("step", ["publish", "reprocess"])
          .order("created_at", { ascending: false })
          .limit(300);
        for (const post of rows) {
          const run = (runs ?? []).find((r: { message?: string | null }) =>
            String(r.message ?? "").includes(post.slug),
          );
          if (run?.message) {
            const texto = String(run.message)
              .replace(/^Aguardando revisão:\s*\S+\s*—\s*/, "")
              .replace(/^post [^:]+:\s*tentativa \d+ — continua em revisão:\s*\S+\s*—\s*/, "");
            motivos.set(post.id, texto.split(" | avisos:")[0]!.slice(0, 300));
          }
        }
      }
      return rows.map((post) => ({ ...post, motivo: motivos.get(post.id) ?? "" }));
    },
  });
  // Fase 1 (29/12/2026): fila, radar e telemetria de IA. Sem o patch 014,
  // as consultas falham e o painel mostra só o aviso — nada quebra.
  const fase1 = useQuery({
    queryKey: ["health-fase1"],
    refetchInterval: REFRESH,
    queryFn: async () => {
      const since = startOfLocalDay(new Date()).toISOString();
      const [jobs, ai, posts] = await Promise.all([
        db()
          .from("editorial_jobs")
          .select("id,kind,status,attempts,max_attempts,locked_until,created_at,last_error,result")
          .order("created_at", { ascending: false })
          .limit(50),
        db()
          .from("ai_usage")
          .select("provider,model,task,status,total_tokens,neurons_estimate,latency_ms,error,created_at")
          .gte("created_at", since)
          .limit(500),
        db()
          .from("posts")
          .select("slug,title,status,created_at,published_at,cover_url,cover_credit,hero_facts,meta_description")
          .in("status", ["published", "pending"])
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      return {
        missing: !!(jobs.error || ai.error),
        jobs: (jobs.data ?? []) as EditorialJob[],
        ai: (ai.data ?? []) as AiUsageRow[],
        posts: posts.data ?? [],
      };
    },
  });
  const errors = useQuery({
    queryKey: ["health-errors"],
    refetchInterval: REFRESH,
    queryFn: async () =>
      ((
        await db()
          .from("pipeline_runs")
          .select("id,step,message,created_at,niche:niches(name)")
          .eq("status", "error")
          .order("created_at", { ascending: false })
          .limit(8)
      ).data ?? []) as unknown as ErrorRow[],
  });

  const row = status.data?.row ?? null;
  const missing = status.data?.missing ?? false;
  const ageMin = row?.last_run_at
    ? (Date.now() - new Date(row.last_run_at).getTime()) / 60000
    : null;
  const stale = ageMin != null && ageMin > STALE_MIN;
  const tone: keyof typeof tones = missing || ageMin == null ? "amber" : stale ? "red" : "green";
  const headline = status.isLoading
    ? "Carregando…"
    : missing
      ? "O painel de saúde ainda não foi ativado: rode o patch SQL 002 no Supabase."
      : ageMin == null
        ? "O robô ainda não registrou nenhuma execução."
        : stale
          ? `O robô parece parado: última execução ${ago(row?.last_run_at)} (o esperado é de 5 em 5 minutos).`
          : `Robô ativo — última execução ${ago(row?.last_run_at)}.`;

  const cad = cadence.data ?? null;
  const nextNiche = [...(niches.data ?? [])]
    .filter((n) => n.active && !n.paused_reason)
    .sort((a, b) => new Date(a.next_run_at).getTime() - new Date(b.next_run_at).getTime())[0];
  const changedAt = site.data ? new Date(site.data.content_changed_at).getTime() : 0;
  const requestedAt = site.data ? new Date(site.data.deploy_requested_at).getTime() : 0;
  const waitingDeploy = !!site.data && changedAt > requestedAt;
  const radar = fase1.data && !fase1.data.missing
    ? buildRadar({
        now: new Date(),
        posts: fase1.data.posts as never,
        jobs: fase1.data.jobs,
        aiToday: fase1.data.ai,
        niches: niches.data ?? [],
        windowOpenWithoutPost: !!cad?.canPublish && cad.publishedToday === 0,
        windowLabel: cad ? `Janela das ${cad.currentWindow}h` : undefined,
        lastRunAt: row?.last_run_at ?? null,
      })
    : [];
  const jobCounts = summarizeJobs(fase1.data?.jobs ?? []);
  const aiSummary = summarizeAiUsage(fase1.data?.ai ?? []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black">Saúde do robô</h1>

      <div className={`border-l-4 p-4 text-sm font-semibold ${tones[tone]}`}>
        {headline}
        {stale && (
          <p className="mt-2 font-normal">
            Abra o GitHub → Actions → "Robô de posts" e veja o último resultado. O GitHub desliga
            agendamentos de repositório público depois de 60 dias sem atividade; o workflow "Manter
            agendamentos ativos" existe para evitar isso (se estiver desligado, ative-o em Actions).
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Robô">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Última execução
              </dt>
              <dd>
                {when(row?.last_run_at ?? null)}
                {row?.last_result ? (
                  <span className="block text-muted-foreground">{row.last_result}</span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Último post publicado pelo robô
              </dt>
              <dd>{when(row?.last_publish_at ?? null)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Último erro
              </dt>
              <dd>
                {row?.last_error ? (
                  <>
                    {when(row.last_error_at)}
                    <span className="block break-words text-red-700">{row.last_error}</span>
                  </>
                ) : (
                  "Nenhum registrado"
                )}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Site">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Atualização do site
              </dt>
              <dd>
                {!site.data
                  ? "Indisponível (rode o patch SQL 002)."
                  : waitingDeploy
                    ? "Há mudanças aguardando publicação — entram no ar na próxima rodada do robô."
                    : "Site em dia com o conteúdo."}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Cadência de publicação (2 por dia, 9h e 15h)
              </dt>
              <dd>
                {!cad
                  ? "Carregando…"
                  : `${cad.publishedToday}/${CADENCE_MAX_PER_DAY} publicado(s) hoje · ${describeCadence(cad)}`}
                {cad ? (
                  <span className="block text-muted-foreground">
                    {cad.canPublish
                      ? `Janela das ${cad.currentWindow}h aberta agora (${cad.timezone}).`
                      : `Próxima janela: ${when(cad.nextWindowAt)} (${cad.timezone}).`}
                    {nextNiche ? ` Próximo nicho da fila: ${nextNiche.name}.` : ""}
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Posts em reparo automático
              </dt>
              <dd>
                {pending.data?.length ?? 0}
                {(pending.data?.length ?? 0) >= 100 ? "+" : ""}
              </dd>
            </div>
          </dl>
        </Panel>
      </div>

      <Panel title="Posts em reparo automático">
        {(pending.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum post em reparo. O robô corrige, reescreve ou descarta sozinho e reprocessa o
            pendente mais antigo a cada rodada.
          </p>
        ) : (
          <ul className="divide-y text-sm">
            {(pending.data ?? []).map((post) => {
              const ageHours = (Date.now() - new Date(post.created_at).getTime()) / 3_600_000;
              const velho = ageHours > 24;
              return (
                <li
                  key={post.id}
                  className={`py-3 ${velho ? "border-l-4 border-red-600 bg-red-50 px-3" : ""}`}
                >
                  <span className="font-semibold">{post.title}</span>{" "}
                  <span className="text-muted-foreground">
                    · {post.niche?.name ?? "—"} · aguardando {ago(post.created_at)}
                    {velho ? " (mais de 24 h — precisa de atenção)" : ""}
                  </span>
                  <span className="block text-xs text-muted-foreground">/{post.slug}</span>
                  {cad &&
                  !cad.canPublish &&
                  !post.niche?.require_review &&
                  !post.niche?.sensitive ? (
                    <span className="mt-1 block text-amber-800">
                      Aguardando janela de publicação — o robô reprocessa na próxima janela livre (
                      {when(cad.nextWindowAt)}), sem furar a cadência de 2 por dia.
                    </span>
                  ) : null}
                  {post.motivo ? (
                    <span className="mt-1 block break-words text-red-700">{post.motivo}</span>
                  ) : (
                    <span className="mt-1 block text-muted-foreground">
                      Motivo não registrado no log; abra Posts → Revisão para conferir.
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Radar editorial — nada morre no silêncio">
        {fase1.data?.missing ? (
          <p className="text-sm text-muted-foreground">
            Fase 1 ainda não ativada: rode o patch SQL 014 no Supabase para ligar a fila de
            manutenção, o radar e a telemetria de IA. Sem ele, o robô segue no comportamento
            anterior.
          </p>
        ) : radar.length === 0 ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <ul className="divide-y text-sm">
            {radar.map((item) => (
              <li key={item.title} className="py-2">
                <span
                  className={`mr-2 inline-block px-2 py-0.5 text-xs font-bold ${
                    item.severity === "critico"
                      ? "bg-red-100 text-red-800"
                      : item.severity === "atencao"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-green-100 text-green-900"
                  }`}
                >
                  {item.severity === "critico" ? "Crítico" : item.severity === "atencao" ? "Atenção" : "Em dia"}
                </span>
                <span className="font-semibold">{item.title}</span>
                {item.count ? <span className="text-muted-foreground"> · {item.count}</span> : null}
                <span className="block text-muted-foreground">{item.detail}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          O radar não é fila de revisão: cada item é resolvido pelo robô sozinho (reparo,
          manutenção ou próxima janela).
        </p>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Fila de trabalhos de manutenção">
          {fase1.data?.missing ? (
            <p className="text-sm text-muted-foreground">Aguardando o patch 014.</p>
          ) : (
            <>
              <p className="text-sm">
                Na fila: <strong>{jobCounts.queued ?? 0}</strong> · rodando:{" "}
                <strong>{jobCounts.running ?? 0}</strong> · aguardando tentativa:{" "}
                <strong>{jobCounts.failed ?? 0}</strong> · esgotados:{" "}
                <strong>{jobCounts.dead ?? 0}</strong> · concluídos (últimos 100):{" "}
                <strong>{jobCounts.done ?? 0}</strong>
              </p>
              <ul className="mt-3 divide-y text-sm">
                {(fase1.data?.jobs ?? []).slice(0, 8).map((job) => (
                  <li key={job.id} className="py-2">
                    <span className="font-semibold">{JOB_LABELS[job.kind] ?? job.kind}</span>{" "}
                    <span className="text-muted-foreground">
                      · {job.status} · tentativa {job.attempts}/{job.max_attempts} · {ago(job.created_at)}
                    </span>
                    {job.last_error ? (
                      <span className="block break-words text-red-700">{job.last_error.slice(0, 240)}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {(fase1.data?.jobs ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum trabalho ainda — a próxima rodada do robô enfileira fatos, capas e radar.
                </p>
              ) : null}
            </>
          )}
        </Panel>

        <Panel title="IA hoje — chamadas e orçamento por tarefa">
          {fase1.data?.missing ? (
            <p className="text-sm text-muted-foreground">Aguardando o patch 014.</p>
          ) : aiSummary.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma chamada registrada hoje ainda. Cada chamada do Gemini/Cloudflare entra aqui
              com tarefa, tokens/neurons estimados e latência — sem chave nem prompt.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Tarefa</th>
                    <th className="py-2 pr-3">Chamadas</th>
                    <th className="py-2 pr-3">Erros/cota</th>
                    <th className="py-2 pr-3">Tokens/neurons</th>
                    <th className="py-2">Orçamento</th>
                  </tr>
                </thead>
                <tbody>
                  {aiSummary.map((row) => (
                    <tr key={row.task} className="border-t align-top">
                      <td className="py-2 pr-3 font-semibold">{row.label}</td>
                      <td className="py-2 pr-3">{row.calls}</td>
                      <td className="py-2 pr-3">
                        {row.errors}/{row.quota}
                      </td>
                      <td className="py-2 pr-3">
                        {row.tokens.toLocaleString("pt-BR")}
                        {row.neurons ? ` · ~${row.neurons.toLocaleString("pt-BR")} neurons` : ""}
                        {row.avgLatencyMs != null ? (
                          <span className="block text-xs text-muted-foreground">
                            latência média {(row.avgLatencyMs / 1000).toFixed(1)}s
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2">
                        {row.calls}/{row.budget} ({row.budgetUsedPct}%)
                        <span className="mt-1 block h-1.5 w-24 bg-secondary">
                          <span
                            className={`block h-full ${row.budgetUsedPct >= 90 ? "bg-red-600" : "bg-green-600"}`}
                            style={{ width: `${row.budgetUsedPct}%` }}
                          />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Nichos">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Nicho</th>
                <th className="py-2 pr-4">Situação</th>
                <th className="py-2 pr-4">Próxima publicação</th>
                <th className="py-2">Último post</th>
              </tr>
            </thead>
            <tbody>
              {(niches.data ?? []).map((n) => {
                const st = nicheState(n);
                return (
                  <tr key={n.id} className="border-t align-top">
                    <td className="py-2 pr-4 font-semibold">{n.name}</td>
                    <td className="py-2 pr-4">
                      <span className={`inline-block px-2 py-0.5 text-xs font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                      {n.paused_reason ? (
                        <span className="mt-1 block max-w-md break-words text-xs text-red-700">
                          {n.paused_reason}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-4">{when(n.next_run_at)}</td>
                    <td className="py-2">{ago(lastPosts.data?.[n.id])}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          A hora marcada é quando o assunto entra na fila. A publicação segue a cadência de 2 por
          dia, um artigo às 9h e um às 15h no fuso do site: mesmo com vários nichos vencidos, sai um
          por janela, o mais atrasado primeiro, e os demais esperam a janela seguinte. O GitHub
          dispara as rodadas com alguns minutos de atraso e, quando está sobrecarregado, pula
          horários; a janela continua aberta até a próxima, então o artigo do horário sai na
          primeira rodada que conseguir rodar.
        </p>
      </Panel>

      <Panel title="Erros recentes do pipeline">
        {(errors.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum erro registrado.</p>
        ) : (
          <ul className="divide-y text-sm">
            {(errors.data ?? []).map((e) => (
              <li key={e.id} className="py-2">
                <span className="font-semibold">{e.niche?.name ?? "—"}</span> · {e.step} ·{" "}
                <span className="text-muted-foreground">{when(e.created_at)}</span>
                <span className="block break-words text-red-700">
                  {(e.message ?? "").slice(0, 300)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

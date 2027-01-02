/**
 * Fase 1 inspirada no DeskcommCRM (29/12/2026): lógica operacional pura,
 * compartilhada pelo robô (Node) e pela Saúde do robô (navegador).
 * Sem imports de propósito — entra no bundle do admin sem arrastar o robô.
 *
 * Três peças:
 *  - fila explícita de trabalhos de manutenção (`editorial_jobs`);
 *  - radar editorial: "nada morre no silêncio" sem virar fila de revisão humana;
 *  - telemetria/orçamento de IA por tarefa (`ai_usage`).
 *
 * A publicação em si NÃO entra na fila: cadência, reserva do cluster e o
 * 100% automático continuam donos da janela. A fila carrega manutenção
 * (fatos, capas, radar), que hoje disputava orçamento dentro da rodada.
 */

export type JobKind = "completar_fatos" | "capas" | "radar";
export type JobStatus = "queued" | "running" | "done" | "failed" | "dead";

export interface EditorialJob {
  id: string;
  kind: JobKind | string;
  status: JobStatus | string;
  priority: number;
  payload?: Record<string, unknown> | null;
  idempotency_key: string;
  attempts: number;
  max_attempts: number;
  run_after: string;
  locked_until?: string | null;
  last_error?: string | null;
  result?: Record<string, unknown> | null;
  niche_id?: string | null;
  post_id?: string | null;
  created_at: string;
  updated_at?: string;
  finished_at?: string | null;
}

export const JOB_LABELS: Record<string, string> = {
  completar_fatos: "Completar “O tema em números”",
  capas: "Capas (ilustração/troca do fallback)",
  radar: "Radar editorial",
};

/** Prioridade menor roda primeiro. Radar é barato e enxerga o resto. */
export const JOB_PRIORITY: Record<JobKind, number> = {
  radar: 10,
  completar_fatos: 20,
  capas: 30,
};

/**
 * Chave de idempotência por janela de tempo (30/12/2026, cota do Supabase
 * Free estourada em egress/logs): manutenção não precisa rodar a cada
 * heartbeat de ~10 min. Radar e completar fatos a cada 6 h (4×/dia);
 * capas a cada 3 h, para a troca do fallback não esperar o dia inteiro.
 * Dentro da janela, trabalho concluído não é reenfileirado: o insert
 * bate na chave única e a rodada segue sem ler o banco à toa.
 */
export const JOB_WINDOW_HOURS: Record<JobKind, number> = {
  radar: 6,
  completar_fatos: 6,
  capas: 3,
};

export function jobIdempotencyKey(kind: JobKind, now: Date): string {
  const hours = JOB_WINDOW_HOURS[kind];
  const bucket = Math.floor(now.getTime() / (hours * 3_600_000));
  return `${kind}:${bucket}`;
}

/** Espera crescente entre tentativas de um trabalho: 5, 15, 45 min (teto 2 h). */
export function jobRetryDelayMinutes(attempts: number): number {
  return Math.min(120, 5 * 3 ** Math.max(0, attempts - 1));
}

export type AiTask =
  | "gerar"
  | "reescrever"
  | "auditar"
  | "seo"
  | "ideias"
  | "dados"
  | "estrutura"
  | "capa"
  | "conferencia_visual"
  | "outra";

export const AI_TASK_LABELS: Record<string, string> = {
  gerar: "Gerar artigo",
  reescrever: "Reescrever/reparar",
  auditar: "Auditoria factual",
  seo: "Título/meta (SEO)",
  ideias: "Ideias e tópicos",
  dados: "Dados de destaque",
  estrutura: "Estrutura/reformatação",
  capa: "Capa (imagem)",
  conferencia_visual: "Conferência visual",
  outra: "Outra chamada",
};

export interface AiUsageRow {
  provider: string;
  model: string;
  task: AiTask | string;
  status: "ok" | "error" | "quota" | string;
  niche_id?: string | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  total_tokens?: number | null;
  neurons_estimate?: number | null;
  latency_ms?: number | null;
  error?: string | null;
  created_at: string;
}

/**
 * Orçamento diário por tarefa (chamadas/dia, todos os provedores somados
 * por tarefa; capa também respeita o teto próprio de 20/dia e a cota
 * gratuita da Cloudflare). Generoso de propósito: o objetivo é enxergar e
 * frear loop/cota, não estrangular a cadência de 2 artigos/dia com
 * reparos. Ajustável por env no robô (AI_BUDGET_<TAREFA>).
 */
export const AI_DAILY_BUDGET: Record<AiTask, number> = {
  gerar: 60,
  reescrever: 60,
  auditar: 120,
  seo: 60,
  ideias: 40,
  dados: 80,
  estrutura: 40,
  capa: 40,
  conferencia_visual: 80,
  outra: 120,
};

/**
 * Tarefas do caminho de publicação (31/12/2026): o orçamento diário é
 * telemetria/alerta para elas, NUNCA trava — estourar o teto interno não
 * pode fechar a janela das 9h/15h como se fosse cota real do provedor
 * (429 continua subindo como QuotaError e respeitando a espera do nicho).
 * Capa/conferência visual têm fallback (Pexels/foto atual), então o teto
 * continua valendo para elas.
 */
export const AI_BUDGET_EXEMPT_TASKS: ReadonlySet<string> = new Set([
  "gerar",
  "reescrever",
  "auditar",
  "seo",
  "ideias",
  "dados",
  "estrutura",
]);

export function aiBudgetBlocksTask(task: string): boolean {
  return !AI_BUDGET_EXEMPT_TASKS.has(task);
}

/** Espera curta após descarte/reparo: o nicho volta ainda na mesma janela. */
export const DISCARD_RETRY_MINUTES = 30;

/**
 * Próxima vez do nicho após uma tentativa (31/12/2026). Publicado segue a
 * agenda normal (+interval_days). Descartado/em reparo NÃO consome o nicho
 * nem a janela: reagenda curto para regerar ainda nesta janela — antes, o
 * descarte empurrava o nicho para amanhã e, com 8 nichos, a janela das 15h
 * esgotava candidatos e rodava vazia até meia-noite (29 e 30/12, 1/2).
 */
export function nextRunAfterAttempt(
  status: string,
  now: Date,
  scheduledNextRunIso: string,
): string {
  if (status === "published") return scheduledNextRunIso;
  return new Date(now.getTime() + DISCARD_RETRY_MINUTES * 60_000).toISOString();
}

export interface EmergencyNicheRow {
  id: string;
  active?: boolean | null;
  paused_reason?: string | null;
  next_run_at?: string | null;
}

/**
 * Emergência da janela livre (31/12/2026): fila de vencidos vazia não pode
 * significar janela vazia. Libera nichos cuja única espera é AGENDA longa
 * (next_run_at a mais de 3 h — intervalo de publicação), do menos atrasado
 * para o mais atrasado. Esperas curtas são reais e continuam respeitadas:
 * reserva/lease (45 min), cota real (60 min), falha crescente, descarte
 * (30 min) e modo fontes sem novidade (3 h). Pausado/inativo nunca entra;
 * 1 publicação por nicho/dia continua checado na tentativa.
 */
export function emergencyNicheIds(
  rows: EmergencyNicheRow[],
  now: Date,
  triedIds: ReadonlySet<string>,
): string[] {
  const limite = now.getTime() + 3 * 3_600_000;
  return rows
    .filter(
      (n) =>
        n.active &&
        !n.paused_reason &&
        !triedIds.has(n.id) &&
        n.next_run_at &&
        new Date(n.next_run_at).getTime() > limite,
    )
    .sort(
      (a, b) =>
        new Date(a.next_run_at ?? 0).getTime() - new Date(b.next_run_at ?? 0).getTime(),
    )
    .map((n) => n.id);
}

export function aiBudgetFor(task: string, env: Record<string, string | undefined> = {}): number {
  const fromEnv = Number(env[`AI_BUDGET_${task.toUpperCase()}`]);
  if (Number.isFinite(fromEnv) && fromEnv > 0) return Math.floor(fromEnv);
  return AI_DAILY_BUDGET[task as AiTask] ?? AI_DAILY_BUDGET.outra;
}

export interface AiTaskSummary {
  task: string;
  label: string;
  calls: number;
  ok: number;
  errors: number;
  quota: number;
  tokens: number;
  neurons: number;
  avgLatencyMs: number | null;
  budget: number;
  budgetUsedPct: number;
}

export function summarizeAiUsage(
  rows: AiUsageRow[],
  env: Record<string, string | undefined> = {},
): AiTaskSummary[] {
  const by = new Map<string, AiUsageRow[]>();
  for (const r of rows) {
    const task = String(r.task || "outra");
    by.set(task, [...(by.get(task) ?? []), r]);
  }
  return [...by.entries()]
    .map(([task, list]) => {
      const lat = list.map((r) => r.latency_ms).filter((v): v is number => typeof v === "number");
      const budget = aiBudgetFor(task, env);
      return {
        task,
        label: AI_TASK_LABELS[task] ?? task,
        calls: list.length,
        ok: list.filter((r) => r.status === "ok").length,
        errors: list.filter((r) => r.status === "error").length,
        quota: list.filter((r) => r.status === "quota").length,
        tokens: list.reduce((s, r) => s + (r.total_tokens ?? 0), 0),
        neurons: list.reduce((s, r) => s + (r.neurons_estimate ?? 0), 0),
        avgLatencyMs: lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null,
        budget,
        budgetUsedPct: budget ? Math.min(100, Math.round((list.length / budget) * 100)) : 0,
      };
    })
    .sort((a, b) => b.calls - a.calls);
}

// ---------------------------------------------------------------------------
// Radar editorial
// ---------------------------------------------------------------------------

export type RadarSeverity = "critico" | "atencao" | "ok";

export interface RadarItem {
  severity: RadarSeverity;
  title: string;
  detail: string;
  count: number;
}

export interface RadarPost {
  slug: string;
  title?: string;
  status: string;
  created_at: string;
  published_at?: string | null;
  cover_url?: string | null;
  cover_credit?: string | null;
  hero_facts?: unknown;
  meta_description?: string | null;
  excerpt?: string | null;
}

export interface RadarInput {
  now: Date;
  posts: RadarPost[];
  jobs: EditorialJob[];
  aiToday: AiUsageRow[];
  niches: { name: string; active: boolean; paused_reason?: string | null; next_run_at?: string | null }[];
  /** Janela de publicação aberta agora e ainda sem artigo (cadência). */
  windowOpenWithoutPost?: boolean | undefined;
  windowLabel?: string | undefined;
  /** Última execução do robô (ISO) — silêncio do heartbeat é item do radar. */
  lastRunAt?: string | null | undefined;
}

const hours = (now: Date, iso: string) => (now.getTime() - new Date(iso).getTime()) / 3_600_000;

function factCount(heroFacts: unknown): number {
  return Array.isArray(heroFacts) ? heroFacts.length : 0;
}

function isPexels(post: RadarPost): boolean {
  return (
    !!String(post.cover_url ?? "").trim() &&
    (/pexels/i.test(String(post.cover_credit ?? "")) ||
      /images\.pexels\.com/i.test(String(post.cover_url ?? "")))
  );
}

/**
 * Radar: cada item é algo que o robô resolve sozinho (reparo, manutenção,
 * próxima janela) — nunca uma fila esperando o Augusto. Severidade:
 * critico = parado/quebrado; atencao = envelhecendo; ok = em dia.
 */
export function buildRadar(input: RadarInput): RadarItem[] {
  const { now } = input;
  const items: RadarItem[] = [];
  const published = input.posts.filter((p) => p.status === "published");
  const pending = input.posts.filter((p) => p.status === "pending");

  if (input.lastRunAt) {
    const ageMin = (now.getTime() - new Date(input.lastRunAt).getTime()) / 60_000;
    if (ageMin > 60)
      items.push({
        severity: "critico",
        title: "Robô sem executar",
        detail: `Última execução há ${Math.round(ageMin)} min (esperado: a cada ~5 min pelo heartbeat).`,
        count: 1,
      });
  }

  if (input.windowOpenWithoutPost)
    items.push({
      severity: "atencao",
      title: "Janela aberta sem artigo ainda",
      detail: `${input.windowLabel ?? "Janela atual"} livre; o robô tenta de novo a cada ~5 min dentro da reserva do cluster.`,
      count: 1,
    });

  const pendingOld = pending.filter((p) => hours(now, p.created_at) > 24);
  if (pending.length)
    items.push({
      severity: pendingOld.length ? "critico" : "atencao",
      title: "Posts em reparo automático",
      detail: pendingOld.length
        ? `${pendingOld.length} há mais de 24 h (mais antigo: ${pendingOld[0]!.slug}). Repara, reescreve ou descarta sozinho.`
        : `${pending.length} em reparo; reprocessa na próxima janela livre.`,
      count: pending.length,
    });

  const semCapa = published.filter((p) => !String(p.cover_url ?? "").trim());
  if (semCapa.length)
    items.push({
      severity: "atencao",
      title: "Publicados sem capa",
      detail: `Ex.: ${semCapa[0]!.slug}. A manutenção gera a ilustração (fallback Pexels mantido).`,
      count: semCapa.length,
    });

  const comPexels = published.filter(isPexels);
  if (comPexels.length)
    items.push({
      severity: "atencao",
      title: "Capas ainda em foto do fallback",
      detail: `Ex.: ${comPexels[0]!.slug}. Troca pela ilustração na manutenção, dentro dos tetos.`,
      count: comPexels.length,
    });

  const semDados = published.filter((p) => factCount(p.hero_facts) < 3);
  if (semDados.length)
    items.push({
      severity: "atencao",
      title: "Artigos com menos de 3 dados de destaque",
      detail: `Ex.: ${semDados[0]!.slug} (${factCount(semDados[0]!.hero_facts)}/3). Completador roda em lotes, só com número do próprio texto.`,
      count: semDados.length,
    });

  // Resíduo de bastidor em inglês no estoque (CPF, 28–30/12/2026: rótulo
  // "(Text excerpt)" ficou dias sem o radar ver, porque factCount contava
  // 3 destaques). Sem ler o corpo (egress): destaque/meta/resumo bastam.
  const comResiduo = published.filter((p) =>
    /\b(?:text excerpt|placeholder|lorem ipsum|checkpoint|warning)\b/iu.test(
      [JSON.stringify(p.hero_facts ?? ""), p.meta_description ?? "", p.excerpt ?? ""].join("\n"),
    ),
  );
  // Dado de destaque de método no estoque (01/01/2027: "4 etapas",
  // "1 conversa", "revisão trimestral" com 3/3 no contador). Sem ler o
  // corpo (egress): value/label do destaque bastam para enxergar.
  const comDadoMetodo = published.filter((p) =>
    /\d+\s*(?:etapas?|passos?|conversas?)\b|m[ée]todo pr[áa]tico|frequ[êe]ncia mensal|revis[ãa]o (?:trimestral|semestral|mensal)/iu.test(
      JSON.stringify(p.hero_facts ?? ""),
    ),
  );
  if (comDadoMetodo.length)
    items.push({
      severity: "atencao",
      title: "Dado de destaque de método publicado",
      detail: `Ex.: ${comDadoMetodo[0]!.slug}. O completador refaz o bloco só com número real do tema; sem sustento, mantém e segue no radar.`,
      count: comDadoMetodo.length,
    });
  if (comResiduo.length)
    items.push({
      severity: "atencao",
      title: "Resíduo de bastidor em inglês publicado",
      detail: `Ex.: ${comResiduo[0]!.slug}. A manutenção limpa deterministicamente (incl. destaques); a leitura pública já esconde do leitor.`,
      count: comResiduo.length,
    });

  const metaFraca = published.filter((p) => {
    const meta = String(p.meta_description ?? "").trim();
    return meta.length > 0 && meta.length < 110;
  });
  if (metaFraca.length)
    items.push({
      severity: "atencao",
      title: "Descrições de busca curtas",
      detail: `Ex.: ${metaFraca[0]!.slug}. A regra nova do robô mira 140–155 caracteres nos próximos.`,
      count: metaFraca.length,
    });

  const dead = input.jobs.filter((j) => j.status === "dead");
  const failed = input.jobs.filter((j) => j.status === "failed");
  const staleRunning = input.jobs.filter(
    (j) =>
      j.status === "running" &&
      j.locked_until != null &&
      new Date(j.locked_until).getTime() < now.getTime(),
  );
  if (dead.length)
    items.push({
      severity: "critico",
      title: "Trabalhos de manutenção esgotados",
      detail: dead
        .slice(0, 3)
        .map((j) => `${JOB_LABELS[j.kind] ?? j.kind}: ${String(j.last_error ?? "sem motivo").slice(0, 120)}`)
        .join(" · "),
      count: dead.length,
    });
  if (failed.length || staleRunning.length)
    items.push({
      severity: "atencao",
      title: "Trabalhos aguardando nova tentativa",
      detail: `${failed.length} com falha agendada, ${staleRunning.length} com reserva vencida (voltam sozinhos para a fila).`,
      count: failed.length + staleRunning.length,
    });

  const quota = input.aiToday.filter((r) => r.status === "quota");
  if (quota.length)
    items.push({
      severity: "atencao",
      title: "Cota de IA atingida hoje",
      detail: [...new Set(quota.map((r) => `${r.provider}/${AI_TASK_LABELS[r.task] ?? r.task}`))].join(", "),
      count: quota.length,
    });

  const paused = input.niches.filter((n) => n.active && n.paused_reason);
  if (paused.length)
    items.push({
      severity: "atencao",
      title: "Nichos pausados automaticamente",
      detail: `${paused.map((n) => n.name).join(", ")} — voltam sozinhos na hora marcada.`,
      count: paused.length,
    });

  if (!items.length)
    items.push({
      severity: "ok",
      title: "Nada parado no radar",
      detail: "Sem reparo envelhecendo, capa pendente, trabalho esgotado ou cota atingida.",
      count: 0,
    });

  const rank: Record<RadarSeverity, number> = { critico: 0, atencao: 1, ok: 2 };
  return items.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export function summarizeJobs(jobs: EditorialJob[]): Record<JobStatus, number> {
  const out: Record<JobStatus, number> = { queued: 0, running: 0, done: 0, failed: 0, dead: 0 };
  for (const j of jobs) if (j.status in out) out[j.status as JobStatus] += 1;
  return out;
}

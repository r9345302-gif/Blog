/**
 * Robô executado pelo GitHub Actions a cada 15 minutos.
 * Rodar: node --experimental-strip-types scripts/generate.ts
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 *      MAX_POSTS_PER_RUN (nichos tentados por rodada, padrão 2),
 *      MAX_POSTS_PER_DAY (teto diário; a cadência fixa no máximo 2/dia, às 9h e às 15h no fuso do site),
 *      RUN_BUDGET_MINUTES (padrão 10),
 *      ALERT_WEBHOOK_URL (opcional: aviso no Discord/Slack/Telegram quando um nicho é pausado)
 *
 * Como os nichos são atendidos — UM DE CADA VEZ, do mais atrasado para o mais novo:
 *  - cada nicho tem a própria agenda (next_run_at): um nicho novo entra na fila, não toma o lugar dos outros;
 *  - antes de começar, o nicho é "reservado" (next_run_at +45 min): se a execução travar ou for cancelada,
 *    ele volta sozinho mais tarde e os outros não ficam esperando;
 *  - a falha de um nicho nunca impede os demais da rodada;
 *  - cada nicho pode ter a própria chave do Gemini (tabela niche_api_keys): a cota é contada
 *    por chave, então um assunto não consome o limite do outro; sem chave própria, vale a geral;
 *  - falha passageira reagenda com espera crescente; só pausa após várias falhas em 24 h,
 *    e qualquer pausa se desfaz sozinha quando chega a hora marcada (12 h depois).
 *
 * Também: registra o "batimento" do robô (aba Saúde do robô) e pede a recriação do site quando o conteúdo
 * público mudou (post aprovado, configuração editada...), sem esperar o deploy diário.
 */
import { createClient } from "@supabase/supabase-js";
import { appendFileSync } from "node:fs";
import { makeCovers, setCoverTelemetry } from "./covers.ts";
import { fetchSourcesFor } from "./sources.ts";
import { addSourceCovers } from "./source-covers.ts";
import { addInlineImages } from "./inline-images.ts";
import { addStockPhotos } from "./stock-photos.ts";
import { makePhotoChecker, setPhotoTelemetry } from "./image-check.ts";
import { aiBudgetAllows, drainJobs, enqueueJob, recordAiUsage, runRadarJob } from "./jobs.ts";
import {
  describeCadence,
  evaluateCadence,
  heartbeatSleepSeconds,
  podePreencherJanela,
  startOfLocalDay,
  type CadenceState,
} from "../src/lib/cadencia.ts";
import { emergencyNicheIds, nextRunAfterAttempt } from "../src/lib/operacao.ts";
import { prepararClusterDividas, type ClusterEstado } from "./cluster-dividas.ts";
import { prepararClusterVirada } from "./cluster-virada.ts";
import { completarFatosAntigos } from "./completar-fatos.ts";
import {
  isFlatMarkdown,
  nextRun,
  NothingNewError,
  QuotaError,
  reformatFlatContent,
  reprocessarPendente,
  runNiche,
  setAiTelemetry,
  type PipelineNiche,
} from "../src/lib/pipeline-core.ts";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
// Fase 1 (29/12/2026): telemetria/orçamento de IA por tarefa. Sem o patch
// 014, registrar/checar falha em silêncio e libera — nunca bloqueia a rodada.
let siteTimezone: string | null = null;
const recordAi = (e: { provider: string; model: string; task: string; status: "ok" | "error" | "quota"; nicheId?: string | null; inputTokens?: number | null; outputTokens?: number | null; totalTokens?: number | null; neuronsEstimate?: number | null; latencyMs?: number | null; error?: string | null }) =>
  void recordAiUsage(db, e);
setAiTelemetry(recordAi, (task) => aiBudgetAllows(db, task, siteTimezone));
setCoverTelemetry(recordAi);
setPhotoTelemetry(recordAi);
const maxNiches = Number(process.env.MAX_POSTS_PER_RUN) || 2;
// Cadência escolhida pelo Augusto: 2 artigos por dia, um às 9h e um às 15h
// (fuso configurado do site). MAX_POSTS_PER_DAY só pode baixar esse teto,
// nunca subir: o workflow antigo trazia 3 e isso não pode furar a cadência.
const maxPerDay = Math.min(Number(process.env.MAX_POSTS_PER_DAY) || 2, 2);
// Nenhum nicho publica duas vezes no mesmo dia: 8 nichos publicando 2x/dia foi o que
// colocou 16 artigos no ar em 12/12.
const maxPerNicheDay = Number(process.env.MAX_POSTS_PER_NICHE_DAY) || 1;
const budgetMs = (Number(process.env.RUN_BUDGET_MINUTES) || 10) * 60_000;
const alertUrl = process.env.ALERT_WEBHOOK_URL;
const startedAt = Date.now();

const MIN = 60_000;
const LEASE_MIN = 45; // reserva do nicho enquanto ele roda
const QUOTA_RETRY_MIN = 60; // limite de uso do Gemini: tenta de novo daqui a 1 h
const MAX_FAILURES_24H = 5; // falhas (fora limite de uso) em 24 h antes de pausar
const AUTO_PAUSE_HOURS = 12;
const NOTHING_NEW_RETRY_MIN = 180; // modo fontes sem página nova: confere de novo em 3 h
const HEAL_PER_RUN = 2; // artigos antigos sem quebras de linha reestruturados por rodada

const inMinutes = (m: number) => new Date(Date.now() + m * MIN).toISOString();

/** Instantes de publicação de hoje (dia no fuso do site), incluindo publicação manual. */
async function publishedTodayAts(timezone?: string | null): Promise<string[]> {
  const since = startOfLocalDay(new Date(), timezone).toISOString();
  const { data, error } = await db
    .from("posts")
    .select("published_at")
    .eq("status", "published")
    .gte("published_at", since)
    .order("published_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((p: { published_at: string }) => p.published_at).filter(Boolean);
}

/** Quantos artigos ESTE nicho publicou hoje (dia no fuso do site) — um por dia, no máximo. */
async function publishedByNicheToday(nicheId: string, timezone?: string | null): Promise<number> {
  const start = startOfLocalDay(new Date(), timezone);
  const { count, error } = await db
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("status", "published")
    .eq("niche_id", nicheId)
    .gte("published_at", start.toISOString());
  if (error) throw error;
  return count ?? 0;
}

function output(name: string, value: string) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

/** Aviso opcional (Discord/Slack/Telegram). Sem o secret ALERT_WEBHOOK_URL, aparece só no log. */
async function alert(msg: string) {
  console.log(`🔔 ${msg}`);
  if (!alertUrl) return;
  try {
    await fetch(alertUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: msg, text: msg }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    console.warn("Não foi possível enviar o alerta:", e instanceof Error ? e.message : e);
  }
}

let healthWarned = false;
/** Painel de saúde (tabela robot_status). Se o patch SQL ainda não foi aplicado, avisa uma vez e segue. */
async function beat(fields: Record<string, unknown>) {
  try {
    const { error } = await db.from("robot_status").update(fields).eq("id", 1);
    if (error && !healthWarned) {
      healthWarned = true;
      console.warn(`(painel de saúde indisponível: ${error.message})`);
    }
  } catch (e) {
    if (!healthWarned) {
      healthWarned = true;
      console.warn("(painel de saúde indisponível)", e instanceof Error ? e.message : e);
    }
  }
}

/** Falha que não é limite de uso: reagenda com espera crescente e só pausa se repetir várias vezes. */
async function handleFailure(niche: PipelineNiche, msg: string) {
  const since = new Date(Date.now() - 24 * 60 * MIN).toISOString();
  const { count } = await db
    .from("pipeline_runs")
    .select("id", { count: "exact", head: true })
    .eq("niche_id", niche.id)
    .eq("step", "run")
    .eq("status", "error")
    .eq("source", "robot")
    .not("message", "ilike", "Gemini: limite de uso%")
    .gte("created_at", since);
  const failures = count ?? 1;
  if (failures >= MAX_FAILURES_24H) {
    const reason = `Pausado automaticamente após ${failures} falhas em 24 h (tenta de novo sozinho em ${AUTO_PAUSE_HOURS} h). Último erro: ${msg}`;
    await db
      .from("niches")
      .update({
        paused_reason: reason.slice(0, 500),
        next_run_at: inMinutes(AUTO_PAUSE_HOURS * 60),
      })
      .eq("id", niche.id);
    console.log(`  ⏸ pausado por ${AUTO_PAUSE_HOURS} h (volta sozinho)`);
    await alert(
      `Nicho "${niche.name}" pausado por ${AUTO_PAUSE_HOURS} h após ${failures} falhas em 24 h. Último erro: ${msg.slice(0, 200)}`,
    );
  } else {
    const wait = 20 * failures;
    await db
      .from("niches")
      .update({ next_run_at: inMinutes(wait) })
      .eq("id", niche.id);
    console.log(`  ↻ nova tentativa em ${wait} min (falha ${failures} de ${MAX_FAILURES_24H})`);
  }
}

/** Autocorreção: artigos antigos "achatados" (sem quebras de linha) são reestruturados pelo Gemini, poucos por rodada. */
async function healFlatPosts(apiKey: string, model: string): Promise<number> {
  const { data } = await db
    .from("posts")
    .select("id,niche_id,title,content,updated_at")
    .in("status", ["published", "pending"])
    .gt("word_count", 150)
    .not("content", "like", "%\n%")
    .order("created_at", { ascending: false })
    .limit(HEAL_PER_RUN);
  let healed = 0;
  for (const p of data ?? []) {
    if (!isFlatMarkdown(p.content)) continue;
    // Falhou nas últimas 24 h? Não insiste (evita gastar cota do Gemini em loop).
    const since = new Date(Date.now() - 24 * 60 * MIN).toISOString();
    const { count } = await db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "heal")
      .eq("status", "error")
      .like("message", `post ${p.id}:%`)
      .gte("created_at", since);
    if ((count ?? 0) > 0) continue;
    try {
      const md = await reformatFlatContent({ apiKey, model }, p.content);
      const result = await db
        .from("posts")
        .update({ content: md })
        .eq("id", p.id)
        .eq("updated_at", p.updated_at);
      if (result.error) throw new Error(result.error.message);
      healed++;
      console.log(`  ✎ conteúdo reestruturado: ${p.title}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`  não foi possível reestruturar "${p.title}": ${msg}`);
      await db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "heal",
        status: "error",
        message: `post ${p.id}: ${msg}`.slice(0, 2000),
        source: "robot",
      });
    }
  }
  return healed;
}

interface PendingRow {
  id: string;
  niche_id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  meta_description?: string | null;
  content: string;
  hero_facts?: unknown;
  published_at?: string | null;
  created_at: string;
}

// Teto por 24 h (não vitalício): pendente corrigível — ex.: falta do 3º dado
// real — volta a ser tentado no dia seguinte e após correções do robô, em
// vez de esgotar as tentativas e travar a sequência para sempre
// (travamento do cluster em 2026-12-20).
const MAX_REPROCESS_ATTEMPTS = 6;

async function pendingQueue(): Promise<PendingRow[]> {
  const { data, error } = await db
    .from("posts")
    .select(
      "id,niche_id,subtopic_id,title,slug,excerpt,meta_description,content,hero_facts,published_at,created_at",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as PendingRow[];
}

/**
 * Fila de revisão não pode travar em silêncio (foi o que aconteceu em
 * 2026-12-17): avisa quando passa de 3 posts ou o mais antigo passa de 48 h.
 * O aviso é deduplicado por 24 h para a mesma fila (registro em pipeline_runs).
 */
let alertQueueChecked = false;
async function alertPendingQueue() {
  // Uma conferência por rodada basta (30/12/2026, cota do Supabase): o
  // aviso já é deduplicado por 24 h e a fila não muda de tamanho entre as
  // chamadas da mesma rodada a ponto de justificar reler tudo 3 vezes.
  if (alertQueueChecked) return;
  alertQueueChecked = true;
  try {
    // Consulta enxuta: o alerta só precisa de id/título/slug/idade — o
    // conteúdo inteiro dos pendentes era lido a cada heartbeat à toa.
    const { data: filaData, error: filaErr } = await db
      .from("posts")
      .select("id,niche_id,title,slug,created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(100);
    if (filaErr) throw filaErr;
    const fila = (filaData ?? []) as PendingRow[];
    if (!fila.length) return;
    const oldest = fila[0]!;
    const ageHours = (Date.now() - new Date(oldest.created_at).getTime()) / 3_600_000;
    if (fila.length <= 3 && ageHours <= 48) return;
    const chave = `fila-revisao:${fila.length}:${oldest.id}`;
    const since = new Date(Date.now() - 24 * 60 * MIN).toISOString();
    const { data: recentes } = await db
      .from("pipeline_runs")
      .select("message")
      .eq("step", "alert")
      .gte("created_at", since)
      .limit(100);
    if ((recentes ?? []).some((r: { message?: string }) => String(r.message ?? "").includes(chave)))
      return;
    const msg = `Reparo automático do Pauta: ${fila.length} post(s) em reparo; o mais antigo é "${oldest.title}" (${oldest.slug}), há ${Math.round(ageHours)} h. Sem ação humana: repara, reescreve ou descarta sozinho.`;
    await db.from("pipeline_runs").insert({
      niche_id: oldest.niche_id,
      step: "alert",
      status: "error",
      message: `${chave} — ${msg}`.slice(0, 2000),
      source: "robot",
    });
    console.log(msg);
  } catch (e) {
    console.warn(
      "Não foi possível conferir a fila de reparo automático:",
      e instanceof Error ? e.message : e,
    );
  }
}

/**
 * Reprocessa o pendente mais antigo elegível (1 por rodada): saneamento +
 * reauditoria com as regras atuais. Teto de tentativas registrado em
 * pipeline_runs; nicho com revisão obrigatória/sensível não é reprocessado
 * para publicar (continua decisão humana) e caractere estrangeiro nunca sai.
 */
async function reprocessOldestPending(
  keysByNiche: Map<string, { apiKey: string; model: string; nicheId?: string }>,
  settings: Record<string, unknown>,
  onlyPostId?: string,
  excluirSlugs: ReadonlySet<string> = new Set(),
): Promise<{ published: number; pending: number; motivo: string; slug?: string }> {
  const fila = (await pendingQueue()).filter(
    (p) => (!onlyPostId || p.id === onlyPostId) && !excluirSlugs.has(p.slug),
  );
  if (!fila.length) return { published: 0, pending: 0, motivo: "nenhum pendente na fila" };
  const { data: niches } = await db.from("niches").select("*");
  const nicheById = new Map(((niches ?? []) as PipelineNiche[]).map((n) => [n.id, n]));
  const desde24h = new Date(Date.now() - 24 * 60 * MIN).toISOString();
  const { data: tentativas } = await db
    .from("pipeline_runs")
    .select("message,created_at")
    .eq("step", "reprocess")
    .gte("created_at", desde24h)
    .order("created_at", { ascending: false })
    .limit(500);
  const countAttempts = (postId: string) =>
    (tentativas ?? []).filter((r: { message?: string }) =>
      String(r.message ?? "").startsWith(`post ${postId}:`),
    ).length;
  // Rotação: o pendente mais antigo tentado toda rodada prendia os demais
  // atrás dele. Quem tem menos tentativas nas últimas 24 h vai primeiro
  // (desempate pelo mais antigo); item específico do cluster não muda.
  if (!onlyPostId)
    fila.sort(
      (a, b) =>
        countAttempts(a.id) - countAttempts(b.id) ||
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
  let motivoPulo = "";
  for (const post of fila) {
    const niche = nicheById.get(post.niche_id);
    // Pulo silencioso aqui prendia o item do cluster: a rodada concluía
    // "com sucesso", nada publicava e nenhuma tentativa era contada.
    if (!niche) {
      motivoPulo = `${post.slug}: nicho não encontrado — sem nicho não há como reparar`;
      console.log(`  ↻ pendente pulado: ${motivoPulo}`);
      continue;
    }
    const gemini = keysByNiche.get(post.niche_id);
    if (!gemini) {
      motivoPulo = `${post.slug}: nicho ${niche.name} sem chave do Gemini cadastrada`;
      console.log(`  ↻ pendente pulado: ${motivoPulo}`);
      continue;
    }
    const attempts = countAttempts(post.id);
    if (attempts >= MAX_REPROCESS_ATTEMPTS) {
      motivoPulo = `${post.slug}: teto de ${MAX_REPROCESS_ATTEMPTS} reprocessamentos nas últimas 24 h atingido`;
      console.log(`  ↻ pendente pulado: ${motivoPulo}`);
      continue;
    }
    const { data: logs } = await db
      .from("pipeline_runs")
      .select("message")
      .in("step", ["publish", "reprocess"])
      .order("created_at", { ascending: false })
      .limit(200);
    const motivoAnterior =
      (logs ?? []).find((r: { message?: string }) => String(r.message ?? "").includes(post.slug))
        ?.message ?? "";
    const { count: totalTentativas } = await db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "reprocess")
      .like("message", `post ${post.id}:%`);
    console.log(
      `↻ Reprocessando pendente mais antigo: ${post.slug} (tentativa ${(totalTentativas ?? attempts) + 1} no total, ${attempts + 1} de ${MAX_REPROCESS_ATTEMPTS} nas últimas 24 h)`,
    );
    const r = await reprocessarPendente(
      {
        db,
        gemini,
        niche,
        settings: settings as never,
        source: "robot" as const,
      },
      post,
      (totalTentativas ?? attempts) + 1,
      String(motivoAnterior),
    );
    console.log(`  ↻ ${r.status}: ${r.slug}${r.motivo ? ` — ${r.motivo}` : ""}`);
    if (r.status !== "published" && (totalTentativas ?? attempts) + 1 >= 6) {
      // Pendente preso há muitas tentativas: motivo visível e alerta
      // deduplicado, em vez de reprocessar em silêncio para sempre.
      const chave = `pendente-preso:${post.slug}`;
      const { data: ja } = await db
        .from("pipeline_runs").select("id").eq("step", "alert")
        .like("message", `%${chave}%`).limit(1);
      if (!ja?.length) {
        const msg = `Pendente preso no Pauta: "${post.title}" (${post.slug}) segue em revisão após ${(totalTentativas ?? attempts) + 1} tentativas automáticas. Motivo: ${r.motivo || "ver Saúde do robô"}. A reescrita automática já foi tentada; será descartado e regerado automaticamente se o defeito persistir.`;
        await db.from("pipeline_runs").insert({
          niche_id: post.niche_id, step: "alert", status: "error",
          message: `${chave} — ${msg}`.slice(0, 2000), source: "robot",
        });
        console.log(msg);
      }
    }
    return {
      published: r.status === "published" ? 1 : 0,
      pending: r.status === "published" ? 0 : 1,
      slug: r.slug,
      // 31/12/2026: descarte no reprocesso precisa dizer "descartado" no
      // motivo registrado — o destrave do cluster conta esse log e, sem a
      // palavra, o item regenerava/descartava em ciclo entre janelas.
      motivo:
        r.status === "descartado"
          ? `${r.slug} descartado após reparos automáticos no reprocessamento${r.motivo ? `: ${r.motivo}` : ""}`
          : r.motivo || (r.status === "published" ? "" : `${r.slug} continua em reparo automático`),
    };
  }
  return { published: 0, pending: 0, motivo: motivoPulo || "nenhum pendente elegível" };
}

async function main() {
  const { data: locked, error: lockErr } = await db.rpc("acquire_pipeline_lock", { _minutes: 14 });
  if (lockErr) throw lockErr;
  if (!locked) {
    console.log("Outra execução está em andamento. Saindo.");
    return;
  }
  let published = 0;
  let pending = 0;
  let failed = 0;
  let attempted = 0;
  let lastError = "";
  let summary = "";
  let cadenceState: CadenceState | null = null;
  let fatosAtualizados = 0;
  try {
    await beat({ last_run_at: new Date().toISOString() });
    const { data: secret } = await db
      .from("secret_settings")
      .select("cloudflare_account_id,cloudflare_api_token,pexels_api_key,unsplash_access_key")
      .eq("id", 1)
      .single();
    const { data: settings } = await db
      .from("site_settings")
      .select("timezone,language,site_name,region,post_structure,sensitive_disclaimer")
      .eq("id", 1)
      .single();
    siteTimezone = settings?.timezone ?? null;
    // Cluster de dívidas aprovado pelo Augusto (gancho temporário, ver
    // scripts/cluster-dividas.ts): registra o item da vez na fila também fora
    // da janela, sem gerar/publicar nada. Erro aqui interrompe a rodada para
    // nenhum outro nicho furar a sequência aprovada em silêncio.
    const clusterDividas = await prepararClusterDividas(db);
    // Cluster da virada (aprovado em 2026-12-23): só entra quando o de
    // dívidas não está segurando a sequência. Itens 5/8 de dívidas seguem
    // pendentes reprocessando fora da sequência, sem bloquear a virada.
    const clusterVirada: ClusterEstado = clusterDividas.ativo
      ? { ativo: false }
      : await prepararClusterVirada(db);
    const cluster: ClusterEstado & { rotulo: string } = clusterDividas.ativo
      ? { ...clusterDividas, rotulo: "📌 CLUSTER DÍVIDAS" }
      : { ...clusterVirada, rotulo: "📌 CLUSTER VIRADA" };
    // Gancho temporário (2026-12-19): completar "O tema em números" dos
    // artigos antigos, em lotes. Roda só fora da janela livre ou depois da
    // tentativa de publicação: manutenção antes da geração podia consumir
    // o orçamento da rodada e a janela ficava vazia sem motivo visível.
    const completarAgora = async () => {
      // Fase 1: manutenção pela fila explícita (idempotente por hora, com
      // tentativas/motivo). Sem a tabela (patch 014), caminho direto antigo.
      try {
        await enqueueJob(db, "completar_fatos");
        await enqueueJob(db, "radar");
        const drained = await drainJobs(
          db,
          {
            completar_fatos: async () => {
              const r = await completarFatosAntigos(db);
              fatosAtualizados = r.atualizados;
              return { atualizados: r.atualizados };
            },
            radar: async () =>
              runRadarJob(db, {
                windowOpenWithoutPost: !!cadenceState?.canPublish && published === 0,
                windowLabel: cadenceState ? `Janela das ${cadenceState.currentWindow}h` : undefined,
              }),
          },
          { limit: 3, kinds: ["completar_fatos", "radar"] },
        );
        if (drained === null) fatosAtualizados = (await completarFatosAntigos(db)).atualizados;
      } catch (e) {
        console.warn(`📌 FATOS: manutenção falhou nesta rodada: ${e instanceof Error ? e.message : e}`);
      }
    };
    // Cadência (2/dia, 9h e 15h no fuso do site): a trava vem ANTES de gerar
    // ou reprocessar qualquer coisa. Fora da janela, janela já usada ou teto
    // do dia atingido (publicação manual conta), a rodada só faz manutenção
    // leve — sem gastar cota do Gemini/Cloudflare e sem empurrar a fila, para
    // o nicho mais atrasado continuar sendo o próximo quando a janela abrir.
    // É esta trava que impede o auto-encadeamento do workflow de furar o ritmo.
    const cadence = evaluateCadence(
      new Date(),
      await publishedTodayAts(settings?.timezone),
      settings?.timezone,
    );
    cadenceState = cadence;
    console.log(`Cadência: ${describeCadence(cadence)} (fuso ${cadence.timezone}).`);
    // O workflow usa isto no heartbeat auto-perpétuo: cada rodada dorme
    // heartbeat_sleep_seconds e despacha a próxima, sem depender do
    // schedule do GitHub (best-effort, descarta a maioria dos horários).
    output(
      "cadence_open",
      cadence.canPublish && cadence.publishedToday < maxPerDay ? "true" : "false",
    );
    if (!cadence.canPublish || cadence.publishedToday >= maxPerDay) {
      await db
        .from("niches")
        .update({ paused_reason: null })
        .not("paused_reason", "is", null)
        .lte("next_run_at", new Date().toISOString());
      await alertPendingQueue();
      await completarAgora();
      summary = `Cadência: ${describeCadence(cadence)}. Nada novo nesta rodada.`;
      console.log(summary);
      return;
    }
    // Cada nicho usa a própria chave do Gemini: a cota é contada por chave, então um assunto
    // não consome o limite do outro. Sem chave cadastrada no nicho, ele espera (não usa a de outro).
    const { data: keyRows, error: keyErr } = await db
      .from("niche_api_keys")
      .select("niche_id,api_key,model");
    if (keyErr)
      console.warn(`(chaves por nicho indisponíveis — rode o patch 011: ${keyErr.message})`);
    const keysByNiche = new Map<string, { apiKey: string; model: string; nicheId: string }>();
    for (const k of keyRows ?? []) {
      const apiKey = String(k.api_key ?? "").trim();
      if (k.niche_id && apiKey)
        keysByNiche.set(k.niche_id, {
          apiKey,
          model: String(k.model ?? "").trim() || "gemini-2.5-flash",
          nicheId: k.niche_id,
        });
    }
    if (!keysByNiche.size) {
      console.log(
        "Nenhuma chave do Gemini por nicho cadastrada. Cadastre em Admin → Nichos → (nicho) → Inteligência artificial.",
      );
      summary = "Sem chave do Gemini cadastrada nos nichos.";
      return;
    }
    // Tarefas gerais (capas, imagens no corpo, artigos antigos) não pertencem a um nicho:
    // alternam entre as chaves cadastradas para não pesar sempre na mesma.
    const keyList = [...keysByNiche.values()];
    let keyTurn = 0;
    const nextKey = () => keyList[keyTurn++ % keyList.length]!;
    const checkers = new Map<string, ReturnType<typeof makePhotoChecker>>();
    // Revisor de visão: capa e foto do corpo não podem ter texto, marca nem ano diferente do atual.
    const checkPhotoFor = (gemini: { apiKey: string; model: string; nicheId?: string }) => {
      let checker = checkers.get(gemini.apiKey);
      if (!checker) {
        checker = makePhotoChecker({
          apiKey: gemini.apiKey,
          language: settings?.language || "pt-BR",
          model: gemini.model,
        });
        checkers.set(gemini.apiKey, checker);
      }
      return checker;
    };
    const housekeeping = async () => {
      // Tarefas de manutenção (depois dos posts): capas com IA e reestruturação de artigos antigos.
      // Com a Cloudflare configurada, a capa é a ilustração no estilo do Pauta: a imagem da fonte
      // não entra (senão ela ocuparia a capa antes da ilustração). Sem Cloudflare, vale o fluxo antigo.
      // Chave da Cloudflare: caminho principal é o banco (painel admin, igual Pexels/Unsplash);
      // secret do GitHub é só fallback opcional. Nunca logar os valores.
      const cloudflareDb = {
        accountId: secret?.cloudflare_account_id,
        token: secret?.cloudflare_api_token,
      };
      const cloudflareFromDb = Boolean(
        String(cloudflareDb.accountId ?? "").trim() && String(cloudflareDb.token ?? "").trim(),
      );
      const cloudflareReady =
        cloudflareFromDb ||
        Boolean(
          process.env.CLOUDFLARE_ACCOUNT_ID &&
          (process.env.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_AI_TOKEN),
        );
      if (cloudflareReady)
        console.log(
          `  🎨 capas ilustradas via Cloudflare Workers AI (chave ${cloudflareFromDb ? "do banco" : "do secret do GitHub"}; fallback: Pexels).`,
        );
      if (!cloudflareReady && Date.now() - startedAt < budgetMs) {
        const sourceCovers = await addSourceCovers({
          db,
          maxPerRun: 8,
          hasTime: () => Date.now() - startedAt < budgetMs,
        });
        if (sourceCovers) summary += ` ${sourceCovers} capa(s) da fonte.`;
      }
      // Imagens no meio do texto: mais tempo de leitura na página. Vem depois das capas porque
      // aproveita a página da fonte já conhecida e nunca repete a foto que virou capa.
      if (Date.now() - startedAt < budgetMs) {
        const inline = await addInlineImages({
          db,
          maxPerRun: 5,
          hasTime: () => Date.now() - startedAt < budgetMs,
        });
        if (inline) summary += ` ${inline} artigo(s) com imagens no corpo.`;
      }
      if (Date.now() - startedAt < budgetMs) {
        const hk = nextKey();
        const runCovers = () =>
          makeCovers({
            db,
            apiKey: hk.apiKey,
            textModel: hk.model,
            imageModel: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
            settings,
            pexelsKey: process.env.PEXELS_API_KEY || secret?.pexels_api_key,
            cloudflare: cloudflareDb,
            maxPerRun: 2,
            maxPerDay: Number(process.env.MAX_COVERS_PER_DAY) || 20,
            hasTime: () => Date.now() - startedAt < budgetMs,
          });
        // Fase 1: capas pela fila explícita; sem a tabela, direto como antes.
        // Tetos de rodada/dia e fallback Pexels continuam dentro de makeCovers.
        await enqueueJob(db, "capas");
        let covers = 0;
        const drained = await drainJobs(
          db,
          { capas: async () => ({ capas: (covers = await runCovers()) }) },
          { limit: 1, kinds: ["capas"], hasTime: () => Date.now() - startedAt < budgetMs },
        );
        if (drained === null) covers = await runCovers();
        if (covers) summary += ` ${covers} capa(s) gerada(s).`;
      }
      if (Date.now() - startedAt < budgetMs) {
        const hk = nextKey();
        const photos = await addStockPhotos({
          db,
          pexelsKey: process.env.PEXELS_API_KEY || secret?.pexels_api_key,
          unsplashKey: process.env.UNSPLASH_ACCESS_KEY || secret?.unsplash_access_key,
          maxPerRun: 3,
          hasTime: () => Date.now() - startedAt < budgetMs,
          checkPhoto: checkPhotoFor(hk),
        });
        if (photos) summary += ` ${photos} foto(s) de banco gratuito.`;
      }
      if (Date.now() - startedAt < budgetMs) {
        const hk = nextKey();
        const healed = await healFlatPosts(hk.apiKey, hk.model);
        if (healed) summary += ` ${healed} artigo(s) reestruturado(s).`;
      }
    };

    // JANELA LIVRE NÃO FICA VAZIA EM SILÊNCIO (defeito de 23–26/12): o
    // item do cluster é tentado primeiro, pelo subtema exato; QUALQUER
    // desfecho sem publicar — cota, erro, revisão, sem chave, reprocesso
    // que pula ou falha — registra o motivo e cai, NA MESMA RODADA, para
    // o próximo item do cluster e depois para os outros nichos vencidos.
    // Antes, a fila era só o nicho do cluster e o destrave só contava
    // post já gerado: geração que falhava antes de criar o post (cota/
    // erro) bloqueava a sequência para sempre, com a rodada "com sucesso".
    const motivos: string[] = [];
    const nichosTentados = new Set<string>();

    const registrarTentativaCluster = async (
      rotulo: string,
      ordem: number,
      nicheId: string | undefined,
      resultado: string,
      motivo: string,
    ) => {
      console.log(`${rotulo}: item ${ordem}/8 ${resultado}${motivo ? ` — ${motivo}` : ""}`);
      try {
        await db.from("pipeline_runs").insert({
          niche_id: nicheId ?? null,
          step: "cluster",
          status: resultado === "publicado" ? "ok" : "error",
          message: `${rotulo} item ${ordem}/8: ${resultado}${motivo ? ` — ${motivo}` : ""}`.slice(0, 2000),
          source: "robot",
        });
      } catch { /* log de tentativa nunca derruba a rodada */ }
    };

    type Tentativa = { publicou: boolean; motivo: string; slug?: string };
    const tentarNicho = async (
      niche: PipelineNiche,
      opcoes: { subtopicId?: string; clusterNicheId?: string } = {},
    ): Promise<Tentativa> => {
      nichosTentados.add(niche.id);
      const mineToday = await publishedByNicheToday(niche.id, settings?.timezone);
      if (mineToday >= maxPerNicheDay && niche.id !== opcoes.clusterNicheId) {
        const motivo = `${niche.name} já publicou ${mineToday}x hoje`;
        console.log(`  · ${motivo}; fica para a próxima janela.`);
        return { publicou: false, motivo };
      }
      const gemini = keysByNiche.get(niche.id);
      if (!gemini) {
        const motivo = `${niche.name} sem chave do Gemini cadastrada`;
        console.log(`  · ${motivo}; tentando o próximo candidato da janela.`);
        return { publicou: false, motivo };
      }
      await db.from("niches").update({ next_run_at: inMinutes(LEASE_MIN) }).eq("id", niche.id);
      const ctx = {
        db,
        gemini,
        niche,
        settings,
        source: "robot" as const,
        fetchSources: fetchSourcesFor,
        pexels: process.env.PEXELS_API_KEY || secret?.pexels_api_key,
        checkPhoto: checkPhotoFor(gemini),
      };
      attempted++;
      try {
        console.log(`▶ ${niche.name}`);
        const r = await runNiche(ctx, opcoes.subtopicId);
        // 31/12/2026: só publicar consome a agenda do nicho. Descarte/reparo
        // reagenda curto (+30 min) para regerar ainda nesta janela — empurrar
        // para +interval_days esgotava os 8 nichos e a janela das 15h rodava
        // vazia até meia-noite (29 e 30/12 fecharam 1/2).
        await db
          .from("niches")
          .update({
            next_run_at: nextRunAfterAttempt(
              r.status,
              new Date(),
              nextRun(niche, new Date(), settings?.timezone),
            ),
          })
          .eq("id", niche.id);
        console.log(`  ✓ ${r.status}: ${r.slug}`);
        if (r.status === "published") {
          published++;
          console.log(
            `Janela das ${cadence.currentWindow}h usada; os outros nichos ficam para a próxima janela.`,
          );
          return { publicou: true, motivo: "" };
        }
        pending++;
        const motivo = `${r.slug} ${r.status === "descartado" ? "descartado após reparos automáticos" : "em reparo automático"}${r.motivo ? `: ${r.motivo}` : ""}`;
        console.log(`  ↻ ${motivo}; janela das ${cadence.currentWindow}h continua livre.`);
        return { publicou: false, motivo, slug: r.slug };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (e instanceof NothingNewError) {
          attempted--;
          await db.from("pipeline_runs").insert({
            niche_id: niche.id, step: "run", status: "skipped", message: msg, source: "robot",
          });
          if (!opcoes.subtopicId)
            await db.from("niches").update({ next_run_at: inMinutes(NOTHING_NEW_RETRY_MIN) }).eq("id", niche.id);
          console.log(`  · ${niche.name}: ${msg} Tentando o próximo candidato da janela.`);
          return { publicou: false, motivo: `${niche.name}: ${msg}` };
        }
        failed++;
        lastError = `${niche.name}: ${msg}`;
        console.error(`  ✗ ${niche.name}: ${msg}`);
        await db.from("pipeline_runs").insert({
          niche_id: niche.id, step: "run", status: "error",
          message: msg.slice(0, 2000), source: "robot",
        });
        if (e instanceof QuotaError) {
          await db.from("niches").update({ next_run_at: inMinutes(QUOTA_RETRY_MIN) }).eq("id", niche.id);
          console.log(`  Limite do Gemini na chave de ${niche.name}: tentando o próximo candidato da janela.`);
          return { publicou: false, motivo: `${niche.name}: limite de uso do Gemini (cota da chave)` };
        }
        await handleFailure(niche, msg);
        return { publicou: false, motivo: `${niche.name}: ${msg}` };
      }
    };

    const tentarPreenchimento = async () => {
    if (!published) {
      await db
        .from("niches")
        .update({ paused_reason: null })
        .not("paused_reason", "is", null)
        .lte("next_run_at", new Date().toISOString());
      const { data: overview } = await db
        .from("niches")
        .select("id,name,active,paused_reason,next_run_at")
        .order("created_at");
      console.log("Nichos:");
      for (const n of overview ?? []) {
        const when = new Date(n.next_run_at);
        const state = !n.active
          ? "desativado"
          : n.paused_reason
            ? `pausado — ${String(n.paused_reason).slice(0, 80)}`
            : when.getTime() <= Date.now()
              ? "vencido (entra na fila)"
              : `aguardando a hora — próxima publicação em ${when.toISOString().slice(0, 16).replace("T", " ")} UTC`;
        console.log(`  • ${n.name}: ${state}`);
      }
      const { data: niches, error } = await db
        .from("niches")
        .select("*")
        .eq("active", true)
        .is("paused_reason", null)
        .lte("next_run_at", new Date().toISOString())
        .order("next_run_at")
        .order("created_at")
        .limit(8);
      if (error) throw error;
      // Nicho forçado pelo cluster (next_run_at em 2020) vai por último no
      // preenchimento: ele já teve a vez dele na reserva e, falhando de
      // novo aqui, queimava o orçamento da rodada antes dos temas livres.
      let fila = ((niches ?? []) as PipelineNiche[])
        .filter((n) => !nichosTentados.has(n.id))
        .sort(
          (a, b) =>
            Number(new Date(a.next_run_at ?? 0).getFullYear() <= 2020) -
            Number(new Date(b.next_run_at ?? 0).getFullYear() <= 2020),
        );
      if (!fila.length) {
        // Emergência (31/12/2026): janela livre sem vencido libera agenda
        // longa (intervalo de publicação), decidida pela consulta enxuta que
        // a rodada já fez — só busca o nicho inteiro se houver candidato.
        // Espera curta real (cota/reserva/falha/descarte) continua respeitada.
        const emergenciaIds = emergencyNicheIds(
          (overview ?? []) as never[],
          new Date(),
          nichosTentados,
        );
        if (emergenciaIds.length) {
          const { data: emergencia } = await db
            .from("niches")
            .select("*")
            .in("id", emergenciaIds.slice(0, 8));
          const ordem = new Map(emergenciaIds.map((id, i) => [id, i]));
          fila = ((emergencia ?? []) as PipelineNiche[]).sort(
            (a, b) => (ordem.get(a.id) ?? 99) - (ordem.get(b.id) ?? 99),
          );
          if (fila.length)
            console.log(
              `🚨 Emergência da janela livre: nenhum vencido; liberando agenda longa de ${fila.map((n) => n.name).join(" → ")} (pausa/cota/1-por-dia continuam valendo).`,
            );
        }
      }
      if (!fila.length) motivos.push("nenhum outro nicho vencido para preencher a janela");
      else console.log(`Fila de preenchimento da janela: ${fila.map((n) => n.name).join(" → ")}`);
      for (const niche of fila) {
        if (published) break;
        if (Date.now() - startedAt > budgetMs) {
          motivos.push("tempo da rodada esgotado antes de tentar todos os nichos vencidos");
          break;
        }
        const r = await tentarNicho(niche);
        if (!r.publicou) motivos.push(r.motivo);
      }
    }

    };
    // Reserva expirada (90 min/4 tentativas na janela): preenchimento vai
    // PRIMEIRO nesta rodada — senão o cluster queima o orçamento da rodada
    // de novo e o tema livre nunca é tentado (rodada das 11h do teste).
    let preenchimentoPrimeiro = false;
    if (cluster.ativo && cadence.windowStartedAt) {
      const { count: tentativasAntes } = await db
        .from("pipeline_runs")
        .select("id", { count: "exact", head: true })
        .eq("step", "cluster")
        .gte("created_at", cadence.windowStartedAt);
      preenchimentoPrimeiro = podePreencherJanela({
        windowStartedAt: cadence.windowStartedAt,
        now: new Date(),
        tentativasClusterNaJanela: tentativasAntes ?? 0,
        motivos: [],
      });
    }
    if (preenchimentoPrimeiro) await tentarPreenchimento();
    // 1) Cluster aprovado primeiro, item a item, até publicar ou esgotar
    //    os itens tentáveis nesta rodada (máx. 3 para caber no orçamento).
    const excluidosDividas = new Set<number>();
    const excluidosVirada = new Set<number>();
    const pendentesTentados = new Set<string>();
    for (let t = 0; t < 2 && !published; t++) {
      if (Date.now() - startedAt > budgetMs) {
        motivos.push("tempo da rodada esgotado antes de tentar o próximo item do cluster");
        break;
      }
      const dividas = await prepararClusterDividas(db, console.log, excluidosDividas);
      const atual: ClusterEstado & { rotulo: string; excluidos: Set<number> } = dividas.ativo
        ? { ...dividas, rotulo: "📌 CLUSTER DÍVIDAS", excluidos: excluidosDividas }
        : {
            ...(await prepararClusterVirada(db, console.log, excluidosVirada)),
            rotulo: "📌 CLUSTER VIRADA",
            excluidos: excluidosVirada,
          };
      if (!atual.ativo || !atual.item) break;
      const ordem = atual.item.ordem;
      if (atual.pendentePostId) {
        if (atual.pendenteSlug) pendentesTentados.add(atual.pendenteSlug);
        try {
          const r = await reprocessOldestPending(keysByNiche, settings ?? {}, atual.pendentePostId);
          if (r.published) {
            published += r.published;
            summary += ` ${r.published} pendente(s) publicado(s) após reprocessamento.`;
            await registrarTentativaCluster(atual.rotulo, ordem, atual.nicheId, "publicado", atual.pendenteSlug ?? "");
            break;
          }
          const motivo = r.motivo || `${atual.pendenteSlug} continua em reparo automático`;
          motivos.push(`${atual.rotulo} item ${ordem}/8: ${motivo}`);
          await registrarTentativaCluster(atual.rotulo, ordem, atual.nicheId, "não publicou no reprocessamento", motivo);
        } catch (e) {
          const motivo = `reprocessamento falhou: ${e instanceof Error ? e.message : e}`;
          motivos.push(`${atual.rotulo} item ${ordem}/8: ${motivo}`);
          await registrarTentativaCluster(atual.rotulo, ordem, atual.nicheId, "não publicou no reprocessamento", motivo);
        }
        atual.excluidos.add(ordem);
        continue;
      }
      const { data: nicheRows } = await db.from("niches").select("*").eq("id", atual.nicheId);
      const niche = (nicheRows ?? [])[0] as PipelineNiche | undefined;
      if (!niche) {
        const motivo = `nicho do item não encontrado (${atual.nicheId})`;
        motivos.push(`${atual.rotulo} item ${ordem}/8: ${motivo}`);
        await registrarTentativaCluster(atual.rotulo, ordem, atual.nicheId, "não publicou", motivo);
        atual.excluidos.add(ordem);
        continue;
      }
      if (niche.next_run_at && new Date(niche.next_run_at).getTime() > Date.now()) {
        // Espera real do nicho (cota/reserva/falha): não bater na mesma
        // chave; o motivo libera o preenchimento nesta janela.
        const motivo = `${niche.name} aguardando a hora (${niche.next_run_at}) — espera de cota/reserva do nicho do item`;
        motivos.push(`${atual.rotulo} item ${ordem}/8: ${motivo}`);
        await registrarTentativaCluster(atual.rotulo, ordem, atual.nicheId, "não publicou", motivo);
        atual.excluidos.add(ordem);
        continue;
      }
      console.log(`${atual.rotulo}: janela reservada ao item ${ordem}/8 "${atual.item.titulo}".`);
      const r = await tentarNicho(niche, { subtopicId: atual.subtopicId, clusterNicheId: atual.nicheId });
      await registrarTentativaCluster(
        atual.rotulo, ordem, atual.nicheId,
        r.publicou ? "publicado" : "não publicou", r.motivo,
      );
      if (!r.publicou) {
        if (r.slug) pendentesTentados.add(r.slug);
        motivos.push(`${atual.rotulo} item ${ordem}/8: ${r.motivo}`);
        atual.excluidos.add(ordem);
      }
    }

    // Reserva do cluster: tema livre não fecha a janela antes de o item
    // aprovado ter chance real nela (90 min ou 4 tentativas na janela;
    // cota/sem chave libera na hora). Sem isto, 27/12 fechou 2/2 fora do
    // cluster e a sequência nunca avançou.
    let reservaCluster = false;
    if (!published && cluster.ativo && cadence.windowStartedAt) {
      const { count: tentativasJanela } = await db
        .from("pipeline_runs")
        .select("id", { count: "exact", head: true })
        .eq("step", "cluster")
        .gte("created_at", cadence.windowStartedAt);
      reservaCluster = !podePreencherJanela({
        windowStartedAt: cadence.windowStartedAt,
        now: new Date(),
        tentativasClusterNaJanela: tentativasJanela ?? 0,
        motivos,
      });
      if (reservaCluster)
        console.log(
          `📌 Reserva da janela: item do cluster ainda tem chance nesta janela (${tentativasJanela ?? 0} tentativa(s) nela); tema livre não fecha a janela ainda — heartbeat volta em ~5 min.`,
        );
    }
    // 2) Cluster não publicou nesta rodada: pendente antigo pode preencher
    //    a janela (o cluster já teve a vez dele nesta rodada) e, depois,
    //    os outros nichos vencidos, um a um, até alguém publicar.
    if (!published && !reservaCluster && Date.now() - startedAt <= budgetMs) {
      // Descarte/reparo de um pendente não consome a janela (31/12/2026):
      // cai para o próximo pendente na MESMA rodada (máx. 3), depois nichos.
      for (let t = 0; t < 3 && !published && Date.now() - startedAt <= budgetMs; t++) {
        try {
          const r = await reprocessOldestPending(keysByNiche, settings ?? {}, undefined, pendentesTentados);
          if (r.published) {
            published += r.published;
            summary += ` ${r.published} pendente(s) publicado(s) após reprocessamento.`;
            break;
          }
          if (!r.motivo || r.motivo === "nenhum pendente na fila") break;
          motivos.push(`pendente antigo: ${r.motivo}`);
          if (r.slug) pendentesTentados.add(r.slug);
        } catch (e) {
          motivos.push(`reprocessamento de pendente antigo falhou: ${e instanceof Error ? e.message : e}`);
          break;
        }
      }
    }
    await alertPendingQueue();

    if (!reservaCluster && !preenchimentoPrimeiro) await tentarPreenchimento();
    // 3) Janela livre terminou sem publicar: motivo VISÍVEL (log, Saúde do
    //    robô via last_result e alerta deduplicado por janela), nunca
    //    silêncio com a rodada "com sucesso".
    if (!published && reservaCluster) {
      summary =
        `Janela das ${cadence.currentWindow}h reservada ao cluster aprovado; ` +
        `tema livre entra após a reserva. Motivos até aqui: ${motivos.join(" | ") || "item em tentativa"}.`;
      console.log(summary);
    } else if (!published) {
      const chave = `janela-livre-sem-publicar:${(cadence.windowStartedAt ?? "").slice(0, 10)}:${cadence.currentWindow}h`;
      const msg = `Janela das ${cadence.currentWindow}h livre e nada publicou nesta rodada. Motivos: ${motivos.join(" | ") || "nenhum candidato tentado"}. O heartbeat tenta de novo em ~5 min.`;
      console.error(`⚠️ ${msg}`);
      try {
        const { data: ja } = await db
          .from("pipeline_runs")
          .select("id")
          .eq("step", "alert")
          .like("message", `%${chave}%`)
          .limit(1);
        if (!ja?.length) {
          await db.from("pipeline_runs").insert({
            niche_id: null, step: "alert", status: "error",
            message: `${chave} — ${msg}`.slice(0, 2000), source: "robot",
          });
          await alert(msg);
        }
      } catch (e) {
        console.warn("Não foi possível registrar o alerta de janela vazia:", e instanceof Error ? e.message : e);
      }
      summary = msg.slice(0, 500);
    } else {
      summary =
        `${attempted} nicho(s) tentado(s): ${published} publicado(s), ${pending} descartado(s)/em reparo, ${failed} com falha.` +
        (motivos.length ? ` Antes de publicar: ${motivos.join(" | ")}` : "") +
        summary;
    }
    await alertPendingQueue();
    if (Date.now() - startedAt <= budgetMs) await completarAgora();
    await alertPendingQueue();
    await housekeeping();
  } catch (e) {
    lastError = e instanceof Error ? e.message : String(e);
    summary = `Erro: ${lastError}`.slice(0, 300);
    throw e;
  } finally {
    // O conteúdo público mudou desde o último pedido de recriação? (post aprovado, configuração editada, etc.)
    let deploy = published > 0 || fatosAtualizados > 0;
    try {
      const { data: st, error: stErr } = await db
        .from("site_state")
        .select("content_changed_at,deploy_requested_at")
        .eq("id", 1)
        .maybeSingle();
      if (
        !stErr &&
        st &&
        new Date(st.content_changed_at).getTime() > new Date(st.deploy_requested_at).getTime()
      ) {
        deploy = true;
        await db
          .from("site_state")
          .update({ deploy_requested_at: st.content_changed_at })
          .eq("id", 1);
        console.log("Há mudanças no conteúdo do site: pedindo a recriação.");
      }
    } catch (e) {
      console.warn(
        "Não foi possível conferir se o site precisa ser recriado:",
        e instanceof Error ? e.message : e,
      );
    }
    const now = new Date().toISOString();
    await beat({
      last_result: summary || "Execução interrompida antes do fim.",
      ...(published ? { last_publish_at: now } : {}),
      ...(lastError ? { last_error: lastError.slice(0, 500), last_error_at: now } : {}),
    });
    await db.rpc("release_pipeline_lock");
    output("published", published > 0 ? "true" : "false");
    output("deploy", deploy ? "true" : "false");
    if (cadenceState) {
      const sleep = heartbeatSleepSeconds(cadenceState, new Date(), published > 0);
      output("heartbeat_sleep_seconds", String(sleep));
      console.log(`Heartbeat: próxima rodada em ~${sleep}s (corrente dentro do GitHub).`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

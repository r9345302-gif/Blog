/**
 * Robô executado pelo GitHub Actions a cada 15 minutos.
 * Rodar: node --experimental-strip-types scripts/generate.ts
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 *      MAX_POSTS_PER_RUN (nichos por rodada, padrão 2), MAX_POSTS_PER_DAY (teto de artigos em 24 h, padrão 3),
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
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { makeCovers } from "./covers.ts";
import { fetchSourcesFor } from "./sources.ts";
import { addSourceCovers } from "./source-covers.ts";
import { addInlineImages } from "./inline-images.ts";
import { addStockPhotos } from "./stock-photos.ts";
import { makePhotoChecker } from "./image-check.ts";
import {
  isFlatMarkdown,
  nextRun,
  NothingNewError,
  QuotaError,
  reformatFlatContent,
  runNiche,
  type PipelineNiche,
} from "../src/lib/pipeline-core.ts";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const maxNiches = Number(process.env.MAX_POSTS_PER_RUN) || 2;
// Ritmo de publicação: um site novo é indexado aos poucos. Publicar demais em pouco tempo
// (dezenas de artigos em 48 h) faz o Google tratar o site como conteúdo em massa e não indexar.
const maxPerDay = Number(process.env.MAX_POSTS_PER_DAY) || 6;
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

/** Quantos artigos foram publicados nas últimas 24 h (teto de ritmo). */
async function publishedLast24h(): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * MIN).toISOString();
  const { count, error } = await db
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("status", "published")
    .gte("published_at", since);
  if (error) throw error;
  return count ?? 0;
}

/** Quantos artigos ESTE nicho publicou hoje (UTC) — um por dia, no máximo. */
async function publishedByNicheToday(nicheId: string): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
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
  try {
    await beat({ last_run_at: new Date().toISOString() });
    const { data: secret } = await db.from("secret_settings").select("*").eq("id", 1).single();
    const { data: settings } = await db.from("site_settings").select("*").eq("id", 1).single();
    // TESTE TEMPORÁRIO de capa ilustrada (remover depois): scripts/teste-capa.json com
    // {"acao":"criar"|"limpar","slug":"..."}. Cria post PENDENTE (não aparece no site),
    // gera a capa pelo caminho real (Cloudflare do banco, fallback Pexels) e registra o
    // resultado. Nunca loga valores de chave, só presença/ausência.
    try {
      if (existsSync("scripts/teste-capa.json")) {
        const teste = JSON.parse(readFileSync("scripts/teste-capa.json", "utf8"));
        const slugTeste = String(teste.slug || "teste-capa-ilustrada");
        const colunas = secret ? Object.keys(secret) : [];
        console.log(
          `  🧪 TESTE DE CAPA (${teste.acao}): patch 012 ${colunas.includes("cloudflare_api_token") ? "aplicado" : "NÃO aplicado"}; ` +
            `account_id salvo: ${secret?.cloudflare_account_id ? "sim" : "não"}; token salvo: ${secret?.cloudflare_api_token ? "sim" : "não"}.`,
        );
        if (teste.acao === "limpar") {
          await db.from("posts").delete().eq("slug", slugTeste);
          await db.storage.from("post-images").remove([`covers/${slugTeste}.jpg`, `thumbs/${slugTeste}.webp`]);
          console.log(`  🧪 TESTE DE CAPA: post ${slugTeste} e imagem removidos.`);
        } else {
          const { data: existente } = await db.from("posts").select("id,cover_url,cover_credit").eq("slug", slugTeste).maybeSingle();
          if (!existente) {
            const { data: nichos } = await db.from("niches").select("id,image_source").limit(20);
            const nicho = (nichos ?? []).find((n: any) => n.image_source !== "none") ?? (nichos ?? [])[0];
            const { error: insErr } = await db.from("posts").insert({
              niche_id: nicho?.id ?? null,
              title: "[TESTE] Capa ilustrada: como guardar dinheiro todo mês",
              slug: slugTeste,
              excerpt: "Artigo de teste para verificar a geração da capa ilustrada. Não publicar.",
              content: "## Teste\n\nArtigo temporário de teste da capa ilustrada do Pauta. Não publicar.",
              meta_description: "Teste de capa ilustrada do Pauta.",
              author_name: "Redação",
              status: "pending",
              cover_url: "",
              cover_hint: "a glass jar with gold coins and a small green plant on a kitchen table, an envelope and a calculator beside it",
              photo_keyword: "saving money jar coins",
            });
            if (insErr) console.warn(`  🧪 TESTE DE CAPA: falha ao criar post: ${insErr.message}`);
          }
          const { data: antes } = await db.from("posts").select("cover_url").eq("slug", slugTeste).maybeSingle();
          if (antes && !antes.cover_url) {
            await makeCovers({
              db,
              apiKey: "",
              textModel: "gemini-2.5-flash",
              imageModel: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
              settings,
              pexelsKey: process.env.PEXELS_API_KEY || secret?.pexels_api_key,
              cloudflare: { accountId: secret?.cloudflare_account_id, token: secret?.cloudflare_api_token },
              env: { ...process.env, IMAGE_PROVIDER: "cloudflare" },
              maxPerRun: 1,
              maxPerDay: 20,
              hasTime: () => true,
            });
          }
          const { data: depois } = await db
            .from("posts")
            .select("status,cover_url,cover_thumb_url,cover_alt,cover_credit")
            .eq("slug", slugTeste)
            .maybeSingle();
          console.log(`  🧪 TESTE DE CAPA resultado: ${JSON.stringify(depois)}`);
          await db.storage.from("post-images").upload(
            "teste-capa-resultado.json",
            Buffer.from(JSON.stringify({
              em: new Date().toISOString(),
              patch_aplicado: colunas.includes("cloudflare_api_token"),
              account_id_salvo: Boolean(secret?.cloudflare_account_id),
              token_salvo: Boolean(secret?.cloudflare_api_token),
              post: depois,
            })),
            { contentType: "application/json", upsert: true, cacheControl: "0" },
          );
        }
      }
    } catch (e) {
      console.warn(`  🧪 TESTE DE CAPA falhou: ${e instanceof Error ? e.message : e}`);
    }
    // Cada nicho usa a própria chave do Gemini: a cota é contada por chave, então um assunto
    // não consome o limite do outro. Sem chave cadastrada no nicho, ele espera (não usa a de outro).
    const { data: keyRows, error: keyErr } = await db
      .from("niche_api_keys")
      .select("niche_id,api_key,model");
    if (keyErr)
      console.warn(`(chaves por nicho indisponíveis — rode o patch 011: ${keyErr.message})`);
    const keysByNiche = new Map<string, { apiKey: string; model: string }>();
    for (const k of keyRows ?? []) {
      const apiKey = String(k.api_key ?? "").trim();
      if (k.niche_id && apiKey)
        keysByNiche.set(k.niche_id, {
          apiKey,
          model: String(k.model ?? "").trim() || "gemini-2.5-flash",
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
    const checkPhotoFor = (gemini: { apiKey: string; model: string }) => {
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
        Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && (process.env.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_AI_TOKEN));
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
        const covers = await makeCovers({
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

    // Nichos pausados cuja hora de voltar já chegou entram de novo na fila.
    await db
      .from("niches")
      .update({ paused_reason: null })
      .not("paused_reason", "is", null)
      .lte("next_run_at", new Date().toISOString());

    // Teto de ritmo: com o suficiente publicado nas últimas 24 h, a rodada só faz manutenção.
    // A fila é empurrada em 1 h para o agendador não chamar de 5 em 5 minutos à toa.
    const published24h = await publishedLast24h();
    if (published24h >= maxPerDay) {
      await db
        .from("niches")
        .update({ next_run_at: inMinutes(60) })
        .eq("active", true)
        .is("paused_reason", null)
        .lte("next_run_at", new Date().toISOString());
      console.log(
        `Teto de ritmo atingido: ${published24h}/${maxPerDay} artigos nas últimas 24 h. Nada novo nesta rodada.`,
      );
      summary = `Teto de ritmo: ${published24h}/${maxPerDay} em 24 h.`;
      await housekeeping();
      return;
    }

    // Resumo no log: o que cada nicho está esperando (deixa claro por que um nicho não entrou na fila).
    const { data: overview } = await db
      .from("niches")
      .select("name,active,paused_reason,next_run_at")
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

    // Fila: nichos vencidos, do mais atrasado para o mais novo.
    const { data: niches, error } = await db
      .from("niches")
      .select("*")
      .eq("active", true)
      .is("paused_reason", null)
      .lte("next_run_at", new Date().toISOString())
      .order("next_run_at")
      .order("created_at")
      .limit(maxNiches);
    if (error) throw error;
    if (!niches?.length) {
      console.log("Nenhum nicho com publicação pendente.");
      summary = "Nenhum nicho vencido.";
      await housekeeping();
      return;
    }
    console.log(`Fila desta rodada: ${(niches as PipelineNiche[]).map((n) => n.name).join(" → ")}`);

    let quotaHits = 0;
    for (const niche of niches as PipelineNiche[]) {
      if (Date.now() - startedAt > budgetMs) {
        console.log("Tempo da rodada esgotado; os nichos restantes ficam para a próxima rodada.");
        break;
      }
      // Um artigo por nicho por dia: se este nicho já publicou hoje, ele espera a janela de amanhã.
      const mineToday = await publishedByNicheToday(niche.id);
      if (mineToday >= maxPerNicheDay) {
        await db
          .from("niches")
          .update({ next_run_at: nextRun(niche, new Date(), settings?.timezone) })
          .eq("id", niche.id);
        console.log(
          `  · ${niche.name}: já publicou ${mineToday}x hoje; fica para a próxima janela.`,
        );
        continue;
      }
      const gemini = keysByNiche.get(niche.id);
      if (!gemini) {
        // Sem chave própria: não usa a de outro assunto (misturaria as cotas e esconderia a falta).
        console.log(
          `  · ${niche.name}: sem chave do Gemini cadastrada; confere de novo em ${NOTHING_NEW_RETRY_MIN / 60} h.`,
        );
        await db
          .from("niches")
          .update({ next_run_at: inMinutes(NOTHING_NEW_RETRY_MIN) })
          .eq("id", niche.id);
        continue;
      }
      // Reserva o nicho: se esta execução travar ou for cancelada, ele volta sozinho e não bloqueia os outros.
      await db
        .from("niches")
        .update({ next_run_at: inMinutes(LEASE_MIN) })
        .eq("id", niche.id);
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
        const r = await runNiche(ctx);
        if (r.status === "published") published++;
        else pending++;
        await db
          .from("niches")
          .update({ next_run_at: nextRun(niche, new Date(), settings?.timezone) })
          .eq("id", niche.id);
        console.log(`  ✓ ${r.status}: ${r.slug}`);
        if (published >= maxPerDay - published24h) {
          console.log(
            "Teto de ritmo atingido nesta rodada; os outros nichos ficam para a próxima.",
          );
          break;
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (e instanceof NothingNewError) {
          // Não é falha: as fontes só não têm página nova ainda.
          attempted--;
          await db.from("pipeline_runs").insert({
            niche_id: niche.id,
            step: "run",
            status: "skipped",
            message: msg,
            source: "robot",
          });
          await db
            .from("niches")
            .update({ next_run_at: inMinutes(NOTHING_NEW_RETRY_MIN) })
            .eq("id", niche.id);
          console.log(`  · ${msg} Confere de novo em ${NOTHING_NEW_RETRY_MIN / 60} h.`);
          continue;
        }
        failed++;
        lastError = `${niche.name}: ${msg}`;
        console.error(`  ✗ ${msg}`);
        await db.from("pipeline_runs").insert({
          niche_id: niche.id,
          step: "run",
          status: "error",
          message: msg.slice(0, 2000),
          source: "robot",
        });
        if (e instanceof QuotaError) {
          // Limite de uso é da chave deste nicho: reagenda só ele e segue para o próximo,
          // que tem a própria chave e a própria cota.
          await db
            .from("niches")
            .update({ next_run_at: inMinutes(QUOTA_RETRY_MIN) })
            .eq("id", niche.id);
          if (++quotaHits >= 3) {
            console.log("Três nichos com o limite da própria chave atingido; encerrando a rodada.");
            break;
          }
          console.log("  Limite do Gemini nesta chave: nicho reagendado; seguindo para o próximo.");
          continue;
        }
        await handleFailure(niche, msg);
      }
    }
    summary = `${attempted} nicho(s) na fila: ${published} publicado(s), ${pending} em revisão, ${failed} com falha.`;
    await housekeeping();
  } catch (e) {
    lastError = e instanceof Error ? e.message : String(e);
    summary = `Erro: ${lastError}`.slice(0, 300);
    throw e;
  } finally {
    // O conteúdo público mudou desde o último pedido de recriação? (post aprovado, configuração editada, etc.)
    let deploy = published > 0;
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
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

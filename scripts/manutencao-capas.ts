/**
 * Gancho TEMPORÁRIO de manutenção (2026-12-17), a pedido do dono:
 *  - "diagnosticar": lista posts em revisão + motivo registrado, inventário de capas
 *    Pexels/ilustradas e grava o diagnóstico em post-images/manutencao-resultado.json
 *    (sem segredos e sem o corpo dos posts pendentes).
 *  - "executar": troca capas Pexels por ilustrações padrão em lote e publica os slugs
 *    liberados em scripts/manutencao.json, só se passarem nas checagens de idioma.
 * Remover este arquivo, o JSON e a chamada em generate.ts ao final da manutenção.
 */
import { readFileSync, existsSync } from "node:fs";
import { foreignChars, foreignWords, motivosEditoriais } from "../src/lib/pipeline-core.ts";
import { makeCovers } from "./covers.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cliente Supabase sem tipos, só o robô usa
type DB = any;

interface ManutencaoConfig {
  acao?: string;
  lote?: number;
  publicar?: string[];
  corrigirTitulo?: Record<string, string>;
}

const SEM_ACENTO =
  /\b(?:dividas|salario|salarios|automacao|pro-labore|orcamento|credito|variavel|protecao|cartao|financas|beneficios|aluguel|negocio|logica|proporcao|mudanca|emergencia|aposentadoria|beneficio|familia|familias|saude|educacao|organizacao|automatico|automatica|pratico|pratica|basico|unico|ultimo|proximo|numero|calculo|publico|servico|inicio|analise|historia|memoria|experiencia|independencia|consciencia|paciencia|urgencia|frequencia|sequencia|consequencia|referencia|preferencia|existencia|residencia|assistencia|previdencia|aliquota|isencao|tributacao|legislacao|declaracao|contribuicao|instituicao|situacao|relacao|operacao|transacao|aplicacao|simulacao|negociacao|renegociacao|amortizacao|capitalizacao|rentabilidade|liquidez|volatilidade|diversificacao)\b/gi;

function semAcento(texto: string): string[] {
  return [...new Set((String(texto ?? "").match(SEM_ACENTO) ?? []).map((w) => w.toLowerCase()))].slice(0, 20);
}

function tipoCapa(p: { cover_url?: string | null; cover_credit?: string | null }): string {
  const credit = String(p.cover_credit ?? "");
  const url = String(p.cover_url ?? "");
  if (!url) return "sem-capa";
  if (/ilustração: pauta/i.test(credit)) return "ilustrada";
  if (/pexels/i.test(credit) || /images\.pexels\.com/i.test(url)) return "pexels";
  if (/unsplash/i.test(credit) || /unsplash/i.test(url)) return "unsplash";
  if (/^imagem:/i.test(credit)) return "fonte";
  return "outra";
}

async function gravarResultado(db: DB, dados: unknown) {
  const body = Buffer.from(JSON.stringify(dados, null, 2), "utf8");
  const { error } = await db.storage
    .from("post-images")
    .upload("manutencao-resultado.json", body, { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) console.warn(`🧪 MANUTENÇÃO: não foi possível gravar o resultado: ${error.message}`);
}

async function diagnosticar(db: DB) {
  const { data: posts, error } = await db
    .from("posts")
    .select(
      "id,niche_id,title,slug,excerpt,meta_description,content,status,word_count,cover_url,cover_credit,cover_hint,photo_keyword,created_at,published_at,updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  const { data: niches } = await db
    .from("niches")
    .select("id,name,active,require_review,sensitive,image_source,paused_reason");
  const nicheById = new Map((niches ?? []).map((n: any) => [n.id, n]));
  const { data: runs } = await db
    .from("pipeline_runs")
    .select("niche_id,step,status,message,source,created_at")
    .in("step", ["publish", "write", "seo", "cover", "photo", "run"])
    .order("created_at", { ascending: false })
    .limit(400);
  const { data: secret } = await db.from("secret_settings").select("*").eq("id", 1).maybeSingle();

  const inventario: Record<string, number> = {};
  for (const p of posts ?? []) {
    const k = `${p.status}:${tipoCapa(p)}`;
    inventario[k] = (inventario[k] ?? 0) + 1;
  }

  const pendentes = (posts ?? [])
    .filter((p: any) => p.status !== "published")
    .map((p: any) => {
      const texto = [p.title, p.excerpt, p.meta_description, p.content].join("\n");
      const niche = nicheById.get(p.niche_id);
      const logs = (runs ?? [])
        .filter((r: any) => String(r.message ?? "").includes(p.slug) || String(r.message ?? "").includes(p.title))
        .slice(0, 6)
        .map((r: any) => ({ step: r.step, status: r.status, source: r.source, created_at: r.created_at, message: String(r.message).slice(0, 600) }));
      return {
        title: p.title,
        slug: p.slug,
        status: p.status,
        created_at: p.created_at,
        published_at: p.published_at,
        word_count: p.word_count,
        excerpt: p.excerpt,
        meta_description: p.meta_description,
        cover: tipoCapa(p),
        cover_credit: p.cover_credit,
        niche: niche
          ? { name: niche.name, require_review: !!niche.require_review, sensitive: !!niche.sensitive, image_source: niche.image_source }
          : null,
        estrangeiros: foreignChars(texto),
        palavrasEstrangeiras: foreignWords(texto),
        tituloSemAcento: semAcento(p.title),
        corpoSemAcento: semAcento(p.content),
        motivosEditoriaisHoje: motivosEditoriais(p.title, [p.excerpt, p.meta_description, p.content].join("\n")),
        logs,
      };
    });

  const resultado = {
    geradoEm: new Date().toISOString(),
    acao: "diagnosticar",
    cloudflareSalva: Boolean(String(secret?.cloudflare_account_id ?? "").trim() && String(secret?.cloudflare_api_token ?? "").trim()),
    totalPosts: (posts ?? []).length,
    inventario,
    niches: (niches ?? []).map((n: any) => ({
      name: n.name,
      active: n.active,
      require_review: !!n.require_review,
      sensitive: !!n.sensitive,
      image_source: n.image_source,
      paused_reason: n.paused_reason,
    })),
    pendentes,
    capasPexels: (posts ?? [])
      .filter((p: any) => tipoCapa(p) === "pexels")
      .map((p: any) => ({ slug: p.slug, title: p.title, status: p.status, cover_credit: p.cover_credit })),
  };
  await gravarResultado(db, resultado);
  console.log(
    `🧪 MANUTENÇÃO diagnóstico: ${resultado.totalPosts} posts, inventário ${JSON.stringify(inventario)}, ${pendentes.length} não publicado(s), cloudflare salva: ${resultado.cloudflareSalva ? "sim" : "não"}.`,
  );
  for (const p of pendentes)
    console.log(
      `🧪 PENDENTE ${p.status} ${p.slug} | nicho ${p.niche?.name ?? "?"} require_review=${p.niche?.require_review} sensitive=${p.niche?.sensitive} | estrangeiros=${p.estrangeiros.join(" ") || "-"} | título sem acento=${p.tituloSemAcento.join(",") || "-"} | logs=${p.logs.map((l: any) => `${l.step}: ${l.message}`).join(" || ") || "nenhum"}`,
    );
}

async function executar(db: DB, cfg: ManutencaoConfig) {
  const { data: secret } = await db.from("secret_settings").select("*").eq("id", 1).maybeSingle();
  const cloudflare = { accountId: secret?.cloudflare_account_id, token: secret?.cloudflare_api_token };
  const lote = Math.max(1, Math.min(20, Number(cfg.lote) || 10));

  // 1) Capas: troca Pexels -> ilustração padrão, em lote, sem fallback que desfaça a troca.
  const trocadas = await makeCovers({
    db,
    apiKey: "",
    textModel: "gemini-2.5-flash",
    imageModel: "gemini-2.5-flash-image",
    settings: null,
    pexelsKey: null,
    cloudflare,
    maxPerRun: lote,
    maxPerDay: 200,
    hasTime: () => true,
    replacePexels: true,
  });
  console.log(`🧪 MANUTENÇÃO capas trocadas nesta rodada: ${trocadas}`);

  // 2) Publicação dos slugs liberados, com checagem de idioma antes.
  const publicados: string[] = [];
  const barrados: { slug: string; motivo: string }[] = [];
  for (const slug of cfg.publicar ?? []) {
    const { data: p } = await db
      .from("posts")
      .select("id,title,slug,excerpt,meta_description,content,status,published_at,cover_url,cover_credit")
      .eq("slug", slug)
      .maybeSingle();
    if (!p) {
      barrados.push({ slug, motivo: "post não encontrado" });
      continue;
    }
    if (p.status === "published") {
      publicados.push(slug);
      continue;
    }
    const novoTitulo = cfg.corrigirTitulo?.[slug]?.trim();
    const titulo = novoTitulo || p.title;
    const texto = [titulo, p.excerpt, p.meta_description, p.content].join("\n");
    const estrangeiros = foreignChars(texto);
    if (estrangeiros.length) {
      barrados.push({ slug, motivo: `caracteres estrangeiros: ${estrangeiros.join(" ")}` });
      continue;
    }
    if (!String(p.content ?? "").trim() || !titulo.trim()) {
      barrados.push({ slug, motivo: "título ou corpo vazio" });
      continue;
    }
    const { error } = await db
      .from("posts")
      .update({
        status: "published",
        published_at: p.published_at ?? new Date().toISOString(),
        ...(novoTitulo ? { title: novoTitulo } : {}),
      })
      .eq("id", p.id);
    if (error) barrados.push({ slug, motivo: error.message });
    else {
      publicados.push(slug);
      console.log(`🧪 MANUTENÇÃO publicado: ${slug}`);
    }
  }
  for (const b of barrados) console.log(`🧪 MANUTENÇÃO NÃO publicado: ${b.slug} — ${b.motivo}`);

  // 3) Estado final resumido.
  const { data: posts } = await db.from("posts").select("slug,title,status,cover_url,cover_credit").limit(300);
  const inventario: Record<string, number> = {};
  for (const p of posts ?? []) {
    const k = `${p.status}:${tipoCapa(p)}`;
    inventario[k] = (inventario[k] ?? 0) + 1;
  }
  await gravarResultado(db, {
    geradoEm: new Date().toISOString(),
    acao: "executar",
    trocadas,
    publicados,
    barrados,
    inventario,
    restantesPexels: (posts ?? []).filter((p: any) => tipoCapa(p) === "pexels").map((p: any) => p.slug),
    naoPublicados: (posts ?? []).filter((p: any) => p.status !== "published").map((p: any) => ({ slug: p.slug, status: p.status })),
  });
  console.log(`🧪 MANUTENÇÃO inventário final: ${JSON.stringify(inventario)}`);
}

/** Devolve true se a manutenção assumiu a rodada (o robô normal não roda). */
export async function manutencaoCapas(db: DB): Promise<boolean> {
  const path = "scripts/manutencao.json";
  if (!existsSync(path)) return false;
  let cfg: ManutencaoConfig;
  try {
    cfg = JSON.parse(readFileSync(path, "utf8")) as ManutencaoConfig;
  } catch {
    return false;
  }
  if (cfg.acao === "diagnosticar") {
    await diagnosticar(db);
    return true;
  }
  if (cfg.acao === "executar") {
    await executar(db, cfg);
    return true;
  }
  return false;
}

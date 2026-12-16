/**
 * Capas de bancos de fotos GRATUITOS (Pexels ou Unsplash), para nichos com "Imagem: banco gratuito".
 * Usa a palavra-chave que o Gemini sugeriu (photo_keyword) e grava o crédito do fotógrafo (exigido pelos bancos).
 * As fotos são exibidas direto do banco (permitido pelos termos dos dois serviços); nada é copiado de outros blogs.
 *
 * Também troca, uma única vez, a capa de artigos que ainda usam a imagem do blog de referência
 * ("Imagem: dominio"). Assim, escolher "Banco de fotos gratuito" no nicho vale para os próximos
 * artigos e para os já publicados, sem apagar uma capa de banco que já esteja no lugar.
 */
import { stockReplacesCover } from "./image-policy.ts";
import { imageTextIssue } from "../src/lib/pipeline-core.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- recorte do cliente Supabase sem tipos genéricos; só o robô usa este arquivo
type DB = any;

export interface StockOptions {
  db: DB;
  pexelsKey?: string | null;
  unsplashKey?: string | null;
  maxPerRun: number;
  hasTime: () => boolean;
  /** Revisor de visão (só o robô): barra foto com texto, marca d'água ou ano errado. */
  checkPhoto?: (url: string) => Promise<{ ok: boolean; motivo?: string; unavailable?: boolean }>;
  /** Ano corrente (2026). Padrão: relógio do servidor. */
  currentYear?: number;
}

interface Photo {
  full: string;
  thumb: string;
  alt: string;
  credit: string;
}

/** Formato mínimo das respostas dos bancos (só os campos usados aqui). */
interface PexelsJson {
  photos?: {
    src?: { large?: string; large2x?: string; medium?: string };
    alt?: string;
    photographer?: string;
  }[];
}

interface UnsplashJson {
  results?: {
    urls: { raw: string };
    alt_description?: string | null;
    user?: { name?: string };
    links?: { download_location?: string };
  }[];
}

export async function searchPexels(key: string, q: string, fetchImpl: typeof fetch = fetch): Promise<Photo[]> {
  const r = await fetchImpl(
    `https://api.pexels.com/v1/search?per_page=20&orientation=landscape&query=${encodeURIComponent(q)}`,
    { headers: { Authorization: key }, signal: AbortSignal.timeout(20_000) },
  );
  if (!r.ok) throw new Error(`Pexels respondeu ${r.status}`);
  const j = (await r.json()) as PexelsJson;
  return (j.photos ?? [])
    .map((p) => ({
      full: p.src?.large2x || p.src?.large,
      thumb: p.src?.medium || p.src?.large,
      alt: p.alt || q,
      credit: `Foto: ${p.photographer} / Pexels`,
    }))
    .filter((p): p is Photo => Boolean(p.full && p.thumb));
}

export async function searchUnsplash(key: string, q: string): Promise<Photo[]> {
  const r = await fetch(
    `https://api.unsplash.com/search/photos?per_page=20&orientation=landscape&query=${encodeURIComponent(q)}`,
    { headers: { Authorization: `Client-ID ${key}` }, signal: AbortSignal.timeout(20_000) },
  );
  if (!r.ok) throw new Error(`Unsplash respondeu ${r.status}`);
  const j = (await r.json()) as UnsplashJson;
  return (j.results ?? [])
    .map((p) => {
      // Os termos do Unsplash pedem para avisar o "download" ao usar a foto.
      if (p.links?.download_location)
        fetch(`${p.links.download_location}&client_id=${key}`).catch(() => {});
      return {
        full: `${p.urls.raw}&w=1600&q=80&fm=jpg&fit=crop`,
        thumb: `${p.urls.raw}&w=960&q=70&fm=webp&fit=crop`,
        alt: p.alt_description || q,
        credit: `Foto: ${p.user?.name} / Unsplash`,
      };
    })
    .filter((p) => Boolean(p.full && p.thumb));
}

/** Palavras que só rendem foto com documento, gráfico ou papel — o filtro local já recusa o alt por isso. */
const TEXTY =
  /\b(document|documents|report|reports|chart|charts|graph|graphs|paper|papers|receipt|receipts|invoice|invoices|calendar|sign|signs|poster|menu|book|books|notebook|planner|label|labels|logo|logos|screen|website|newspaper|magazine|contract|contracts|presentation|spreadsheet|balance|statement)\b/i;

/**
 * Termos de alt que o filtro compartilhado (`imageTextIssue`) não cobre — relatório, gráfico, planilha,
 * quadro, prancheta. Reforço local: se o revisor de visão estiver fora do ar (a foto passa sem revisão),
 * ainda assim não entra uma imagem de documento/gráfico.
 */
const ALT_TEXTY =
  /\b(report|reports|chart|charts|graph|graphs|balance sheet|statement|statements|spreadsheet|spreadsheets|diagram|diagrams|infographic|infographics|whiteboard|clipboard|ledger|ledgers|brochure|catalog|catalogue)\b/i;

/**
 * Temas neutros (sem documento, texto ou moeda) usados quando a palavra do artigo só traz fotos com
 * papel/gráfico. O dono quer uma foto mesmo assim, então o robô "troca de foto" até achar uma limpa.
 */
const FALLBACK_QUERIES = [
  "house keys wooden table",
  "green plant growing sunlight",
  "coffee cup wooden desk",
  "minimalist home interior sunlight",
  "person walking city street",
  "city skyline horizon",
];

/** Consultas em ordem: a palavra do artigo, uma versão sem termos "com texto" e temas neutros. */
function photoQueries(keyword: string, title: string): string[] {
  const base = (keyword || title || "").trim();
  const short = base
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !TEXTY.test(w))
    .slice(0, 3)
    .join(" ");
  const list = [base, short, ...FALLBACK_QUERIES];
  return [...new Set(list.map((q) => q.trim()).filter((q) => q.length >= 3))];
}

/** Dá foto aos artigos sem capa dos nichos com "banco gratuito". Devolve quantas fotos foram colocadas. */
export async function addStockPhotos(o: StockOptions): Promise<number> {
  if (!o.pexelsKey && !o.unsplashKey) return 0;
  const { data: posts } = await o.db
    .from("posts")
    .select("id,niche_id,title,photo_keyword,cover_url,cover_credit,niche:niches(image_source)")
    .in("status", ["published", "pending"])
    .order("created_at", { ascending: false })
    .limit(40);
  let done = 0;
  const used = new Set(
    (posts ?? []).flatMap((p) => (p.cover_url ? [p.cover_url.split("?")[0]] : [])),
  );
  for (const p of posts ?? []) {
    if (done >= o.maxPerRun || !o.hasTime()) break;
    const n = Array.isArray(p.niche) ? p.niche[0] : p.niche;
    if (!stockReplacesCover(p, n?.image_source)) continue;
    // Falhou nas últimas 24 h? Não insiste. Falha do revisor de imagem e "nenhuma foto limpa" NÃO contam:
    // aquele era o serviço fora do ar e este é "tenta outra foto" — o robô volta a procurar na próxima
    // rodada, como o dono pediu, em vez de ficar 24 h sem imagem.
    const { count: failed } = await o.db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "photo")
      .eq("status", "error")
      .not("message", "ilike", "%revisor%")
      .not("message", "ilike", "%nenhuma foto%")
      .like("message", `post ${p.id}:%`)
      .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
    if ((failed ?? 0) > 0) continue;
    const q = (p.photo_keyword || p.title || "").trim();
    try {
      const currentYear = o.currentYear ?? new Date().getFullYear();
      const refused: string[] = [];
      let photo: Photo | null = null;
      let examined = 0;
      // A palavra do artigo quase nunca basta: passa pela peneira de texto/ano e, no robô, pela
      // revisão de visão. Em vez de desistir na primeira busca, o robô troca de consulta (variações
      // e temas neutros) e de foto até achar uma que passe — o dono pediu para não desistir cedo.
      const queries = photoQueries(q, p.title || "");
      for (const query of queries) {
        if (photo || examined >= 120 || !o.hasTime()) break;
        let candidates: Photo[] = [];
        try {
          candidates = o.pexelsKey
            ? await searchPexels(o.pexelsKey, query)
            : o.unsplashKey
              ? await searchUnsplash(o.unsplashKey, query)
              : [];
        } catch {
          continue; // banco fora do ar nesta consulta: tenta a próxima palavra
        }
        for (const cand of candidates.slice(0, 15)) {
          if (used.has(cand.full.split("?")[0])) continue;
          if (examined >= 120) break;
          examined++;
          const issue =
            imageTextIssue(cand.alt, query, currentYear) ||
            (ALT_TEXTY.test(cand.alt) ? "relatório/gráfico no alt" : "");
          if (issue) {
            refused.push(`${issue}: ${cand.alt.slice(0, 60)}`);
            continue;
          }
          if (o.checkPhoto) {
            const check = await o.checkPhoto(cand.full);
            if (!check.ok) {
              refused.push(`${check.motivo ?? "texto na imagem"}: ${cand.alt.slice(0, 60)}`);
              continue;
            }
          }
          photo = cand;
          break;
        }
      }
      if (!photo)
        throw new Error(
          `nenhuma foto limpa para "${q}"${refused.length ? ` — ${refused.slice(0, 3).join(" | ")}` : ""}`,
        );
      used.add(photo.full.split("?")[0]);
      await o.db
        .from("posts")
        .update({
          cover_url: photo.full,
          cover_thumb_url: photo.thumb,
          // Foto ilustrativa de banco: não ler legendas automáticas em inglês.
          cover_alt: "",
          cover_credit: photo.credit.slice(0, 200),
        })
        .eq("id", p.id);
      await o.db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "photo",
        status: "ok",
        message: `post ${p.id}: ${photo.credit}`,
        source: "robot",
      });
      console.log(`  📷 foto de banco gratuito: ${p.title}`);
      done++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`  sem foto para "${p.title}": ${msg}`);
      await o.db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "photo",
        status: "error",
        message: `post ${p.id}: ${msg}`.slice(0, 2000),
        source: "robot",
      });
    }
  }
  return done;
}

/**
 * Capa a partir da imagem principal da PÁGINA DE REFERÊNCIA, para os artigos reescritos no modo
 * "Fontes de referência". Só roda no robô (Node) — o navegador não pode baixar outros sites.
 *
 * Por que existe: o leitor quer ver no artigo a mesma imagem que viu no site de origem. Em vez de
 * apontar para o arquivo do outro blog (hotlink, que quebra e não é nosso), a imagem é baixada,
 * reduzida (JPEG até 2048 px + miniatura WebP 960 px + miniatura pequena WebP 240 px) e enviada
 * para o Storage público "post-images". O crédito com o domínio de origem aparece abaixo da capa.
 *
 * Resolução: o corpo das páginas costuma trazer a miniatura (-740x400); aqui o robô tenta o arquivo
 * original (sem o sufixo de tamanho) e fica com a maior versão que baixar. Nada é ampliado: esticar
 * uma fonte pequena só deixa a imagem borrada, e a capa nunca precisa passar do tamanho da fonte.
 *
 * Limite de uso: até 3 capas por rodada e nunca insiste no mesmo artigo depois de uma falha nas
 * últimas 24 h (usa a tabela pipeline_runs, passo "photo"). Sem imagem na fonte, o artigo segue
 * para as outras opções (banco gratuito ou IA).
 *
 * Respeita a opção "Imagem de capa" do nicho: a imagem da fonte só é usada no modo "auto". Com
 * "stock" (Pexels/Unsplash), "ai" ou "none", a capa é deixada para o passo escolhido — antes a
 * fonte preenchia a capa primeiro e o banco de fotos nunca conseguia atuar.
 */
import { editorialSourceUrls, usesSourceCover } from "./image-policy.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- recorte do cliente Supabase sem tipos genéricos; só o robô usa este arquivo
type DB = any;

const BUCKET = "post-images";
const UA = "PautaBot/1.0 (+capa do artigo a partir da fonte citada; respeita robots.txt)";
const MAX_BYTES = 8_000_000;
const MAX_COVER_WIDTH = 2048;
const THUMB_WIDTH = 960;
/** Miniatura dos cartões pequenos (80–90 px): em tela retina sai nítida e pesa poucos KB. */
const MINI_WIDTH = 240;
/** Versão do arquivo: muda quando muda a qualidade/processamento (o caminho no Storage é imutável por 1 ano). */
export const COVER_TAG = "hd2";

interface Img {
  data: Buffer;
  type: string;
  ext: string;
}

/**
 * Prepara as três versões da mesma imagem:
 * - `full`: JPEG de até 2048 px, 4:4:4 (preserva os vermelhos do Sharingan e evita borrão nas bordas);
 *   nunca é ampliado — esticar uma fonte de 800 px para 2048 só inventa borrão;
 * - `thumb`: WebP de 960 px para os cartões grandes e o celular;
 * - `mini`: WebP de 240 px para os cartões pequenos (112 px na lateral, 88 px no "Continue lendo").
 *   Antes esses cartões baixavam a versão de 960 px e o navegador reduzia na hora de pintar; com o
 *   arquivo no tamanho certo, com nitidez leve (o downscale puro amolece as bordas), o quadradinho
 *   fica limpo e pesa ~8 KB.
 * Sem o "sharp", envia o original.
 */
async function optimize(
  src: Buffer,
  mime: string,
): Promise<{ full: Img; thumb: Img | null; mini: Img | null }> {
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(src).metadata();
    const width = meta.width ?? 0;
    const full = await sharp(src)
      .rotate()
      .resize({
        width: Math.min(width || MAX_COVER_WIDTH, MAX_COVER_WIDTH),
        withoutEnlargement: true,
        kernel: "lanczos3",
      })
      .jpeg({ quality: 92, chromaSubsampling: "4:4:4", progressive: true, mozjpeg: true })
      .toBuffer();
    const thumb = await sharp(src)
      .rotate()
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true, kernel: "lanczos3" })
      .webp({ quality: 88, effort: 5 })
      .toBuffer();
    const mini = await sharp(src)
      .rotate()
      .resize({ width: MINI_WIDTH, withoutEnlargement: true, kernel: "lanczos3" })
      .sharpen({ sigma: 0.6 })
      .webp({ quality: 84, effort: 5 })
      .toBuffer();
    return {
      full: { data: full, type: "image/jpeg", ext: "jpg" },
      thumb: { data: thumb, type: "image/webp", ext: "webp" },
      mini: { data: mini, type: "image/webp", ext: "webp" },
    };
  } catch (e) {
    console.warn(
      `  (sharp indisponível; enviando a imagem original: ${e instanceof Error ? e.message : e})`,
    );
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    return { full: { data: src, type: mime, ext }, thumb: null, mini: null };
  }
}

/** Endereço da miniatura pequena a partir da miniatura normal (mesmo nome, sufixo `-mini`). */
export function miniCoverPath(path: string): string {
  return path.replace(/-thumb\.webp$/, "-mini.webp");
}

async function upload(db: DB, path: string, img: Img): Promise<string> {
  const { error } = await db.storage
    .from(BUCKET)
    .upload(path, img.data, { contentType: img.type, upsert: true, cacheControl: "31536000" });
  if (error) throw new Error(`Falha ao enviar a imagem para o Storage: ${error.message}`);
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl as string;
}

/** Baixa a imagem da fonte. Devolve null quando o endereço não serve (html, arquivo grande, erro). */
async function download(url: string): Promise<{ data: Buffer; mime: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "image/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return null;
    const mime = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (mime && !mime.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.byteLength || buf.byteLength > MAX_BYTES) return null;
    return { data: buf, mime: mime || "image/jpeg" };
  } catch {
    return null;
  }
}

/**
 * O original do arquivo, sem o sufixo de tamanho que o WordPress põe na miniatura
 * ("foto-740x400.jpg" → "foto.jpg"). É o primeiro lugar onde procurar mais resolução.
 */
export function originalVariants(url: string): string[] {
  const m = /^(.+?)-\d+x\d+(\.(?:jpe?g|png|webp))(?:([?#].*))?$/i.exec(url);
  if (!m) return [];
  const variant = `${m[1]}${m[2]}${m[3] ?? ""}`;
  return variant === url ? [] : [variant];
}

/** Largura em pixels; 0 quando o "sharp" não está disponível (aí compara pelo peso do arquivo). */
async function pixelWidth(data: Buffer): Promise<number> {
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(data).metadata();
    return meta.width ?? 0;
  } catch {
    return 0;
  }
}

/** Baixa a imagem e, se houver versão original maior, troca por ela: a capa sai na melhor resolução possível. */
async function bestDownload(
  url: string,
): Promise<{ url: string; data: Buffer; mime: string; width: number } | null> {
  const first = await download(url);
  if (!first) return null;
  let best = { url, ...first, width: await pixelWidth(first.data) };
  for (const alt of originalVariants(url)) {
    const cand = await download(alt);
    if (!cand) continue;
    const width = await pixelWidth(cand.data);
    // Sem "sharp" não dá para medir: fica a que tem mais bytes (quase sempre a de mais resolução).
    const size = (x: { width: number; data: Buffer }) => x.width || x.data.byteLength;
    if (size({ width, data: cand.data }) > size(best)) best = { url: alt, ...cand, width };
  }
  return best;
}

export interface SourceCoverOptions {
  db: DB;
  maxPerRun: number;
  hasTime: () => boolean;
}

/** Coloca a imagem da fonte nos artigos reescritos. Devolve quantos foram atendidos. */
export async function addSourceCovers(o: SourceCoverOptions): Promise<number> {
  const select =
    "id,niche_id,title,slug,source_urls,cover_url,cover_thumb_url,niche:niches(image_source)";
  const { data: todos } = await o.db
    .from("posts")
    .select(select)
    .in("status", ["published", "pending"])
    .order("created_at", { ascending: false })
    .limit(60);

  // A fila é "sem capa" + "capa de uma versão anterior do arquivo". A comparação é pelo nome no
  // Storage: subir COVER_TAG refaz todas as capas uma única vez (as atuais, inclusive), sem
  // depender de um marcador em pipeline_runs que ficaria dessincronizado.
  const fila = (todos ?? []).filter(
    (p: { cover_url?: string; cover_thumb_url?: string }) =>
      !p.cover_url || !String(p.cover_thumb_url ?? "").includes(`-${COVER_TAG}-thumb`),
  );

  const since24h = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  let done = 0;
  for (const p of fila) {
    if (done >= o.maxPerRun || !o.hasTime()) break;
    const urls = editorialSourceUrls(p.source_urls);
    if (!urls.length) continue;
    const n = Array.isArray(p.niche) ? p.niche[0] : p.niche;
    if (!usesSourceCover(n?.image_source)) continue;
    const trocando = Boolean(p.cover_url);
    // Falhou nas últimas 24 h? Não insiste (evita repetir o mesmo erro a cada 15 min).
    const { count: failed } = await o.db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "photo")
      .eq("status", "error")
      .like("message", `post ${p.id}:%`)
      .gte("created_at", since24h);
    if ((failed ?? 0) > 0) continue;

    // A capa vem da FONTE PRINCIPAL: source_urls[0] é o texto que define o título e o personagem.
    // Antes a escolha era aleatória entre as fontes do post, e a capa podia mostrar outro personagem.
    let imageUrl: string | null = null;
    const byUrl = await o.db
      .from("source_items")
      .select("url,image_url")
      .in("url", urls)
      .not("image_url", "is", null)
      .limit(10);
    if (!byUrl.error && Array.isArray(byUrl.data)) {
      const rows = byUrl.data as { url: string; image_url: string }[];
      imageUrl = rows.find((r) => r.url === urls[0])?.image_url ?? null;
    }
    if (!imageUrl) {
      const byPost = await o.db
        .from("source_items")
        .select("url,image_url")
        .eq("post_id", p.id)
        .not("image_url", "is", null)
        .limit(10);
      if (!byPost.error && Array.isArray(byPost.data)) {
        const rows = byPost.data as { url: string; image_url: string }[];
        imageUrl = rows.find((r) => r.url === urls[0])?.image_url ?? null;
      }
    }
    if (!imageUrl) continue;

    try {
      const img = await bestDownload(imageUrl);
      if (!img)
        throw new Error(`imagem da fonte não pôde ser baixada (${new URL(imageUrl).hostname})`);
      const { full, thumb, mini } = await optimize(img.data, img.mime);
      // O caminho carrega a versão (hd2) e muda quando a qualidade muda: o mesmo endereço continua
      // cacheado por um ano no navegador/CDN, e o leitor veria a imagem antiga, comprimida.
      const coverUrl = await upload(o.db, `sources/${p.slug}-${COVER_TAG}.${full.ext}`, full);
      const thumbUrl = thumb
        ? await upload(o.db, `sources/${p.slug}-${COVER_TAG}-thumb.${thumb.ext}`, thumb)
        : "";
      if (thumb && mini)
        await upload(o.db, miniCoverPath(`sources/${p.slug}-${COVER_TAG}-thumb.webp`), mini);
      const host = new URL(imageUrl).hostname.replace(/^www\./, "");
      await o.db
        .from("posts")
        .update({
          cover_url: coverUrl,
          cover_thumb_url: thumbUrl,
          cover_alt: String(p.title).slice(0, 200),
          cover_credit: `Imagem: ${host}`.slice(0, 200),
        })
        .eq("id", p.id);
      const label = trocando
        ? `capa refeita em ${img.width || "?"} px (${host})`
        : `capa da fonte ${host}`;
      await o.db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "photo",
        status: "ok",
        message: `post ${p.id}: ${label}`,
        source: "robot",
      });
      console.log(`  🖼️ ${label}: ${p.title}`);
      done++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`  sem capa da fonte para "${p.title}": ${msg}`);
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

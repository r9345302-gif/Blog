/**
 * Imagens dentro do corpo do artigo, para o leitor ficar mais tempo na página.
 *
 * A capa já ocupa o topo; o miolo ficava só texto. Aqui o robô volta à página da fonte, escolhe
 * até duas imagens do corpo do texto original (fora a que virou capa, fora logo/ícone/avatar),
 * baixa na melhor resolução, converte para WebP de 1200 px e insere no artigo entre as seções —
 * a primeira antes do terceiro H2 e a segunda antes do sexto.
 *
 * Só roda no robô (Node). Cada artigo recebe as imagens uma única vez (marcador em
 * `pipeline_runs`, passo "inline") e uma falha não é repetida nas 24 h seguintes.
 */
import { originalVariants } from "./source-covers.ts";
import { editorialSourceUrls, usesSourceBodyImages } from "./image-policy.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- recorte do cliente Supabase sem tipos genéricos; só o robô usa este arquivo
type DB = any;

const BUCKET = "post-images";
const UA = "PautaBot/1.0 (+imagens do corpo a partir da fonte citada; respeita robots.txt)";
const MAX_BYTES = 8_000_000;
const MAX_WIDTH = 1200;
const MIN_WIDTH = 480;
/** Versão do arquivo/conteúdo: mudar aqui refaz as imagens com um caminho novo no Storage. */
const TAG = "inline1";

interface Img {
  data: Buffer;
  type: string;
  ext: string;
}

const SEM_IMAGEM =
  /logo|favicon|icon|avatar|autor|author|gravatar|emoji|sprite|placeholder|blank|lazy|advert|[/-]ads?[/-]|banner|pixel|spacer|captcha|share|whatsapp|telegram|facebook|twitter/i;

/** Baixa a imagem; null quando não é imagem ou passa do limite. */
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

async function pixelWidth(data: Buffer): Promise<number> {
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(data).metadata();
    return meta.width ?? 0;
  } catch {
    return 0;
  }
}

/** WebP de até 1200 px, que é o suficiente para o corpo em tela grande e pesa pouco no celular. */
async function toWebp(src: Buffer): Promise<Img> {
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(src)
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true, kernel: "lanczos3" })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    return { data: out, type: "image/webp", ext: "webp" };
  } catch (e) {
    console.warn(
      `  (sharp indisponível; enviando a imagem original: ${e instanceof Error ? e.message : e})`,
    );
    return { data: src, type: "image/jpeg", ext: "jpg" };
  }
}

/** Baixa a imagem e, se houver o arquivo original maior, troca por ele (a fonte costuma servir -740x400). */
async function bestDownload(
  url: string,
): Promise<{ data: Buffer; mime: string; width: number } | null> {
  const first = await download(url);
  if (!first) return null;
  let best = { ...first, width: await pixelWidth(first.data) };
  for (const alt of originalVariants(url)) {
    const cand = await download(alt);
    if (!cand) continue;
    const width = await pixelWidth(cand.data);
    const size = (x: { width: number; data: Buffer }) => x.width || x.data.byteLength;
    if (size({ width, data: cand.data }) > size(best))
      best = { width, data: cand.data, mime: cand.mime };
  }
  return best;
}

async function upload(db: DB, path: string, img: Img): Promise<string> {
  const { error } = await db.storage
    .from(BUCKET)
    .upload(path, img.data, { contentType: img.type, upsert: true, cacheControl: "31536000" });
  if (error) throw new Error(`Falha ao enviar a imagem para o Storage: ${error.message}`);
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl as string;
}

const abs = (src: string, base: string): string | null => {
  try {
    return new URL(src, base).toString();
  } catch {
    return null;
  }
};

/** Imagens do corpo da página, na ordem em que aparecem, sem logotipo/ícone e sem a que virou capa. */
export function bodyImageCandidates(
  html: string,
  pageUrl: string,
  capa: string | null,
): { url: string; alt: string }[] {
  const capaKey = capa
    ? (capa
        .split("/")
        .pop()
        ?.replace(/-\d+x\d+(?=\.)/, "") ?? "")
    : "";
  const vistos = new Set<string>();
  const out: { url: string; alt: string }[] = [];
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const attr = (name: string) =>
      new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(tag)?.[1] ?? "";
    const raw = attr("src") || attr("data-src") || attr("data-lazy-src") || attr("data-original");
    if (!raw || /^data:|\.svg(\?|$)|\.gif(\?|$)/i.test(raw)) continue;
    const url = abs(raw, pageUrl);
    if (!url || SEM_IMAGEM.test(url)) continue;
    const file = url.split("/").pop() ?? "";
    if (capaKey && file.replace(/-\d+x\d+(?=\.)/, "") === capaKey) continue;
    if (vistos.has(url)) continue;
    vistos.add(url);
    const alt = (attr("alt") || attr("title") || "").replace(/\s+/g, " ").trim().slice(0, 160);
    out.push({ url, alt });
    if (out.length >= 40) break;
  }
  return out;
}

/** Insere as imagens no meio do texto: antes do 3º e do 6º H2, com crédito em itálico. */
export function insertImages(
  md: string,
  imgs: { url: string; alt: string; host: string }[],
): string {
  if (!imgs.length) return md;
  const linhas = md.split("\n");
  const h2 = linhas.map((l, i) => (l.startsWith("## ") ? i : -1)).filter((i) => i >= 0);
  const alvos = [h2[2], h2[5]].filter((i) => typeof i === "number" && i > 0);
  const insercoes = new Map<number, string>();
  imgs.slice(0, alvos.length).forEach((img, k) => {
    const bloco = `![${img.alt || "Imagem do artigo"}](${img.url})\n\n*Imagem: ${img.host}*`;
    insercoes.set(alvos[k]!, bloco);
  });
  const saida: string[] = [];
  linhas.forEach((l, i) => {
    const bloco = insercoes.get(i);
    if (bloco) saida.push(bloco, "");
    saida.push(l);
  });
  return saida.join("\n");
}

export interface InlineOptions {
  db: DB;
  maxPerRun: number;
  hasTime: () => boolean;
}

/** Coloca imagens no corpo dos artigos que ainda não têm. Devolve quantos artigos foram atendidos. */
export async function addInlineImages(o: InlineOptions): Promise<number> {
  const { data: posts } = await o.db
    .from("posts")
    .select(
      "id,niche_id,title,slug,source_urls,content,cover_url,updated_at,niche:niches(image_source)",
    )
    .eq("status", "published")
    .not("source_urls", "is", null)
    .order("created_at", { ascending: false })
    .limit(40);

  const { data: jaFeitos } = await o.db
    .from("pipeline_runs")
    .select("message")
    .eq("step", "inline")
    .eq("status", "ok")
    .order("created_at", { ascending: false })
    .limit(500);
  const prontos = new Set(
    (jaFeitos ?? [])
      .map((r: { message?: string }) => /post ([0-9a-f-]{36})/i.exec(String(r.message ?? ""))?.[1])
      .filter(Boolean),
  );

  const since24h = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  let feitos = 0;

  for (const p of posts ?? []) {
    if (feitos >= o.maxPerRun || !o.hasTime()) break;
    // A opção do nicho manda: com "stock" ou "ai", o corpo não puxa imagens do blog de referência.
    const nm = Array.isArray(p.niche) ? p.niche[0] : p.niche;
    if (!usesSourceBodyImages(nm?.image_source)) continue;
    if (prontos.has(p.id)) continue;
    if (/\n!\[/.test(String(p.content ?? ""))) continue; // já tem imagem no corpo (artigo novo)
    const urls = editorialSourceUrls(p.source_urls);
    if (!urls.length) continue;

    const { count: failed } = await o.db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "inline")
      .eq("status", "error")
      .like("message", `post ${p.id}:%`)
      .gte("created_at", since24h);
    if ((failed ?? 0) > 0) continue;

    try {
      const pageUrl = urls[0]!;
      const res = await fetch(pageUrl, {
        headers: { "User-Agent": UA },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`fonte respondeu ${res.status}`);
      const html = await res.text();

      // A imagem que virou capa vem de source_items: não repetir a mesma foto no corpo.
      const { data: item } = await o.db
        .from("source_items")
        .select("image_url")
        .eq("url", pageUrl)
        .limit(1);
      const capa = (Array.isArray(item) && item[0]?.image_url) || null;

      const escolhidas: { url: string; alt: string; host: string }[] = [];
      for (const cand of bodyImageCandidates(html, pageUrl, capa)) {
        if (escolhidas.length >= 2) break;
        const img = await bestDownload(cand.url);
        if (!img) continue;
        if (img.width < MIN_WIDTH) continue;
        const webp = await toWebp(img.data);
        const path = `sources/${p.slug}-${TAG}-${escolhidas.length + 1}.${webp.ext}`;
        const url = await upload(o.db, path, webp);
        escolhidas.push({
          url,
          alt: cand.alt,
          host: new URL(pageUrl).hostname.replace(/^www\./, ""),
        });
      }
      if (!escolhidas.length) throw new Error("nenhuma imagem aproveitável na fonte");

      const content = insertImages(String(p.content ?? ""), escolhidas);
      const saved = await o.db
        .from("posts")
        .update({ content })
        .eq("id", p.id)
        .eq("updated_at", p.updated_at)
        .select("id")
        .single();
      if (saved.error) throw new Error(saved.error.message);
      await o.db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "inline",
        status: "ok",
        message: `post ${p.id}: ${escolhidas.length} imagem(ns) no corpo`,
        source: "robot",
      });
      console.log(`  🖼️ ${escolhidas.length} imagem(ns) no corpo: ${p.title}`);
      feitos++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`  sem imagens no corpo para "${p.title}": ${msg}`);
      await o.db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "inline",
        status: "error",
        message: `post ${p.id}: ${msg}`.slice(0, 2000),
        source: "robot",
      });
    }
  }
  return feitos;
}

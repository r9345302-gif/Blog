/**
 * Capa a partir da imagem principal da PÁGINA DE REFERÊNCIA, para os artigos reescritos no modo
 * "Fontes de referência". Só roda no robô (Node) — o navegador não pode baixar outros sites.
 *
 * Por que existe: o leitor quer ver no artigo a mesma imagem que viu no site de origem. Em vez de
 * apontar para o arquivo do outro blog (hotlink, que quebra e não é nosso), a imagem é baixada,
 * reduzida (JPEG 1280 px + miniatura WebP 480 px) e enviada para o Storage público "post-images".
 * O crédito com o domínio de origem aparece abaixo da capa.
 *
 * Limite de uso: até 3 capas por rodada e nunca insiste no mesmo artigo depois de uma falha nas
 * últimas 24 h (usa a tabela pipeline_runs, passo "photo"). Sem imagem na fonte, o artigo segue
 * para as outras opções (banco gratuito ou IA).
 */
type DB = any;

const BUCKET = "post-images";
const UA = "PautaBot/1.0 (+capa do artigo a partir da fonte citada; respeita robots.txt)";
const MAX_BYTES = 8_000_000;

interface Img {
  data: Buffer;
  type: string;
  ext: string;
}

/** Reduz a imagem: capa em JPEG 1280 px e miniatura em WebP 480 px. Sem o "sharp", usa o original. */
async function optimize(src: Buffer, mime: string): Promise<{ full: Img; thumb: Img | null }> {
  try {
    const sharp = (await import("sharp")).default;
    const full = await sharp(src).resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 82, progressive: true, mozjpeg: true }).toBuffer();
    const thumb = await sharp(src).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
    return { full: { data: full, type: "image/jpeg", ext: "jpg" }, thumb: { data: thumb, type: "image/webp", ext: "webp" } };
  } catch (e) {
    console.warn(`  (sharp indisponível; enviando a imagem original: ${e instanceof Error ? e.message : e})`);
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    return { full: { data: src, type: mime, ext }, thumb: null };
  }
}

async function upload(db: DB, path: string, img: Img): Promise<string> {
  const { error } = await db.storage.from(BUCKET).upload(path, img.data, { contentType: img.type, upsert: true, cacheControl: "31536000" });
  if (error) throw new Error(`Falha ao enviar a imagem para o Storage: ${error.message}`);
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl as string;
}

/** Baixa a imagem da fonte. Devolve null quando o endereço não serve (html, arquivo grande, erro). */
async function download(url: string): Promise<{ data: Buffer; mime: string } | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "image/*" }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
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

export interface SourceCoverOptions {
  db: DB;
  maxPerRun: number;
  hasTime: () => boolean;
}

/** Coloca a imagem da fonte nos artigos reescritos que ainda estão sem capa. Devolve quantas fez. */
export async function addSourceCovers(o: SourceCoverOptions): Promise<number> {
  const { data: posts } = await o.db
    .from("posts")
    .select("id,niche_id,title,slug,source_urls,niche:niches(image_source)")
    .in("status", ["published", "pending"])
    .eq("cover_url", "")
    .order("created_at", { ascending: false })
    .limit(40);

  const since24h = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  let done = 0;
  for (const p of posts ?? []) {
    if (done >= o.maxPerRun || !o.hasTime()) break;
    const urls: string[] = (Array.isArray(p.source_urls) ? p.source_urls : []).filter((u: unknown) => typeof u === "string" && /^https?:\/\//i.test(u));
    if (!urls.length) continue;
    const n = Array.isArray(p.niche) ? p.niche[0] : p.niche;
    if (n?.image_source === "none") continue;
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
    const byUrl = await o.db.from("source_items").select("url,image_url").in("url", urls).not("image_url", "is", null).limit(10);
    if (!byUrl.error && Array.isArray(byUrl.data)) {
      const rows = byUrl.data as { url: string; image_url: string }[];
      imageUrl = rows.find((r) => r.url === urls[0])?.image_url ?? rows[0]?.image_url ?? null;
    }
    if (!imageUrl) {
      const byPost = await o.db.from("source_items").select("url,image_url").eq("post_id", p.id).not("image_url", "is", null).limit(10);
      if (!byPost.error && Array.isArray(byPost.data)) {
        const rows = byPost.data as { url: string; image_url: string }[];
        imageUrl = rows.find((r) => r.url === urls[0])?.image_url ?? rows[0]?.image_url ?? null;
      }
    }
    if (!imageUrl) continue;

    try {
      const img = await download(imageUrl);
      if (!img) throw new Error(`imagem da fonte não pôde ser baixada (${new URL(imageUrl).hostname})`);
      const { full, thumb } = await optimize(img.data, img.mime);
      const coverUrl = await upload(o.db, `sources/${p.slug}.${full.ext}`, full);
      const thumbUrl = thumb ? await upload(o.db, `sources/${p.slug}-thumb.${thumb.ext}`, thumb) : "";
      const host = new URL(imageUrl).hostname.replace(/^www\./, "");
      await o.db
        .from("posts")
        .update({ cover_url: coverUrl, cover_thumb_url: thumbUrl, cover_alt: String(p.title).slice(0, 200), cover_credit: `Imagem: ${host}`.slice(0, 200) })
        .eq("id", p.id);
      await o.db.from("pipeline_runs").insert({ niche_id: p.niche_id, step: "photo", status: "ok", message: `post ${p.id}: capa da fonte ${host}`, source: "robot" });
      console.log(`  🖼️ capa da fonte: ${p.title}`);
      done++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`  sem capa da fonte para "${p.title}": ${msg}`);
      await o.db.from("pipeline_runs").insert({ niche_id: p.niche_id, step: "photo", status: "error", message: `post ${p.id}: ${msg}`.slice(0, 2000), source: "robot" });
    }
  }
  return done;
}

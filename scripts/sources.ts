/**
 * Leitor de fontes do modo "Fontes de referência". Só roda no robô (Node) — o navegador não pode ler outros sites.
 *
 * Por rodada de um nicho:
 *  1. descobre páginas novas em cada fonte (feed RSS/Atom ou página de blog) e guarda em source_items (endereço único);
 *  2. lê as páginas novas mais antigas (até 3), extrai o texto principal, o título e a descrição da imagem;
 *  3. os links internos de cada página lida (mesmo site) entram na fila: são os "temas relacionados" do próprio blog.
 * Respeita o robots.txt, tem limite de tempo e de tamanho, e se identifica como robô.
 */
import type { Ctx, SourceItem } from "../src/lib/pipeline-core.ts";

type DB = any;

const UA = "PautaBot/1.0 (+leitor de referências de um blog; respeita robots.txt)";
const MAX_BYTES = 2_000_000;
const MAX_PER_RUN = 3;
const MIN_WORDS = 150;

// ------------------------------------------------------------------ funções puras (testadas)

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

const stripTags = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export function isFeed(body: string): boolean {
  return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<(rss|feed|rdf:RDF)\b/i.test(body);
}

/** Endereços dos itens de um feed RSS ou Atom. */
export function parseFeed(xml: string): string[] {
  const out: string[] = [];
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    const link = /<link>([\s\S]*?)<\/link>/i.exec(m[0])?.[1];
    if (link) out.push(decode(link));
  }
  for (const m of xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)) {
    const link = /<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(m[0])?.[1] ?? /<link\b[^>]*href=["']([^"']+)["']/i.exec(m[0])?.[1];
    if (link) out.push(decode(link));
  }
  return [...new Set(out)];
}

const meta = (html: string, prop: string) =>
  new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i").exec(html)?.[1] ??
  new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i").exec(html)?.[1];

/**
 * Esta página é um artigo (e não uma lista de categoria/tag/busca)?
 * Sem isso o robô "reescrevia" menus de categoria, que têm muitas palavras soltas.
 */
export function isArticlePage(html: string, url: string): boolean {
  let path = "";
  try {
    path = new URL(url).pathname.replace(/\/+$/, "");
  } catch {
    return false;
  }
  if (/^\/(page\/\d+|search|busca|tag|tags|author|autor|arquivo|archive)\b/i.test(path)) return false;
  if (/\/(category|categoria|tag|tags|author|autor|arquivo|archive)\//i.test(path)) return false;
  const type = decode(meta(html, "og:type") ?? "").toLowerCase();
  if (type === "article") return true;
  if (type && type !== "website") return false;
  if (meta(html, "article:published_time") || /"@type"\s*:\s*"?(NewsArticle|BlogPosting|Article)"?/i.test(html)) return true;
  // Sem marcação: um único <article> e um único <h1> é o formato comum de post de blog.
  const articles = (html.match(/<article\b/gi) ?? []).length;
  const h1 = (html.match(/<h1\b/gi) ?? []).length;
  return articles === 1 && h1 === 1;
}

/** Palavras que não ajudam a identificar o assunto (para casar imagem com título). */
const STOP = new Set([
  "para", "como", "mais", "sobre", "entre", "depois", "antes", "pelo", "pela", "este", "esta", "isso",
  "aqui", "ainda", "quando", "onde", "qual", "quais", "seria", "foram", "pode", "todos", "todas",
  "the", "and", "with", "from", "that", "this", "your", "news", "noticias", "artigo", "post",
]);

const normalizedWords = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Texto principal, título, descrição e endereço da imagem de uma página de artigo. */
export function extractArticle(html: string, pageUrl = ""): { title: string; text: string; imageAlt: string; imageUrl: string } {
  const title = decode(meta(html, "og:title") ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  let body = html.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe)\b[\s\S]*?<\/\1>/gi, " ");
  body = /<article\b[\s\S]*?<\/article>/i.exec(body)?.[0] ?? /<main\b[\s\S]*?<\/main>/i.exec(body)?.[0] ?? body;
  const parts: string[] = [];
  for (const m of body.matchAll(/<(h2|h3|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const t = stripTags(m[2]);
    if (t.split(" ").length >= (m[1].toLowerCase() === "p" ? 6 : 2)) parts.push(m[1].toLowerCase().startsWith("h") ? `## ${t}` : t);
  }
  let imageAlt = decode(meta(html, "og:image:alt") ?? "");
  if (!imageAlt) imageAlt = decode(/<img\b[^>]*alt=["']([^"']{10,})["']/i.exec(body)?.[1] ?? "");

  // A capa precisa mostrar quem o artigo cita. Entre as imagens da página, ganha a que tem o
  // nome do assunto no arquivo ou na descrição (ex.: "ino-sai.jpg" num artigo sobre a Ino).
  const topic = new Set(normalizedWords(title).filter((w) => w.length >= 3 && !STOP.has(w)));
  // Quem é o assunto costuma vir no começo do título ("Sasuke com o Mangekyou...") — vale mais que o conceito.
  const lead = new Set(normalizedWords(title).slice(0, 3).filter((w) => w.length >= 3 && !STOP.has(w)));
  const candidates: { url: string; score: number }[] = [];
  const ogImage = decode(meta(html, "og:image") ?? meta(html, "twitter:image") ?? "");
  if (ogImage) candidates.push({ url: ogImage, score: 1 });
  for (const m of body.matchAll(/<img\b([^>]*)>/gi)) {
    const attrs = m[1];
    const src = (/src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)/i.exec(attrs) ?? [])[1] ?? (/data-src=["']([^"']+)/i.exec(attrs) ?? [])[1];
    if (!src) continue;
    // O WordPress (e quase todo blog) lista no srcset a versão original do arquivo, bem maior que a
    // miniatura do corpo (-740x400). Fica a maior: capa pequena fica borrada no topo do artigo.
    const srcset = (/srcset=["']([^"']+)["']/i.exec(attrs) ?? [])[1] ?? (/data-srcset=["']([^"']+)["']/i.exec(attrs) ?? [])[1] ?? "";
    const url = absolute(decode(largestFromSrcset(srcset) || src), pageUrl);
    const alt = (/alt=["']([^"']*)/i.exec(attrs) ?? [])[1] ?? "";
    const width = Number((/width=["']?(\d+)/i.exec(attrs) ?? [])[1] ?? 0);
    const file = decode(decodeURIComponentSafe(url).split("/").pop() ?? "");
    const words = new Set([...normalizedWords(file), ...normalizedWords(alt)]);
    let score = 0;
    if ([...words].some((w) => topic.has(w))) score += 3;
    if ([...words].some((w) => lead.has(w))) score += 2;
    if (width >= 600) score += 1;
    if (width >= 1000) score += 1;
    // Arquivo sem sufixo de tamanho é o original (o "-740x400" é miniatura).
    if (!/-\d+x\d+\.(?:jpe?g|png|webp)(?:$|[?#])/i.test(url)) score += 1;
    // Miniatura de YouTube (maxresdefault…) costuma ser cosplay/vídeo, não o personagem do anime.
    if (/(maxresdefault|hqdefault|mqdefault|sddefault|ytimg|youtube)/i.test(file)) score -= 3;
    if (/(logo|avatar|gravatar|sprite|icon|autor|author)/i.test(file)) score -= 5;
    candidates.push({ url, score });
  }
  const best = candidates.filter((c) => /^https?:\/\//i.test(c.url)).sort((a, b) => b.score - a.score)[0];
  const imageUrl = best?.url ?? absolute(ogImage, pageUrl);
  return { title, text: parts.join("\n\n"), imageAlt, imageUrl };
}

/**
 * A maior imagem de um srcset ("foto.jpg 740w, foto.jpg 1452w"): prefere a de mais pixels.
 * Sem descritor de largura, usa o "x" (telas retina) e, no empate, a última.
 */
export function largestFromSrcset(srcset: string): string {
  const entries = srcset
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean)
    .map((e) => {
      const [url = "", desc = ""] = e.split(/\s+/);
      const w = Number((/(\d+)w/i.exec(desc) ?? [])[1] ?? 0);
      const x = Number((/([\d.]+)x/i.exec(desc) ?? [])[1] ?? 0);
      return { url, size: w || Math.round(x * 1000) };
    })
    .filter((e) => /^https?:\/\//i.test(e.url) || e.url.startsWith("/"));
  if (!entries.length) return "";
  // sort estável: em empate (sem descritor) a última do atributo vence, como o navegador faz.
  return entries.map((e, i) => ({ ...e, i })).sort((a, b) => b.size - a.size || b.i - a.i)[0].url;
}

/** Resolve endereço relativo contra a página (quando o site usa caminho curto na imagem). */
function absolute(url: string, pageUrl: string): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (!pageUrl) return "";
  try {
    return new URL(url, pageUrl).toString();
  } catch {
    return "";
  }
}

function decodeURIComponentSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** Trechos de endereço que são estrutura do site, não assunto (WordPress e afins). */
const STRUCTURAL = new Set([
  "category", "categoria", "tag", "tags", "author", "autor", "page", "feed", "search", "busca",
  "wp-admin", "wp-login", "wp-content", "wp-json", "login", "amp",
]);
/** Páginas que nunca são artigo: contato, sobre, política, loja... */
const JUNK_PAGE = /^\/(contato|contact|sobre|about|quem-somos|privacidade|privacy|termos|terms|anuncie|anunciar|publicidade|politica|newsletter|expediente|equipe|rss|loja|minha-conta|entrar)(\/|$)/i;

/** Área editorial do endereço: /anime/x → "anime"; /category/anime/naruto/ → "anime"; /2024/post → "2024". */
function areaOf(pathname: string): string {
  return pathname.split("/").filter(Boolean).map((p) => p.toLowerCase()).find((p) => !STRUCTURAL.has(p)) ?? "";
}

/** Links do mesmo site e da MESMA área editorial que parecem artigos (ignora tags, categorias, login, arquivos...). */
export function sameSiteLinks(html: string, pageUrl: string, max = 10): string[] {
  const base = new URL(pageUrl);
  // Só o corpo da página: o menu de uma categoria levava a "Monster Hunter", "Avowed"... e não ao tema da fonte.
  const clean = html.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe)\b[\s\S]*?<\/\1>/gi, " ");
  const scope = /<article\b[\s\S]*?<\/article>/i.exec(clean)?.[0] ?? /<main\b[\s\S]*?<\/main>/i.exec(clean)?.[0] ?? clean;
  // Tema da fonte (ex.: "naruto" em /category/anime/naruto/): os links desse tema vêm primeiro.
  const topic = base.pathname.split("/").filter(Boolean).pop()?.toLowerCase() ?? "";
  // Área da página (ex.: "anime"): fora dela é outro assunto (games, detonados). Endereço por data
  // (/2024/post) não conta como área, senão um artigo de 2023 seria descartado.
  const raw = areaOf(base.pathname);
  const area = raw && !/^\d{4}$/.test(raw) ? raw : "";
  const out: { url: string; topic: number }[] = [];
  const seen = new Set<string>();
  for (const m of scope.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    let u: URL;
    try {
      u = new URL(decode(m[1]), base);
    } catch {
      continue;
    }
    if (u.host !== base.host || !/^https?:$/.test(u.protocol)) continue;
    u.search = "";
    const path = u.pathname.replace(/\/+$/, "");
    if (path.length < 8 || path === base.pathname.replace(/\/+$/, "")) continue;
    if (/\/(tag|tags|category|categoria|author|autor|page|wp-admin|wp-login|login|feed|search|busca)(\/|$)/i.test(path)) continue;
    if (JUNK_PAGE.test(path)) continue;
    if (area && areaOf(path) !== area) continue;
    if (/\.(jpg|jpeg|png|gif|webp|pdf|zip|mp4|mp3|xml|css|js)$/i.test(path)) continue;
    const url = u.toString();
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ url, topic: topic.length >= 4 && path.toLowerCase().includes(topic) ? 1 : 0 });
  }
  // Se o tema da fonte rende links suficientes, os de fora do tema não entram: um guia de jogo
  // dentro de /anime/ (ou outro assunto da mesma editoria) não vira artigo do nicho.
  const doTema = out.filter((x) => x.topic === 1);
  const pool = doTema.length >= Math.min(5, max) ? doTema : out;
  return pool
    .sort((a, b) => b.topic - a.topic)
    .slice(0, max)
    .map((x) => x.url);
}

/**
 * Converte um padrão do robots.txt em expressão regular.
 * O robots.txt usa "*" como "qualquer coisa" e "$" como "termina aqui" — sem isso,
 * uma regra de paginação de categoria bloqueava a categoria inteira.
 */
function robotsPattern(p: string): RegExp {
  const anchored = p.endsWith("$");
  const body = (anchored ? p.slice(0, -1) : p)
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join("[\\s\\S]*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** Regras do robots.txt para "*" (o padrão mais longo vence; empate vale Allow). */
export function robotsAllows(robots: string, path: string): boolean {
  let active = false;
  const rules: { allow: boolean; p: string }[] = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const [k, ...rest] = line.split(":");
    const v = rest.join(":").trim();
    if (/^user-agent$/i.test(k)) active = v === "*";
    else if (active && /^disallow$/i.test(k) && v) rules.push({ allow: false, p: v });
    else if (active && /^allow$/i.test(k) && v) rules.push({ allow: true, p: v });
  }
  const hits = rules.filter((r) => robotsPattern(r.p).test(path));
  const hit = hits.sort((a, b) => b.p.length - a.p.length || Number(b.allow) - Number(a.allow))[0];
  return hit ? hit.allow : true;
}

// ------------------------------------------------------------------ rede

async function get(url: string): Promise<{ ok: boolean; status: number; body: string }> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
  const buf = await res.arrayBuffer();
  return { ok: res.ok, status: res.status, body: new TextDecoder().decode(buf.byteLength > MAX_BYTES ? buf.slice(0, MAX_BYTES) : buf) };
}

const robotsCache = new Map<string, string>();
async function allowed(url: string): Promise<boolean> {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    try {
      const r = await get(`${u.origin}/robots.txt`);
      robotsCache.set(u.origin, r.ok ? r.body : "");
    } catch {
      robotsCache.set(u.origin, "");
    }
  }
  return robotsAllows(robotsCache.get(u.origin)!, u.pathname);
}

async function enqueue(db: DB, nicheId: string, urls: string[]) {
  if (!urls.length) return;
  await db.from("source_items").upsert(urls.map((url) => ({ niche_id: nicheId, url })), { onConflict: "niche_id,url", ignoreDuplicates: true });
}

/**
 * Ordem da fila de leitura: a ordem das fontes no painel manda. Itens da primeira fonte são lidos
 * antes dos da segunda, e páginas de uma fonte que foi removida do nicho vão para o fim (não voltam
 * a virar artigo enquanto houver material novo das fontes atuais). Empate desfaz por data.
 */
export function orderSourceQueue<T extends { url: string; created_at?: string | null }>(items: T[], sources: string[]): T[] {
  const rank = new Map<string, number>();
  sources.forEach((s, i) => {
    try {
      const origin = new URL(s).origin;
      if (!rank.has(origin)) rank.set(origin, i);
    } catch {
      // endereço inválido no painel: só não entra na prioridade
    }
  });
  const position = (url: string) => {
    try {
      return rank.get(new URL(url).origin) ?? sources.length;
    } catch {
      return sources.length;
    }
  };
  return [...items].sort(
    (a, b) => position(a.url) - position(b.url) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")),
  );
}

/** Descobre páginas novas nas fontes do nicho e devolve até 3 páginas lidas e prontas para a reescrita. */
export async function fetchSourcesFor(c: Ctx): Promise<SourceItem[]> {
  const db = c.db;
  const sources = (c.niche.sources ?? []).map((s) => String(s).trim()).filter((s) => /^https?:\/\//i.test(s)).slice(0, 10);
  if (!sources.length) throw new Error("O modo Fontes de referência está ligado, mas o nicho não tem nenhuma fonte cadastrada.");

  // 1. Descoberta
  for (const src of sources) {
    try {
      if (!(await allowed(src))) {
        console.log(`  fonte bloqueia robôs (robots.txt): ${src}`);
        continue;
      }
      const r = await get(src);
      if (!r.ok) {
        console.log(`  fonte inacessível (${r.status}): ${src}`);
        continue;
      }
      if (isFeed(r.body)) await enqueue(db, c.niche.id, parseFeed(r.body).slice(0, 20));
      else {
        const art = extractArticle(r.body, src);
        // A própria página só entra se for um artigo de verdade. Listas/categorias servem só para descobrir links.
        const self = isArticlePage(r.body, src) && art.text.split(/\s+/).length >= MIN_WORDS ? [src] : [];
        await enqueue(db, c.niche.id, [...self, ...sameSiteLinks(r.body, src, 20)]);
      }
    } catch (e) {
      console.log(`  fonte inacessível: ${src} (${e instanceof Error ? e.message : e})`);
    }
  }

  // 2. Leitura das páginas novas: a ordem das fontes no painel manda; dentro da fonte, mais antigas primeiro.
  const { data: fila } = await db.from("source_items").select("id,url,created_at").eq("niche_id", c.niche.id).eq("status", "new").order("created_at").limit(60);
  const queue = orderSourceQueue((fila ?? []) as { id: string; url: string; created_at?: string }[], sources).slice(0, 12);
  const out: SourceItem[] = [];
  for (const q of queue) {
    if (out.length >= MAX_PER_RUN) break;
    try {
      if (!(await allowed(q.url))) {
        await db.from("source_items").update({ status: "skipped", error: "bloqueado pelo robots.txt" }).eq("id", q.id);
        continue;
      }
      const r = await get(q.url);
      if (!r.ok) throw new Error(`respondeu ${r.status}`);
      const art = extractArticle(r.body, q.url);
      if (!isArticlePage(r.body, q.url)) {
        await db.from("source_items").update({ status: "skipped", title: art.title.slice(0, 300), error: "não é uma página de artigo (lista, categoria ou busca)" }).eq("id", q.id);
        continue;
      }
      if (art.text.split(/\s+/).length < MIN_WORDS) {
        await db.from("source_items").update({ status: "skipped", title: art.title.slice(0, 300), error: "pouco texto (página de lista, paywall ou montada por JavaScript)" }).eq("id", q.id);
        continue;
      }
      // Guarda também a imagem principal: ela vira a capa do artigo reescrito (com crédito).
      const row: { title: string; image_url?: string } = { title: art.title.slice(0, 300) };
      if (art.imageUrl) row.image_url = art.imageUrl.slice(0, 1000);
      const { error: saveErr } = await db.from("source_items").update(row).eq("id", q.id);
      // Banco ainda sem o patch 009 (coluna image_url): não perde a leitura por isso.
      if (saveErr && row.image_url) await db.from("source_items").update({ title: row.title }).eq("id", q.id);
      // 3. Temas relacionados dentro do próprio blog
      await enqueue(db, c.niche.id, sameSiteLinks(r.body, q.url, 10));
      out.push({ id: q.id, url: q.url, title: art.title, text: art.text, image_alt: art.imageAlt || undefined });
    } catch (e) {
      await db.from("source_items").update({ status: "error", error: `fonte inacessível: ${e instanceof Error ? e.message : e}`.slice(0, 300) }).eq("id", q.id);
    }
  }
  return out;
}

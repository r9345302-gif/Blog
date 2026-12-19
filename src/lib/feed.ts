/**
 * Feeds do site (RSS 2.0 e Atom), montados no build a partir dos artigos publicados
 * por scripts/build-sitemap.ts. Sem dependências: roda no Node e nos testes.
 *
 * Regra do site: feed só com o que está publicado; rascunho nunca entra.
 */

export interface FeedPost {
  slug: string;
  title: string;
  excerpt?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
}

export interface FeedSite {
  /** Endereço público sem barra final, já com a subpasta (ex.: https://usuario.github.io/Blog). */
  base: string;
  name: string;
  tagline?: string | null;
  about?: string | null;
  lang?: string | null;
}

/** Um feed de blog não precisa de histórico inteiro: os 50 mais recentes bastam. */
const LIMIT = 50;

export function escapeXml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toDate(s?: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Do mais novo para o mais antigo, sem rascunho (o chamador já passa só publicado). */
function newestFirst(posts: FeedPost[]): FeedPost[] {
  return [...posts]
    .filter((p) => p.slug && p.title)
    .sort((a, b) => {
      const da = toDate(a.published_at)?.getTime() ?? 0;
      const db = toDate(b.published_at)?.getTime() ?? 0;
      return db - da;
    })
    .slice(0, LIMIT);
}

/** Base sem barra final, mesmo se a configuração vier com uma (ou várias). */
const siteBase = (base: string) => String(base ?? "").replace(/\/+$/, "");

/** URL canônica do artigo: exatamente uma barra final, nunca duas. */
const postUrl = (base: string, slug: string) =>
  `${siteBase(base)}/post/${String(slug ?? "").replace(/^\/+|\/+$/g, "")}/`;

function channelDescription(site: FeedSite): string {
  return (site.about || site.tagline || "").replace(/\s+/g, " ").trim();
}

/** RSS 2.0. */
export function rssXml(site: FeedSite, posts: FeedPost[], now = new Date()): string {
  const items = newestFirst(posts);
  const desc = channelDescription(site);
  const itens = items
    .map((p) => {
      const url = postUrl(site.base, p.slug);
      const data = toDate(p.published_at);
      return [
        "    <item>",
        `      <title>${escapeXml(p.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        data ? `      <pubDate>${data.toUTCString()}</pubDate>` : "",
        p.excerpt ? `      <description>${escapeXml(p.excerpt)}</description>` : "",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(site.name)}</title>`,
    `    <link>${escapeXml(siteBase(site.base))}/</link>`,
    `    <description>${escapeXml(desc)}</description>`,
    site.lang ? `    <language>${escapeXml(site.lang)}</language>` : "",
    `    <lastBuildDate>${now.toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(siteBase(site.base))}/feed.xml" rel="self" type="application/rss+xml" />`,
    itens,
    "  </channel>",
    "</rss>",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Atom 1.0 (é o formato que leitores modernos preferem; o RSS fica para os antigos). */
export function atomXml(site: FeedSite, posts: FeedPost[], now = new Date()): string {
  const items = newestFirst(posts);
  const desc = channelDescription(site);
  const atualizado = items.length
    ? (toDate(items[0]!.updated_at) ?? toDate(items[0]!.published_at) ?? now)
    : now;
  const entries = items
    .map((p) => {
      const url = postUrl(site.base, p.slug);
      const data = toDate(p.updated_at) ?? toDate(p.published_at) ?? now;
      return [
        "  <entry>",
        `    <title>${escapeXml(p.title)}</title>`,
        `    <link href="${escapeXml(url)}" />`,
        `    <id>${escapeXml(url)}</id>`,
        `    <updated>${data.toISOString()}</updated>`,
        p.excerpt ? `    <summary>${escapeXml(p.excerpt)}</summary>` : "",
        "  </entry>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom"${site.lang ? ` xml:lang="${escapeXml(site.lang)}"` : ""}>`,
    `  <title>${escapeXml(site.name)}</title>`,
    desc ? `  <subtitle>${escapeXml(desc)}</subtitle>` : "",
    `  <link href="${escapeXml(siteBase(site.base))}/" />`,
    `  <link rel="self" href="${escapeXml(siteBase(site.base))}/atom.xml" />`,
    `  <id>${escapeXml(siteBase(site.base))}/</id>`,
    `  <updated>${atualizado.toISOString()}</updated>`,
    entries,
    "</feed>",
  ]
    .filter(Boolean)
    .join("\n");
}

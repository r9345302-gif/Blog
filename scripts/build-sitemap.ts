/**
 * Writes sitemap.xml and robots.txt into the static output folder.
 * Run: node --experimental-strip-types scripts/build-sitemap.ts <outDir>
 * Tolerant: never fails the deploy — missing outDir or Supabase config
 * only produces warnings and a minimal sitemap.
 */
import { writeFileSync, mkdirSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { indexableTagSlugs, latestByNiche } from "../src/lib/seo-rules.ts";
import { atomXml, rssXml } from "../src/lib/feed.ts";
import { activeAuthorSlugs } from "./author-pages.ts";

const out = process.argv[2] || "dist/client";
if (!existsSync(join(out, "index.html"))) {
  console.warn(`AVISO: pasta de saída "${out}" sem index.html — sitemap ficará mínimo.`);
}
mkdirSync(out, { recursive: true });

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

type Row = Record<string, string>;

/** Página publicada vira pasta com barra final (é o endereço que o Pages entrega sem 301). */
const publicPath = (p: string) => {
  if (p === "/") return "/";
  if (/\.[a-z0-9]{2,8}$/i.test(p)) return p;
  return p.endsWith("/") ? p : `${p}/`;
};
let base = (process.env.SITE_URL || "").replace(/\/$/, "");
// SITE_BASE ("/Blog/") → "/Blog"; vazio quando o site está na raiz do domínio.
const sitePath = (process.env.SITE_BASE || "/").replace(/\/+$/, "");
let siteLang = "";
let siteName = "";
let siteTagline = "";
let siteAbout = "";
let niches: Row[] = [];
let posts: Row[] = [];
let tags: Row[] = [];
let latest = new Map<string, string>();
let authors: string[] = [];

if (url && key) {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(url, key, { auth: { persistSession: false } });
    const { data: settings } = await db
      .from("site_settings")
      .select("site_url,language,site_name,site_tagline,about")
      .eq("id", 1)
      .single();
    siteLang = String(settings?.language ?? "").trim();
    siteName = String(settings?.site_name ?? "").trim();
    siteTagline = String(settings?.site_tagline ?? "").trim();
    siteAbout = String(settings?.about ?? "")
      .replace(/\s+/g, " ")
      .trim();
    base = base || (settings?.site_url ?? "").replace(/\/$/, "");
    const [p, n, t, pt] = await Promise.all([
      db
        .from("posts")
        .select("id,slug,title,excerpt,niche_id,published_at,updated_at")
        .eq("status", "published"),
      db.from("niches").select("id,slug").eq("active", true),
      db.from("tags").select("id,slug"),
      db.from("post_tags").select("post_id,tag_id"),
    ]);
    posts = p.data ?? [];
    niches = n.data ?? [];
    if (pt.error)
      console.warn(
        "AVISO: não consegui ler post_tags; as tags ficam fora do sitemap:",
        pt.error.message,
      );
    // Tags com menos de 3 posts publicados ficam fora (a página delas também é noindex).
    const keep = new Set(
      pt.error
        ? []
        : indexableTagSlugs(
            (t.data ?? []) as unknown as { id: string; slug: string }[],
            (pt.data ?? []) as unknown as { post_id: string; tag_id: string }[],
            posts.map((x) => x.id),
          ),
    );
    tags = (t.data ?? []).filter((x: Row) => keep.has(x.slug));
    latest = latestByNiche(posts);
    authors = await activeAuthorSlugs(db);
  } catch (e) {
    console.warn("AVISO: falha ao consultar o banco para o sitemap:", (e as Error).message);
  }
} else {
  console.warn("AVISO: VITE_SUPABASE_URL/PUBLISHABLE_KEY ausentes — sitemap ficará mínimo.");
}
if (!base) console.warn("site_url vazio: defina o endereço do site em Configurações gerais.");
else if (sitePath && !base.toLowerCase().endsWith(sitePath.toLowerCase())) {
  console.warn(
    `AVISO: site_url ("${base}") não termina com "${sitePath}"; o sitemap usará "${base}${sitePath}". Corrija o campo em Configurações gerais.`,
  );
  base += sitePath;
}

const urls = [
  { loc: "/", pri: "1.0", mod: latest.get("*") },
  { loc: "/arquivo", pri: "0.6" },
  { loc: "/assuntos", pri: "0.6" },
  { loc: "/sobre", pri: "0.3" },
  // Assunto sem nenhum artigo publicado fica fora: a página existe, mas é noindex até estrear.
  ...niches
    .filter((n) => posts.some((p) => p.niche_id === n.id))
    .map((n) => ({ loc: `/nicho/${n.slug}`, pri: "0.8", mod: latest.get(n.id) })),
  ...posts.map((p) => ({ loc: `/post/${p.slug}`, pri: "0.7", mod: p.updated_at })),
  ...tags.map((t) => ({ loc: `/tag/${t.slug}`, pri: "0.4" })),
  ...authors.map((slug) => ({ loc: `/autor/${slug}`, pri: "0.4" })),
];
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${base}${publicPath(u.loc)}</loc>${"mod" in u && u.mod ? `<lastmod>${u.mod}</lastmod>` : ""}<priority>${u.pri}</priority></url>`).join("\n")}
</urlset>`;
writeFileSync(join(out, "sitemap.xml"), xml);
writeFileSync(
  join(out, "robots.txt"),
  `${sitePath ? "# Site em subpasta: buscadores só leem robots.txt na raiz do domínio; envie o sitemap pelo Search Console.\n" : ""}User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /busca\n${base ? `Sitemap: ${base}/sitemap.xml\n` : ""}`,
);
console.log(`sitemap: ${urls.length} URLs em ${out}`);

// Feeds: RSS (feed.xml, com cópia em rss.xml) e Atom (atom.xml). Só artigos publicados e com endereço montado.
if (base) {
  const feedSite = {
    base,
    name: siteName || "Blog",
    tagline: siteTagline,
    about: siteAbout,
    lang: siteLang || "pt-BR",
  };
  const feedPosts = posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    published_at: p.published_at,
    updated_at: p.updated_at,
  }));
  const rss = rssXml(feedSite, feedPosts);
  writeFileSync(join(out, "feed.xml"), rss);
  writeFileSync(join(out, "rss.xml"), rss);
  writeFileSync(join(out, "atom.xml"), atomXml(feedSite, feedPosts));
  console.log(`feeds: ${feedPosts.length} item(ns) em feed.xml, rss.xml e atom.xml`);
} else {
  console.warn("AVISO: sem endereço do site; feeds não foram gerados.");
}

// <html lang>: o HTML nasce com "pt-BR"; se o idioma configurado no admin for outro, ajusta todas as páginas geradas.
if (/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(siteLang) && siteLang !== "pt-BR") {
  let changed = 0;
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".html")) {
        const html = readFileSync(p, "utf8");
        const fixed = html.replace('<html lang="pt-BR"', `<html lang="${siteLang}"`);
        if (fixed !== html) {
          writeFileSync(p, fixed);
          changed++;
        }
      }
    }
  };
  walk(out);
  console.log(`idioma do site: lang="${siteLang}" aplicado em ${changed} página(s)`);
}

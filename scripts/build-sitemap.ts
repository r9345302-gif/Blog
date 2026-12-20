/**
 * Writes sitemap.xml and robots.txt into the static output folder.
 * Run: node --experimental-strip-types scripts/build-sitemap.ts <outDir>
 * Sem banco, preview mínimo. Banco configurado e indisponível interrompe o deploy.
 */
import { writeFileSync, mkdirSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { corrigirAcentos, isThinTag, latestByNiche } from "../src/lib/seo-rules.ts";
import { edicao, temasDaEdicao } from "../src/lib/edicao.ts";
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
    const { data: settings, error: settingsError } = await db
      .from("site_settings")
      .select("site_url,language,site_name,site_tagline,about")
      .eq("id", 1)
      .single();
    if (settingsError) throw settingsError;
    siteLang = String(settings?.language ?? "").trim();
    siteName = String(settings?.site_name ?? "").trim();
    siteTagline = String(settings?.site_tagline ?? "").trim();
    siteAbout = String(settings?.about ?? "")
      .replace(/\s+/g, " ")
      .trim();
    base = base || (settings?.site_url ?? "").replace(/\/$/, "");
    const [p, n] = await Promise.all([
      db
        .from("posts")
        .select("id,slug,title,excerpt,niche_id,published_at,updated_at,post_tags(tags(slug))")
        .eq("status", "published"),
      db.from("niches").select("id,slug").eq("active", true),
    ]);
    for (const result of [p, n]) if (result.error) throw new Error(result.error.message);
    const counts = new Map<string, number>();
    posts = (p.data ?? []).map(({ post_tags, ...row }) => {
      const edit = edicao(row.slug, row.updated_at);
      const original = post_tags.flatMap((pt: { tags: { slug: string } | null }) =>
        pt.tags ? [pt.tags.slug] : [],
      );
      for (const slug of temasDaEdicao(row.slug, row.updated_at, original))
        counts.set(slug, (counts.get(slug) ?? 0) + 1);
      return edit
        ? { ...row, title: edit.title, excerpt: edit.excerpt, updated_at: edit.data }
        : row;
    });
    niches = n.data ?? [];
    // As tags do sitemap saem das tags efetivas dos posts (com a curadoria da edição),
    // e não da tabela antiga: assim a página gerada, o noindex e o sitemap não divergem.
    tags = [...counts.entries()]
      .filter(([slug, total]) => /^[a-z0-9-]+$/.test(slug) && !isThinTag(total))
      .map(([slug]) => ({ id: slug, slug }));
    latest = latestByNiche(posts);
    authors = await activeAuthorSlugs(db);
  } catch (e) {
    throw new Error("Falha ao consultar o banco para o sitemap", { cause: e });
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
  { loc: "/ferramentas", pri: "0.8" },
  ...(existsSync(join(out, "arquivo/pagina"))
    ? readdirSync(join(out, "arquivo/pagina"))
        .filter((n) => /^\d+$/.test(n))
        .map((n) => ({ loc: `/arquivo/pagina/${n}`, pri: "0.5" }))
    : []),
  { loc: "/assuntos", pri: "0.6" },
  { loc: "/comecar", pri: "0.7" },
  { loc: "/sobre", pri: "0.3" },
  { loc: "/privacidade", pri: "0.3" },
  { loc: "/contato", pri: "0.3" },
  { loc: "/termos", pri: "0.3" },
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
  `${sitePath ? "# Site em subpasta: buscadores só leem robots.txt na raiz do domínio; envie o sitemap pelo Search Console.\n" : ""}User-agent: *\nAllow: ${sitePath}/\nDisallow: ${sitePath}/admin\nDisallow: ${sitePath}/busca\n${base ? `Sitemap: ${base}/sitemap.xml\n` : ""}`,
);
console.log(`sitemap: ${urls.length} URLs em ${out}`);

// Feeds: RSS (feed.xml, com cópia em rss.xml) e Atom (atom.xml). Só artigos publicados e com endereço montado.
if (base) {
  const feedSite = {
    base,
    name: siteName || "Blog",
    tagline: siteTagline,
    about: siteTagline || siteAbout,
    lang: siteLang || "pt-BR",
  };
  const feedPosts = posts.map((p) => ({
    slug: p.slug,
    title: corrigirAcentos(p.title),
    excerpt: corrigirAcentos(p.excerpt),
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

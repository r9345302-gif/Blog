/**
 * Confere a pasta gerada ANTES de publicar. Se algo estiver errado, o passo falha e o site antigo continua no ar.
 * Uso: node --experimental-strip-types scripts/verify-build.ts <pastaGerada>
 * Variáveis: SITE_BASE, SITE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
 * Não há variável para desligar a verificação: o deploy só publica o que passa aqui.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { activeAuthorSlugs, missingAuthorPages } from "./author-pages.ts";
import {
  hasInternalOutgoingLink,
  verificarFeeds,
  verificarPaginas,
} from "./internal-link-check.ts";

const out = process.argv[2] || "dist/client";
const sitePath = (process.env.SITE_BASE || "/").replace(/\/+$/, ""); // "/Blog" ou "" na raiz
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const errors: string[] = [];
const warnings: string[] = [];

function listFiles(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) listFiles(p, acc);
    else acc.push(p);
  }
  return acc;
}

// 1) A página inicial existe? (sem casca SPA vazia)
const indexPath = join(out, "index.html");
if (!existsSync(indexPath)) errors.push(`"${indexPath}" não existe.`);
else {
  const home = readFileSync(indexPath, "utf8");
  if (!/<main\b[\s\S]*?<h1\b/i.test(home))
    errors.push(
      "index.html parece uma casca SPA sem conteúdo pré-renderizado (sem <main> com H1).",
    );
}
const notFoundPath = join(out, "404.html");
if (!existsSync(notFoundPath)) errors.push("404.html não foi gerado.");
else {
  const html404 = readFileSync(notFoundPath, "utf8");
  if (!/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html404))
    errors.push("404.html sem meta robots noindex.");
}

// 2) O Supabase estava configurado no build? (sem isso o site sairia com posts de exemplo)
if (!url || !key) {
  errors.push(
    "VITE_SUPABASE_URL e/ou VITE_SUPABASE_PUBLISHABLE_KEY estão vazias (Settings → Secrets and variables → Actions → Variables). O site sairia com posts de exemplo.",
  );
}

// 3) Em subpasta (/Blog/), todo link/arquivo interno da página inicial precisa começar com o prefixo.
if (existsSync(indexPath) && sitePath) {
  const html = readFileSync(indexPath, "utf8");
  const bad = [...html.matchAll(/\s(?:href|src)=["'](\/(?!\/)[^"']*)["']/g)]
    .map((m) => String(m[1]))
    .filter((p) => p !== sitePath && !p.startsWith(`${sitePath}/`));
  if (bad.length) {
    errors.push(
      `${bad.length} link(s)/arquivo(s) da página inicial não começam com "${sitePath}/" (ex.: ${[...new Set(bad)].slice(0, 5).join(", ")}). ` +
        "A navegação quebraria em subpasta — me envie este erro para ajustar o roteador.",
    );
  }
}

// 4) O banco está atualizado? (coluna/tabela faltando = patch SQL não rodado → páginas quebram no build)
const SCHEMA_CHECKS: { table: string; cols: string; patch: string }[] = [
  { table: "posts", cols: "cover_url,cover_thumb_url,cover_alt", patch: "005-capas-com-ia.sql" },
  { table: "posts", cols: "cover_credit", patch: "006-fontes-de-referencia.sql" },
  { table: "posts", cols: "author_id", patch: "008-autores.sql" },
  {
    table: "authors",
    cols: "slug,name,kind,role_label,bio,avatar_url,links,disclosure",
    patch: "008-autores.sql",
  },
];
if (url && key) {
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false } });
  for (const c of SCHEMA_CHECKS) {
    const { error } = await db.from(c.table).select(c.cols).limit(1);
    if (error && !/does not exist|schema cache/i.test(error.message))
      errors.push(`falha ao consultar ${c.table}: ${error.message}`);
    else if (error) {
      errors.push(
        `o banco está desatualizado (${error.message}). Rode o arquivo supabase/patches/${c.patch} no SQL Editor do Supabase e rode o workflow de novo.`,
      );
    }
  }
}

// 5) Todo post publicado no banco tem página gerada?
if (url && key && !errors.some((e) => e.includes("banco está desatualizado"))) {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await db.from("posts").select("slug").eq("status", "published");
    if (error) throw new Error(error.message);
    const slugs = (data ?? []).map((r: { slug: string }) => r.slug);
    const files = existsSync(out)
      ? listFiles(out).map((f) => "/" + relative(out, f).replace(/\\/g, "/"))
      : [];
    const pages = new Map(
      files
        .filter((f) => f.endsWith("/index.html"))
        .map((f) => [sitePath + f.slice(0, -10), readFileSync(join(out, f.slice(1)), "utf8")]),
    );
    const sitemapPath = join(out, "sitemap.xml");
    const sitemap = existsSync(sitemapPath) ? readFileSync(sitemapPath, "utf8") : "";
    const locs = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]!);
    if (!locs.length) errors.push("sitemap.xml ausente ou sem URLs");
    else {
      const origem = process.env.SITE_URL || new URL(locs[0]!).origin;
      if (!process.env.SITE_URL) errors.push("SITE_URL não definido na verificação do build");
      errors.push(...verificarPaginas(pages, locs, origem, sitePath, slugs));
      const feeds: Record<string, string> = {};
      for (const feed of ["feed.xml", "rss.xml", "atom.xml"]) {
        const p = join(out, feed);
        feeds[feed] = existsSync(p) ? readFileSync(p, "utf8") : "";
      }
      errors.push(...verificarFeeds(feeds, origem, sitePath, slugs));
      console.log(
        `HTML: ${pages.size} páginas | sitemap: ${locs.length} endereços | feeds conferidos`,
      );
    }
    const found = new Set<string>();
    const postPageFiles = new Map<string, string>();
    for (const f of files) {
      const m = f.match(/\/post\/([^/]+)\/index\.html$/) ?? f.match(/\/post\/([^/]+)\.html$/);
      if (m) {
        const slug = decodeURIComponent(String(m[1]));
        found.add(slug);
        postPageFiles.set(slug, join(out, f.replace(/^\//, "")));
      }
    }
    console.log(
      `posts publicados no banco: ${slugs.length} | páginas de post geradas: ${found.size}`,
    );
    const missing = slugs.filter((s) => !found.has(s));
    if (missing.length) {
      errors.push(
        `${missing.length} post(s) publicado(s) sem página gerada: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? "…" : ""}`,
      );
      console.log(
        "Exemplos de .html gerados:",
        files
          .filter((f) => f.endsWith(".html"))
          .slice(0, 8)
          .join(" | ") || "(nenhum)",
      );
    }
    if (!slugs.length) warnings.push("nenhum post publicado ainda.");
    const missingInternalLinks = slugs.filter((slug) => {
      const page = postPageFiles.get(slug);
      return (
        page && !hasInternalOutgoingLink(readFileSync(page, "utf8"), process.env.SITE_BASE || "/")
      );
    });
    if (missingInternalLinks.length) {
      errors.push(
        `${missingInternalLinks.length} post(s) publicado(s) sem links internos de saída no corpo do HTML: ${missingInternalLinks.slice(0, 10).join(", ")}${missingInternalLinks.length > 10 ? "…" : ""}`,
      );
    }
    const authorSlugs = await activeAuthorSlugs(db);
    const missingAuthors = missingAuthorPages(authorSlugs, files);
    console.log(`autores ativos: ${authorSlugs.length} | sem página: ${missingAuthors.length}`);
    if (missingAuthors.length)
      errors.push(
        `${missingAuthors.length} autor(es) ativo(s) sem página gerada: ${missingAuthors.slice(0, 10).join(", ")}`,
      );
  } catch (e) {
    errors.push(`não foi possível conferir os posts no Supabase: ${(e as Error).message}`);
  }
}

for (const w of warnings) console.warn(`AVISO: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`ERRO: ${e}`);
  console.error(
    "\nO site NÃO foi publicado; a versão anterior continua no ar. Corrija o que está acima e rode o workflow de novo.",
  );
  process.exit(1);
}
console.log("Verificação do build: OK");

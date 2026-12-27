// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { slugsRevisados, temasDaEdicao } from "./src/lib/edicao";
import { revisarConteudo } from "./src/lib/revisao-conteudo";
import { ASSUNTOS } from "./src/data/assuntos";

// STATIC_EXPORT=1 (used by the GitHub Pages workflow) prerenders every reachable page to HTML.
const isStatic = !!process.env["STATIC_EXPORT"];

// SITE_BASE (ex.: "/Blog/") é necessário quando o repositório NÃO é
// "usuario.github.io" nem usa domínio próprio — o Pages publica em subpasta.
const siteBase = process.env["SITE_BASE"] || "/";
// Gera as páginas das tags efetivamente usadas pelos artigos publicados, já com a
// curadoria da edição (tags finas ficam acessíveis, mas com noindex na própria rota).
const url = process.env["VITE_SUPABASE_URL"];
const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
const tagPages: string[] = [];
// Slugs que existem de verdade, para o prerender não derrubar a publicação
// inteira por um link velho/trocado no corpo de um artigo (ex.: slug de artigo
// embaixo de /nicho/). Rota conhecida que falhar continua derrubando o build.
const postSlugs = new Set<string>();
const nichoSlugs = new Set(ASSUNTOS.map((a) => a.slug));
if (isStatic && url && key) {
  const response = await fetch(
    `${url}/rest/v1/posts?select=slug,updated_at,post_tags(tags(slug))&status=eq.published`,
    { headers: { apikey: key } },
  );
  if (!response.ok) throw new Error(`Falha ao listar tags públicas: ${response.status}`);
  const rows = (await response.json()) as {
    slug: string;
    updated_at: string | null;
    post_tags: { tags: { slug: string } | null }[];
  }[];
  for (const row of rows) if (row.slug) postSlugs.add(row.slug);
  const nichesResponse = await fetch(`${url}/rest/v1/niches?select=slug&active=eq.true`, {
    headers: { apikey: key },
  });
  if (!nichesResponse.ok)
    throw new Error(`Falha ao listar nichos públicos: ${nichesResponse.status}`);
  for (const n of (await nichesResponse.json()) as { slug: string }[])
    if (n.slug) nichoSlugs.add(n.slug);
  for (const slug of new Set(
    rows.flatMap((row) =>
      temasDaEdicao(
        row.slug,
        row.updated_at,
        (row.post_tags ?? []).flatMap((pt) => (pt.tags?.slug ? [pt.tags.slug] : [])),
      ),
    ),
  )) {
    if (slug && /^[a-z0-9-]+$/.test(slug)) tagPages.push(`/tag/${slug}/`);
  }
}

export default defineConfig({
  vite: {
    ...(isStatic && siteBase !== "/" ? { base: siteBase } : {}),
    // A capa precisa apenas da contagem. O texto integral fica no chunk do artigo.
    define: {
      __PALAVRAS_EDICAO__: JSON.stringify(
        Object.fromEntries(
          slugsRevisados().map((slug) => [
            slug,
            revisarConteudo(slug, "").split(/\s+/).filter(Boolean).length,
          ]),
        ),
      ),
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    ...(isStatic
      ? {
          // A casca SPA substituía o index.html da home por um <main> vazio.
          prerender: {
            enabled: true,
            crawlLinks: true,
            failOnError: true,
            filter: ({ path }: { path: string }) => {
              if (/[?#]|\.(?:xml|txt|png|webp|pdf)\/?$/i.test(path)) return false;
              const rota = /^\/(post|nicho)\/([a-z0-9-]+)\/?$/.exec(path);
              if (rota) {
                const conhecidos = rota[1] === "post" ? postSlugs : nichoSlugs;
                if (conhecidos.size && !conhecidos.has(rota[2]!)) {
                  console.warn(
                    `[prerender] rota desconhecida ignorada (link velho/trocado?): ${path}`,
                  );
                  return false;
                }
              }
              return true;
            },
          },
          pages: [
            "/",
            "/arquivo/",
            "/assuntos/",
            "/comecar/",
            "/sobre/",
            "/privacidade/",
            "/contato/",
            "/termos/",
            "/busca/",
            "/admin/",
            "/ferramentas/",
            ...tagPages,
            // Toda página do sitemap nasce no prerender, sem depender de
            // link alcançável pelo crawl (27/12/2026: sitemap listou URL
            // que devolvia 404). Slug vem do banco, o mesmo do sitemap.
            ...[...postSlugs].map((slug) => `/post/${slug}/`),
            ...[...nichoSlugs].map((slug) => `/nicho/${slug}/`),
          ].map((path) => ({ path })),
        }
      : {}),
  },
});

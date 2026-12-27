/**
 * Verificações do HTML estático entregue aos buscadores, sem executar JavaScript.
 * Também conferem o corpo do artigo (links marcados por ArticleBody), o sitemap,
 * o canonical, os IDs de âncora e o conteúdo dos feeds.
 */

/**
 * O corpo do artigo tem pelo menos um link interno de saída (post ou nicho) no HTML?
 * Olha só o que está dentro de <main> e marcado pelo componente do corpo: links do
 * cabeçalho, rodapé ou blocos de navegação não podem mascarar um artigo sem saída.
 */
export function hasInternalOutgoingLink(html: string, siteBase = "/"): boolean {
  const base = siteBase.replace(/\/+$/, "");
  const mains = [...html.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main>/gi)].map((m) => m[1] ?? "");
  if (!mains.length) return false;
  for (const main of mains)
    for (const match of main.matchAll(/<a\b[^>]*>/gi)) {
      const tag = match[0];
      if (!/\bdata-article-link\s*=\s*["']true["']/i.test(tag)) continue;
      const attr = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
      const href = (attr?.[1] ?? attr?.[2] ?? "").trim();
      if (!href || href.startsWith("//") || href.startsWith("#")) continue;
      const path = href.split(/[?#]/, 1)[0] ?? "";
      const relative = base
        ? path.startsWith(`${base}/`)
          ? path.slice(base.length)
          : null
        : path.startsWith("/")
          ? path
          : null;
      if (!relative) continue;
      if (/^\/(?:post|nicho)\/[^/]+\/?$/.test(relative)) return true;
    }
  return false;
}

function semScripts(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<template\b[\s\S]*?<\/template>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

function canonicalDaPagina(html: string): string[] {
  const out: string[] = [];
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    const value = (rel?.[1] ?? rel?.[2] ?? rel?.[3] ?? "").toLowerCase();
    if (!value.split(/\s+/).includes("canonical")) continue;
    const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    out.push((href?.[1] ?? href?.[2] ?? "").replace(/&amp;/g, "&"));
  }
  return out;
}

function temNoindex(html: string): boolean {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const name = /\bname\s*=\s*["']robots["']/i.test(tag);
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const value = content?.[1] ?? content?.[2] ?? "";
    if (name && /\bnoindex\b/i.test(value)) return true;
  }
  return false;
}

function idsDaPagina(html: string): Set<string> {
  const ids = new Set<string>();
  for (const match of html.matchAll(/\b(?:id|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    ids.add((match[1] ?? match[2] ?? "").replace(/&amp;/g, "&"));
  }
  return ids;
}

function slugDoLinkPost(link: string, origin: string, base: string): string | null {
  const prefix = `${origin}${base}/post/`;
  if (!link.startsWith(prefix) || !link.endsWith("/")) return null;
  const slug = link.slice(prefix.length, -1);
  if (!slug || slug.includes("/") || !/^[a-z0-9-]+$/i.test(slug)) return null;
  return slug;
}

/** Verifica o conteúdo entregue aos buscadores (páginas do sitemap), sem executar JavaScript. */
export function verificarPaginas(
  pages: Map<string, string>,
  locs: string[],
  site: string,
  base: string,
  posts: string[],
): string[] {
  const erros = new Set<string>();
  const origin = new URL(site).origin;
  const pref = base.replace(/\/+$/, "");
  const inicio = `${pref}/`;
  const mapa = new Set(locs);
  if (mapa.size !== locs.length) erros.add("URLs repetidas no sitemap");
  for (const path of [inicio, ...posts.map((slug) => `${inicio}post/${slug}/`)]) {
    if (!mapa.has(origin + path)) erros.add(`ausente do sitemap: ${path}`);
  }
  for (const loc of mapa) {
    let url: URL;
    try {
      url = new URL(loc);
    } catch {
      erros.add(`destino inválido no sitemap: ${loc}`);
      continue;
    }
    const html = pages.get(url.pathname);
    if (!html || url.origin !== origin || url.search || url.hash) {
      erros.add(`destino inválido no sitemap: ${loc}`);
      continue;
    }
    if (!url.pathname.endsWith("/")) erros.add(`destino sem barra final no sitemap: ${loc}`);
    if (temNoindex(html)) erros.add(`noindex no sitemap: ${loc}`);
    // Marcador interno renderizado como texto ("<!-- pauta-links-alvo -->"
    // escapado no HTML, 26/12/2026) reprova o build.
    if (/&lt;!--\s*pauta-/.test(html) || html.includes("pauta-links-alvo"))
      erros.add(`marcador interno visível na página: ${loc}`);
    const semCodigo = semScripts(html);
    const mains = [...semCodigo.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main>/gi)].map(
      (m) => m[1] ?? "",
    );
    const totalH1 = (semCodigo.match(/<h1\b/gi) ?? []).length;
    const h1NoMain = mains.reduce((n, m) => n + (m.match(/<h1\b/gi) ?? []).length, 0);
    if (!mains.length) erros.add(`sem <main>: ${loc}`);
    // O HTML bruto precisa ter o H1 dentro de <main>: conteúdo só entregue por
    // streaming/JavaScript (fora de <main> ou em template oculto) não conta.
    if (totalH1 !== 1 || h1NoMain !== 1) erros.add(`esperado um H1 dentro de <main>: ${loc}`);
    const ths = semCodigo.match(/<th\b[^>]*>/gi) ?? [];
    if (ths.some((tag) => !/\bscope\s*=/i.test(tag)))
      erros.add(`cabeçalho de tabela sem scope: ${loc}`);
    const canonicals = canonicalDaPagina(semCodigo);
    if (canonicals.length !== 1 || canonicals[0] !== loc) erros.add(`canonical divergente: ${loc}`);
  }
  const home = pages.get(inicio);
  if (posts.length && !home?.includes(`href="${pref}/post/`)) erros.add("home sem artigos no HTML");
  for (const [path, html] of pages) {
    const visivel = semScripts(html);
    for (const match of visivel.matchAll(/<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const href = (match[1] ?? match[2] ?? "").replace(/&amp;/g, "&");
      let url: URL;
      try {
        url = new URL(href, origin + path);
      } catch {
        continue;
      }
      if ((url.protocol !== "http:" && url.protocol !== "https:") || url.origin !== origin)
        continue;
      if (/\.[a-z0-9]{2,8}$/i.test(url.pathname)) continue;
      if (!pages.has(url.pathname)) {
        erros.add(`link quebrado ou sem barra final: ${path} → ${url.pathname}`);
        continue;
      }
      if (url.hash && url.hash.length > 1) {
        let alvo = url.hash.slice(1);
        try {
          alvo = decodeURIComponent(alvo);
        } catch {
          /* mantém o texto original */
        }
        const paginaAlvo = pages.get(url.pathname) ?? "";
        if (!idsDaPagina(semScripts(paginaAlvo)).has(alvo)) {
          erros.add(`âncora inexistente: ${path} → ${url.pathname}#${alvo}`);
        }
      }
    }
  }
  return [...erros];
}

/** Confere RSS, cópia rss.xml e Atom contra a lista de posts publicados. */
export function verificarFeeds(
  feeds: Record<string, string>,
  site: string,
  base: string,
  posts: string[],
  limit = 50,
): string[] {
  const erros: string[] = [];
  const origin = new URL(site).origin;
  const pref = base.replace(/\/+$/, "");
  const esperado = Math.min(posts.length, limit);
  const publicados = new Set(posts);
  const checar = (nome: string, xml: string, tipo: "rss" | "atom") => {
    if (!xml.trim()) {
      erros.push(`${nome} ausente ou vazio`);
      return;
    }
    if (!/^\s*<\?xml\b/.test(xml)) erros.push(`${nome}: declaração XML ausente`);
    if (tipo === "rss" && !xml.includes("</rss>")) erros.push(`${nome}: RSS sem fechamento`);
    if (tipo === "atom" && !xml.includes("</feed>")) erros.push(`${nome}: Atom sem fechamento`);
    const blocos =
      xml.match(tipo === "rss" ? /<item>[\s\S]*?<\/item>/g : /<entry>[\s\S]*?<\/entry>/g) ?? [];
    if (blocos.length !== esperado)
      erros.push(`${nome}: ${blocos.length} item(ns), esperado ${esperado}`);
    const encontrados = new Set<string>();
    for (const bloco of blocos) {
      const linkTag =
        tipo === "rss"
          ? /<link>([^<]+)<\/link>/.exec(bloco)?.[1]
          : /<link\b[^>]*\bhref\s*=\s*"([^"]+)"/.exec(bloco)?.[1];
      const link = (linkTag ?? "").replace(/&amp;/g, "&");
      const slug = slugDoLinkPost(link, origin, pref);
      if (!slug || !publicados.has(slug)) {
        erros.push(`${nome}: link inválido, externo ou sem barra final (${link || "vazio"})`);
        continue;
      }
      if (encontrados.has(slug)) {
        erros.push(`${nome}: artigo repetido (${slug})`);
        continue;
      }
      encontrados.add(slug);
      if (!/<title>[^<]+<\/title>/.test(bloco)) erros.push(`${nome}: item sem título (${slug})`);
      if (/\b(?:Invalid Date|undefined|NaN)\b/.test(bloco))
        erros.push(`${nome}: campo inválido (${slug})`);
    }
    if (posts.length <= limit) {
      const faltam = posts.filter((slug) => !encontrados.has(slug));
      if (faltam.length) erros.push(`${nome}: faltam artigos (${faltam.slice(0, 5).join(", ")})`);
    }
  };
  const rss = feeds["feed.xml"] ?? "";
  checar("feed.xml", rss, "rss");
  if ((feeds["rss.xml"] ?? "") !== rss) erros.push("rss.xml difere de feed.xml");
  checar("atom.xml", feeds["atom.xml"] ?? "", "atom");
  return erros;
}

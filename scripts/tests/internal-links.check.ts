import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hasInternalOutgoingLink,
  verificarFeeds,
  verificarPaginas,
} from "../internal-link-check.ts";

const main = (inner: string) =>
  `<header><a href="/Blog/post/menu">Menu</a></header><main id="conteudo">${inner}</main><footer><a href="/Blog/post/rodape">Rodapé</a></footer>`;

test("reconhece links do corpo do artigo dentro de <main> que incluem a subpasta do GitHub Pages", () => {
  assert.equal(
    hasInternalOutgoingLink(
      main('<a data-article-link="true" href="/Blog/post/novo">Artigo</a>'),
      "/Blog/",
    ),
    true,
  );
});

test("não conta links externos, âncoras, sem subpasta, fora de <main> nem sem marcação do corpo", () => {
  const html = main(
    '<a data-article-link="true" href="https://outro.site/post">Externo</a>' +
      '<a data-article-link="true" href="#parte">Âncora</a>' +
      '<a data-article-link="true" href="/post/novo">Sem base</a>' +
      '<a href="/Blog/post/novo">Navegação sem marcação do corpo</a>',
  );
  assert.equal(hasInternalOutgoingLink(html, "/Blog/"), false);
  assert.equal(
    hasInternalOutgoingLink(
      '<a data-article-link="true" href="/Blog/post/novo">Fora do main</a>',
      "/Blog/",
    ),
    false,
    "sem <main> não conta",
  );
});

test("na raiz, aceita links internos absolutos e ignora URLs protocol-relative", () => {
  assert.equal(
    hasInternalOutgoingLink(
      main(
        '<a data-article-link="true" href="//outro.site/x">Fora</a><a data-article-link="true" href="/post/novo/">Dentro</a>',
      ),
    ),
    true,
  );
  assert.equal(
    hasInternalOutgoingLink(main('<a data-article-link="true" href="//outro.site/x">Fora</a>')),
    false,
  );
});

test("não confunde um href de link ou imagem com uma âncora", () => {
  assert.equal(
    hasInternalOutgoingLink(
      main('<link href="/Blog/post/novo"><img src="/Blog/capa.jpg">'),
      "/Blog/",
    ),
    false,
  );
});

test("verificação de páginas: âncora quebrada, canonical duplicado e H1 fora de <main> ou só em script são reprovados", () => {
  const site = "https://teste.local";
  const locs = [site + "/", site + "/post/a/"];
  const paginas = new Map([
    [
      "/",
      '<link rel="canonical" href="https://teste.local/"><main><h1>Pauta</h1><a href="/post/a/#secao-1">Ler</a><a href="/post/a/#nao-existe">Ruim</a></main>',
    ],
    [
      "/post/a/",
      '<link rel="canonical" href="https://teste.local/post/a/"><link rel="canonical" href="https://teste.local/post/a/"><main><h2 id="secao-1">Seção</h2><table><thead><tr><th>Sem escopo</th></tr></thead></table><script>"<h1>falso</h1>"</script></main><div hidden><h1>Streaming fora do main</h1></div>',
    ],
  ]);
  const erros = verificarPaginas(paginas, locs, site, "", ["a"]).join(" ");
  assert.match(erros, /âncora inexistente/);
  assert.match(erros, /canonical divergente/);
  assert.match(erros, /esperado um H1 dentro de <main>/);
  assert.match(erros, /cabeçalho de tabela sem scope/);
  assert.doesNotMatch(erros, /secao-1/);
  // HTML de página de artigo inteiramente vazio dentro de <main> não passa.
  paginas.set(
    "/post/a/",
    '<link rel="canonical" href="https://teste.local/post/a/"><main><template id="B:0"></template></main><div hidden id="S:0"><h1>Fora</h1></div>',
  );
  assert.match(
    verificarPaginas(paginas, locs, site, "", ["a"]).join(" "),
    /esperado um H1 dentro de <main>/,
  );
});

test("verificação de feeds: item faltando, link sem barra, repetido ou de rascunho é reprovado", () => {
  const site = "https://teste.local";
  const xml = (links: string[], atom = false) =>
    atom
      ? `<?xml version="1.0"?><feed>${links.map((l) => `<entry><title>A</title><link href="${l}" /><id>${l}</id><updated>2026-01-01T00:00:00Z</updated></entry>`).join("")}</feed>`
      : `<?xml version="1.0"?><rss><channel>${links.map((l) => `<item><title>A</title><link>${l}</link><guid>${l.replace(/\/$/, "")}</guid></item>`).join("")}</channel></rss>`;
  const ok = {
    "feed.xml": xml([`${site}/post/a/`]),
    "rss.xml": xml([`${site}/post/a/`]),
    "atom.xml": xml([`${site}/post/a/`], true),
  };
  assert.deepEqual(verificarFeeds(ok, site, "", ["a"]), []);
  const faltando = { ...ok, "feed.xml": xml([]), "rss.xml": xml([]), "atom.xml": xml([], true) };
  assert.match(verificarFeeds(faltando, site, "", ["a"]).join(" "), /faltam artigos/);
  const semBarra = {
    "feed.xml": xml([`${site}/post/a`]),
    "rss.xml": xml([`${site}/post/a`]),
    "atom.xml": xml([`${site}/post/a`], true),
  };
  assert.match(verificarFeeds(semBarra, site, "", ["a"]).join(" "), /sem barra final/);
  const rascunho = {
    "feed.xml": xml([`${site}/post/rascunho/`]),
    "rss.xml": xml([`${site}/post/rascunho/`]),
    "atom.xml": xml([`${site}/post/rascunho/`], true),
  };
  assert.match(verificarFeeds(rascunho, site, "", ["a"]).join(" "), /link inválido/);
  assert.match(
    verificarFeeds({ ...ok, "rss.xml": xml([]) }, site, "", ["a"]).join(" "),
    /rss\.xml difere/,
  );
});

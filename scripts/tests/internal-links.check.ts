import assert from "node:assert/strict";
import { test } from "node:test";
import { hasInternalOutgoingLink } from "../internal-link-check.ts";

test("reconhece links do site que incluem a subpasta do GitHub Pages", () => {
  assert.equal(hasInternalOutgoingLink('<a href="/Blog/post/novo">Artigo</a>', "/Blog/"), true);
});

test("não conta links externos, âncoras nem caminhos sem a subpasta configurada", () => {
  const html = '<a href="https://outro.site/post">Externo</a><a href="#parte">Âncora</a><a href="/post/novo">Sem base</a>';
  assert.equal(hasInternalOutgoingLink(html, "/Blog/"), false);
});

test("na raiz, aceita links internos absolutos e ignora URLs protocol-relative", () => {
  assert.equal(hasInternalOutgoingLink('<a href="//outro.site/x">Fora</a><a href="/post/novo">Dentro</a>'), true);
  assert.equal(hasInternalOutgoingLink('<a href="//outro.site/x">Fora</a>'), false);
});

test("não confunde um href de link ou imagem com uma âncora", () => {
  assert.equal(hasInternalOutgoingLink('<link href="/Blog/post/novo"><img src="/Blog/capa.jpg">'), false);
});
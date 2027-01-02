/** Sidebar/colunas do artigo (02/01/2027, prévia aprovada pelo Augusto):
 * título centralizado, texto 680px + lateral 340px à direita, tópicos
 * fixos acompanhando, sidebar libera/desce só no final (sticky sem
 * rolagem interna), "Leia também" em largura total sem sidebar. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const post = readFileSync(new URL("../../src/routes/post.$slug.tsx", import.meta.url), "utf8");
const hero = readFileSync(
  new URL("../../src/components/blog/PostHero.tsx", import.meta.url),
  "utf8",
);
const corpo = readFileSync(
  new URL("../../src/components/blog/ArticleBody.tsx", import.meta.url),
  "utf8",
);

test("sidebar: título, resumo e autoria centralizados", () => {
  assert.match(hero, /text-center text-\[36px\]/);
  assert.match(hero, /max-w-\[760px\] text-center font-serif/);
  assert.match(post, /justify-center gap-x-3\.5/);
});

test("sidebar: colunas 680+340 à direita, sticky sem rolagem interna", () => {
  assert.match(post, /grid-cols-\[minmax\(0,680px\)_340px\]/);
  assert.match(post, /min-\[1190px\]:order-2 min-\[1190px\]:sticky/);
  assert.match(post, /min-\[1190px\]:self-start/);
  // Rolagem interna era o defeito da captura: nada de overflow/max-h no aside.
  const aside = post.slice(post.indexOf("<aside"), post.indexOf("</aside>"));
  assert.doesNotMatch(aside, /overflow-y-auto|max-h-\[calc\(100dvh/);
  assert.match(aside, /Depois deste guia/);
  assert.match(aside, /Meus salvos/);
});

test("sidebar: Leia também fora da grade, largura total; sumário recolhível no estreito", () => {
  const fimGrade = post.indexOf('aria-labelledby="related-posts-title"');
  const fimAside = post.indexOf("</aside>");
  assert.ok(fimAside > 0 && fimGrade > fimAside);
  assert.match(post, /<SumarioRecolhivel itens=\{sumario\} \/>/);
  assert.match(corpo, /min-\[1190px\]:hidden/);
  assert.doesNotMatch(post, /type="email"|capture|newsletter/i);
});

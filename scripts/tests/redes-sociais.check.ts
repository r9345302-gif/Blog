/** Redes sociais no site (02/01/2027): só contas prontas e confirmadas
 * — Instagram @pautablogbr e Página facebook.com/pautablog. Pinterest,
 * X e TikTok ainda sem conta pronta: nenhuma URL inventada. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const chrome = readFileSync(
  new URL("../../src/components/blog/SiteChrome.tsx", import.meta.url),
  "utf8",
);

test("redes: somente URLs confirmadas, sem inventar Pinterest/X/TikTok", () => {
  assert.match(chrome, /https:\/\/www\.instagram\.com\/pautablogbr\//);
  assert.match(chrome, /https:\/\/www\.facebook\.com\/pautablog\//);
  assert.doesNotMatch(chrome, /pinterest\.com|tiktok\.com|x\.com\/|twitter\.com/);
});

test("redes: header discreto desktop e rodapé, alvo 44px e acessível", () => {
  assert.match(chrome, /<RedesSociais variante="header" \/>/);
  assert.match(chrome, /<RedesSociais variante="rodape" \/>/);
  assert.match(chrome, /max-\[1100px\]:hidden/);
  assert.match(chrome, /h-11 w-11/);
  assert.match(chrome, /aria-label=\{rotulo\}/);
  assert.match(chrome, /target="_blank"/);
  assert.match(chrome, /rel="noopener noreferrer"/);
});

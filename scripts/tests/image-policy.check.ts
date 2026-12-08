import assert from "node:assert/strict";
import { test } from "node:test";
import { stockReplacesCover, usesSourceBodyImages, usesSourceCover } from "../image-policy.ts";

test("capa da fonte só no modo auto; banco, IA e nenhuma são respeitados", () => {
  for (const v of [undefined, null, "", "auto"]) assert.equal(usesSourceCover(v), true);
  for (const v of ["stock", "ai", "none"]) assert.equal(usesSourceCover(v), false);
});

test("corpo: banco e IA não puxam imagens do blog; auto e nenhuma mantêm", () => {
  for (const v of [undefined, null, "", "auto", "none"]) assert.equal(usesSourceBodyImages(v), true);
  for (const v of ["stock", "ai"]) assert.equal(usesSourceBodyImages(v), false);
});

test("banco substitui capa vazia ou da fonte, mas nunca capa de banco nem de outro nicho", () => {
  assert.equal(stockReplacesCover({ cover_url: "" }, "stock"), true);
  assert.equal(stockReplacesCover({}, "stock"), true);
  assert.equal(stockReplacesCover({ cover_url: "https://x/sources/a.jpg", cover_credit: "Imagem: getrichslowly.org" }, "stock"), true);
  assert.equal(stockReplacesCover({ cover_url: "https://images.pexels.com/a.jpg", cover_credit: "Foto: Ana / Pexels" }, "stock"), false);
  assert.equal(stockReplacesCover({ cover_url: "https://x/a.jpg", cover_credit: "Imagem: site.com" }, "auto"), false);
  assert.equal(stockReplacesCover({ cover_url: "" }, "ai"), false);
  assert.equal(stockReplacesCover({ cover_url: "" }, undefined), false);
});

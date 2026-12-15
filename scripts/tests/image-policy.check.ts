import assert from "node:assert/strict";
import { test } from "node:test";
import {
  editorialSourceUrls,
  isOfficialSourceUrl,
  stockReplacesCover,
  usesSourceBodyImages,
  usesSourceCover,
} from "../image-policy.ts";

test("capa da fonte só no modo auto; banco, IA e nenhuma são respeitados", () => {
  for (const v of [undefined, null, "", "auto"]) assert.equal(usesSourceCover(v), true);
  for (const v of ["stock", "ai", "none"]) assert.equal(usesSourceCover(v), false);
});

test("corpo: banco e IA não puxam imagens do blog; auto e nenhuma mantêm", () => {
  for (const v of [undefined, null, "", "auto", "none"])
    assert.equal(usesSourceBodyImages(v), true);
  for (const v of ["stock", "ai"]) assert.equal(usesSourceBodyImages(v), false);
});

test("banco substitui capa vazia ou da fonte, mas nunca capa de banco nem de outro nicho", () => {
  assert.equal(stockReplacesCover({ cover_url: "" }, "stock"), true);
  assert.equal(stockReplacesCover({}, "stock"), true);
  assert.equal(
    stockReplacesCover(
      { cover_url: "https://x/sources/a.jpg", cover_credit: "Imagem: getrichslowly.org" },
      "stock",
    ),
    true,
  );
  assert.equal(
    stockReplacesCover(
      { cover_url: "https://images.pexels.com/a.jpg", cover_credit: "Foto: Ana / Pexels" },
      "stock",
    ),
    false,
  );
  assert.equal(
    stockReplacesCover({ cover_url: "https://x/a.jpg", cover_credit: "Imagem: site.com" }, "auto"),
    false,
  );
  assert.equal(stockReplacesCover({ cover_url: "" }, "ai"), false);
  assert.equal(stockReplacesCover({ cover_url: "" }, undefined), false);
});

test("fonte oficial pode ser citada, mas nunca vira URL de imagem/capa", () => {
  for (const u of [
    "https://www.gov.br/inss/pt-br/x",
    "https://www2.camara.leg.br/lei",
    "https://normativos.bcb.gov.br/a.pdf",
    "https://gov.br/",
    "https://www.procon.sp.gov.br/a.pdf",
  ])
    assert.equal(isOfficialSourceUrl(u), true, u);
  for (const u of [
    "https://exemplo.com/gov.br",
    "https://notgov.br/x",
    "javascript:alert(1)",
    "",
    null,
  ])
    assert.equal(isOfficialSourceUrl(u), false, String(u));
  assert.deepEqual(
    editorialSourceUrls([
      "https://www.gov.br/saude/x",
      "https://blog.com/a",
      "https://blog.com/a",
      "https://www2.camara.leg.br/lei",
      "nao-e-url",
      "https://blog.com/b",
    ]),
    ["https://blog.com/a", "https://blog.com/b"],
  );
  assert.deepEqual(editorialSourceUrls(["https://www.gov.br/saude/x"]), []);
});

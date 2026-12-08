import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyImageCandidates, insertImages } from "../inline-images.ts";

const html = `
  <img src="/logo-pauta.png" alt="Logotipo">
  <img src="/wp-content/uploads/avatar-autor.jpg" alt="Autor">
  <img src="https://criticalhits.com.br/wp-content/uploads/2024/02/deidara-740x400.jpg" alt="Deidara pronto para a batalha">
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="">
  <img src="https://criticalhits.com.br/wp-content/uploads/2024/02/naruto.jpg" alt="Naruto Uzumaki">
  <img src="https://criticalhits.com.br/wp-content/uploads/2024/02/deidara-740x400.jpg" alt="Deidara repetido">
  <img src="https://criticalhits.com.br/wp-content/uploads/2024/02/sasuke.gif" alt="Gif">
  <img data-src="https://criticalhits.com.br/wp-content/uploads/2024/02/akatsuki.png" alt="">
`;

test("imagens do corpo: tira logo, avatar, gif, data: e a foto que virou capa", () => {
  const out = bodyImageCandidates(html, "https://criticalhits.com.br/anime/deidara/", "https://criticalhits.com.br/wp-content/uploads/2024/02/deidara.jpg");
  assert.deepEqual(out.map((x) => x.url.split("/").pop()), ["naruto.jpg", "akatsuki.png"]);
  assert.equal(out[0]!.alt, "Naruto Uzumaki");
  assert.equal(out[1]!.alt, "", "sem alt, fica vazio e o componente usa um texto padrão");
});

test("imagens do corpo: endereço relativo vira absoluto e repetido entra uma vez", () => {
  const out = bodyImageCandidates(
    `<img src="/fotos/a.jpg"><img src="https://site.com/fotos/a.jpg"><img src="fotos/b.png">`,
    "https://site.com/artigo/",
    null,
  );
  assert.deepEqual(out.map((x) => x.url), ["https://site.com/fotos/a.jpg", "https://site.com/artigo/fotos/b.png"]);
});

test("inserção: uma imagem antes do 3º H2 e outra antes do 6º, com crédito", () => {
  const md = Array.from({ length: 7 }, (_, i) => `## Seção ${i + 1}\n\nTexto da seção ${i + 1}.`).join("\n\n");
  const saida = insertImages(md, [
    { url: "https://cdn/a.webp", alt: "Naruto", host: "criticalhits.com.br" },
    { url: "https://cdn/b.webp", alt: "Sasuke", host: "criticalhits.com.br" },
  ]);
  assert.ok(saida.indexOf("![Naruto](https://cdn/a.webp)") < saida.indexOf("## Seção 3"));
  assert.ok(saida.indexOf("*Imagem: criticalhits.com.br*") < saida.indexOf("## Seção 3"));
  assert.ok(saida.indexOf("![Sasuke](https://cdn/b.webp)") < saida.indexOf("## Seção 6"));
  assert.ok(saida.indexOf("![Sasuke](https://cdn/b.webp)") > saida.indexOf("## Seção 5"));
});

test("inserção: sem H2 suficiente não quebra e coloca o que cabe", () => {
  const md = "## Um\n\ntexto\n\n## Dois\n\nmais texto";
  assert.equal(insertImages(md, [{ url: "https://cdn/a.webp", alt: "A", host: "x.com" }]), md);
  assert.equal(insertImages(md, []), md);
  assert.ok(insertImages("## A\n\n## B\n\n## C\n\nfim", [{ url: "u", alt: "", host: "x.com" }]).includes("![Imagem do artigo](u)"));
});

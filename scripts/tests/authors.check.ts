import assert from "node:assert/strict";
import { test } from "node:test";
import { pickAuthor } from "../../src/lib/pipeline-core.ts";
import { activeAuthorSlugs, missingAuthorPages } from "../author-pages.ts";

const a = { id: "a", weight: 1 };
const b = { id: "b", weight: 3 };
test("fixo preserva o autor do nicho sem usar RNG", () => {
  assert.equal(pickAuthor([a, b], "fixo", [], () => { throw Error("não sortear"); }), null);
});
test("rodízio não repete o último autor quando há alternativa", () => {
  assert.equal(pickAuthor([a, b], "rodar", ["b", "a"], () => .99)?.id, "a");
});
test("peso 1:3 divide o sorteio em 25% e 75%", () => {
  assert.equal(pickAuthor([a, b], "rodar", [], () => .249)?.id, "a");
  assert.equal(pickAuthor([a, b], "rodar", [], () => .25)?.id, "b");
  assert.equal(pickAuthor([a, b], "rodar", [], () => .999)?.id, "b");
});
test("um candidato pode repetir; zero candidatos retorna null", () => {
  assert.equal(pickAuthor([a], "rodar", ["a"], () => .8)?.id, "a");
  assert.equal(pickAuthor([], "rodar", [], () => 0), null);
});
test("perfis inativos e pesos inválidos não participam", () => {
  assert.equal(pickAuthor([{ ...a, active: false }, { ...b, weight: 0 }], "rodar", [], () => 0), null);
});
test("sorteio é determinístico e independente do relógio", () => {
  for (let n = 0; n < 3; n++) assert.equal(pickAuthor([a, b], "rodar", [], () => .5)?.id, "b");
});
test("verificador exige páginas dos autores ativos nas duas formas de HTML", () => {
  assert.deepEqual(missingAuthorPages(["a", "b", "c"], ["/autor/a/index.html", "/autor/b.html"]), ["c"]);
  assert.deepEqual(missingAuthorPages([], []), []);
});
test("lista de autores pagina a consulta pública e não ignora falhas", async () => {
  const offsets: number[] = [];
  const db = { from: (table: string) => {
    assert.equal(table, "authors");
    const q = { select: (cols: string) => { assert.equal(cols, "slug"); return q; }, eq: (key: string, value: boolean) => { assert.equal(key, "active"); assert.equal(value, true); return q; }, order: () => q, range: async (start: number) => {
      offsets.push(start);
      return { error: null, data: start === 0 ? Array.from({ length: 500 }, (_, i) => ({ slug: `a${i}` })) : [{ slug: "last" }] };
    } };
    return q;
  } };
  const slugs = await activeAuthorSlugs(db);
  assert.equal(slugs.length, 501);
  assert.equal(slugs.at(-1), "last");
  assert.deepEqual(offsets, [0, 500]);
  const failing: any = { from: () => ({ select: () => failing, eq: () => failing, order: () => failing, range: async () => ({ error: { message: "missing table" } }) }) };
  failing.select = () => failing; failing.eq = () => failing; failing.order = () => failing; failing.range = async () => ({ error: { message: "missing table" } });
  await assert.rejects(() => activeAuthorSlugs(failing), /008-autores/);
});
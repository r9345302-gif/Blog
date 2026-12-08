import assert from "node:assert/strict";
import { test } from "node:test";
import { pickAuthor, resolveAuthor, sourcePrompt } from "../../src/lib/pipeline-core.ts";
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

// ---------------------------------------------------------------- rodízio ligado à publicação
function authorDb(
  links: { author_id: string; weight: number }[],
  profiles: { id: string; name: string; active: boolean }[],
  recent: { author_id: string | null }[],
) {
  return {
    from(table: string) {
      if (table === "niche_authors") return { select: () => ({ eq: async () => ({ data: links, error: null }) }) };
      if (table === "authors") return { select: () => ({ in: async () => ({ data: profiles, error: null }) }) };
      if (table === "posts") return { select: () => ({ eq: () => ({ not: () => ({ order: () => ({ limit: async () => ({ data: recent, error: null }) }) }) }) }) };
      throw new Error(`tabela inesperada no teste: ${table}`);
    },
  };
}
const rodizioCtx = (db: unknown) => ({ db, niche: { id: "n1", author_mode: "rodar", author_name: "Autor do nicho" } }) as any;

test("fixo não consulta o banco e mantém a assinatura do nicho", async () => {
  const db = { from: () => { throw new Error("não deveria consultar"); } };
  assert.equal(await resolveAuthor({ db, niche: { id: "n1", author_mode: "fixo", author_name: "Nicho" } } as any, () => 0), null);
});

test("rodízio conectado respeita pesos e evita repetir o último autor", async () => {
  const links = [{ author_id: "a", weight: 1 }, { author_id: "b", weight: 3 }];
  const profiles = [{ id: "a", name: "Ana", active: true }, { id: "b", name: "Bia", active: true }];
  // O último post foi da Bia: só a Ana pode sair, independentemente do sorteio.
  assert.deepEqual(await resolveAuthor(rodizioCtx(authorDb(links, profiles, [{ author_id: "b" }])), () => 0.1), { id: "a", name: "Ana" });
  // Sem post anterior, o peso 1:3 divide o sorteio em 25%/75% (mesma regra do pickAuthor).
  assert.equal((await resolveAuthor(rodizioCtx(authorDb(links, profiles, [])), () => 0.249))?.id, "a");
  assert.equal((await resolveAuthor(rodizioCtx(authorDb(links, profiles, [])), () => 0.25))?.id, "b");
});

test("rodízio sem perfil ativo cai na assinatura do nicho", async () => {
  const db = authorDb([{ author_id: "a", weight: 1 }], [{ id: "a", name: "Ana", active: false }], []);
  assert.equal(await resolveAuthor(rodizioCtx(db), () => 0), null);
});

test("falha na consulta de perfis não impede a publicação", async () => {
  const db = { from: () => { throw new Error("008-autores ausente"); } };
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(await resolveAuthor(rodizioCtx(db), () => 0), null);
  } finally {
    console.warn = warn;
  }
});

test("prompt de fontes manda traduzir material em inglês para o idioma do site", () => {
  const c = {
    niche: { id: "n1", name: "Cultura", slug: "cultura", description: "", audience: "", tone: "", post_structure: null, extra_instructions: "", min_words: 1200, author_name: "Nicho" },
    settings: { language: "pt-BR", region: "Brasil", post_structure: "## Estrutura", site_name: "Pauta" },
    source: "robot",
  } as any;
  const prompt = sourcePrompt(c, [{ id: "s", url: "https://en.example/a", title: "A", text: "Some English text." }], "## Estrutura");
  assert.match(prompt, /podem estar em inglês/);
  assert.match(prompt, /TODO o artigo em pt-BR/);
  assert.match(prompt, /Idioma de escrita: pt-BR/);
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
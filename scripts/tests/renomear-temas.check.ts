/**
 * Renomeação dos temas (pedido do Augusto em 2026-12-19): nomes criativos
 * por slug, URL intacta, idempotente.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { renomearTemas, TEMAS_RENOMEADOS } from "../renomear-temas.ts";

function fakeDb(rows: any[]) {
  return {
    from: () => ({
      select: async () => ({ data: rows, error: null }),
      update: (patch: any) => ({
        eq: async (_col: string, id: string) => {
          const row = rows.find((r) => r.id === id);
          Object.assign(row, patch);
          return { error: null };
        },
      }),
    }),
  };
}

test("renomeia os 8 temas por slug e é idempotente", async () => {
  assert.equal(Object.keys(TEMAS_RENOMEADOS).length, 8);
  assert.equal(TEMAS_RENOMEADOS["financas-para-neurodivergentes"]?.nome, "Carteira em foco");
  const rows = Object.keys(TEMAS_RENOMEADOS).map((slug, i) => ({
    id: `n${i}`,
    slug,
    name: `Nome antigo ${i}`,
    description: "descrição antiga",
  }));
  rows.push({ id: "nx", slug: "outro-tema", name: "Outro", description: "fica" });
  const logs: string[] = [];
  const primeira = await renomearTemas(fakeDb(rows) as any, (m) => logs.push(m));
  assert.equal(primeira.atualizados, 8);
  for (const row of rows.slice(0, 8)) {
    assert.equal(row.name, TEMAS_RENOMEADOS[row.slug]?.nome);
    assert.equal(row.description, TEMAS_RENOMEADOS[row.slug]?.descricao);
  }
  assert.equal(rows[8]?.name, "Outro");
  const segunda = await renomearTemas(fakeDb(rows) as any, (m) => logs.push(m));
  assert.equal(segunda.atualizados, 0);
  assert.match(logs.at(-1) ?? "", /gancho pode ser removido/);
});

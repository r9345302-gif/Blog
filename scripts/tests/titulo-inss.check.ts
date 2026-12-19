/** Gancho temporário do título de INSS. Rodar: node --experimental-strip-types --test scripts/tests/*.check.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { atualizarTituloInss, INSS_META, INSS_TITULO, precisaAtualizar } from "../titulo-inss.ts";

function fakeDb(post: { id: string; title: string; meta_description: string } | null) {
  const updates: Record<string, string>[] = [];
  return {
    updates,
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: post, error: null }) }),
      }),
      update: (vals: Record<string, string>) => ({
        eq: async () => {
          updates.push(vals);
          return { error: null };
        },
      }),
    }),
  };
}

test("título antigo é atualizado uma vez, slug intocado", async () => {
  const db = fakeDb({ id: "1", title: "Quanto pagar de INSS no pro-labore", meta_description: "x" });
  const log = await atualizarTituloInss(db as never);
  assert.match(log, /TÍTULO INSS: título\/meta atualizados/);
  assert.deepEqual(db.updates, [{ title: INSS_TITULO, meta_description: INSS_META }]);
});

test("já atualizado não escreve de novo", async () => {
  const db = fakeDb({ id: "1", title: INSS_TITULO, meta_description: INSS_META });
  const log = await atualizarTituloInss(db as never);
  assert.match(log, /já atualizado/);
  assert.equal(db.updates.length, 0);
});

test("artigo ausente não escreve e loga", async () => {
  const db = fakeDb(null);
  const log = await atualizarTituloInss(db as never);
  assert.match(log, /não encontrado/);
  assert.equal(db.updates.length, 0);
  assert.equal(precisaAtualizar(null), false);
});

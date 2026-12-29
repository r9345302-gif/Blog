/**
 * 100% automático (29/12/2026): Augusto não quer revisar nada. Bloqueio
 * repara/reescreve e, persistindo defeito conhecido, descarta sem gravar
 * pendente e sem publicar defeituoso.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { destinoAutomatico } from "../../src/lib/pipeline-core.ts";

test("destino automático: publica limpo, repara com defeito, descarta no teto", () => {
  assert.equal(destinoAutomatico(0, 0), "publicar");
  assert.equal(destinoAutomatico(3, 0), "reparar");
  assert.equal(destinoAutomatico(1, 1), "reparar");
  assert.equal(destinoAutomatico(1, 2), "descartar");
});

test("geração nova não grava pendente nem espera humano", () => {
  const src = readFileSync(new URL("../../src/lib/pipeline-core.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /needsReview =[^;]*require_review/);
  assert.match(src, /Descartado automaticamente \(sem revisão humana\)/);
  assert.match(src, /status: "descartado"/);
  const gen = readFileSync(new URL("../generate.ts", import.meta.url), "utf8");
  assert.doesNotMatch(gen, /Post caiu em revisão/);
  assert.doesNotMatch(gen, /precisa de olho humano/);
});

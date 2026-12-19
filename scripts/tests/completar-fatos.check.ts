import assert from "node:assert/strict";
import test from "node:test";
import {
  completarHeroFacts,
  extrairFatosDoTexto,
  normalizeFacts,
} from "../../src/lib/pipeline-core.ts";

const TEXTO =
  "Exemplo fictício: quem separa 30% da renda todo mês monta a reserva sem aperto. " +
  "Guardar R$ 500 por mês, com calma e constância, já muda o jogo em casa. " +
  "A meta inicial é juntar 6 meses de contas essenciais antes de investir.";

test("normalizeFacts: ano sozinho não é dado; número fora do texto não passa; teto de 3", () => {
  const fatos = normalizeFacts(
    [
      { value: "2026", label: "Ano de referência para planejamento" },
      { value: "99%", label: "número inventado" },
      { value: "30%", label: "da renda separada no exemplo fictício" },
      { value: "R$ 500", label: "guardados por mês no exemplo fictício" },
      { value: "6 meses", label: "de contas essenciais na reserva inicial" },
      { value: "30%", label: "duplicado" },
      { value: "trinta", label: "Minutos de reunião evitados com o roteiro" },
      { value: "2026", label: "Ano de referência para planejamento financeiro e taxas" },
      { value: "4", label: "passos" },
    ],
    TEXTO,
  );
  assert.deepEqual(
    fatos.map((f) => f.value),
    ["30%", "R$ 500", "6 meses"],
  );
});

test("extrairFatosDoTexto: completa do próprio texto sem inventar", () => {
  const fatos = extrairFatosDoTexto(TEXTO, [{ value: "30%", label: "da renda" }]);
  assert.equal(fatos.length, 3);
  assert.ok(fatos.every((f) => TEXTO.includes(f.value)));
  assert.equal(extrairFatosDoTexto("Texto sem número nenhum, só orientação prática e calma.").length, 0);
});

test("completarHeroFacts: extração do modelo validada fecha os 3; sem sustento devolve menos", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () =>
    ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      facts: [
                        { value: "2026", label: "ano sozinho" },
                        { value: "30%", label: "da renda no exemplo fictício" },
                        { value: "R$ 500", label: "por mês no exemplo fictício" },
                        { value: "6 meses", label: "de reserva no exemplo fictício" },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
    }) as Response) as typeof fetch;
  try {
    const fatos = await completarHeroFacts({ apiKey: "x", model: "m" }, "Título", TEXTO, [
      { value: "2026", label: "Ano de referência" },
    ]);
    assert.equal(fatos.length, 3);
    assert.ok(!fatos.some((f) => f.value === "2026"));
    const sem = await completarHeroFacts(
      { apiKey: "x", model: "m" },
      "Título",
      "Texto só com orientação prática, sem nenhum número citado aqui dentro.",
      [],
    );
    assert.ok(sem.length < 3);
  } finally {
    globalThis.fetch = original;
  }
});

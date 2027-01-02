import assert from "node:assert/strict";
import test from "node:test";
import {
  completarHeroFacts,
  extrairFatosDoTexto,
  normalizeFacts,
} from "../../src/lib/pipeline-core.ts";

const TEXTO =
  "A reserva de emergência cobre 6 meses de despesas essenciais sem aperto em casa. " +
  "O prazo para saque da reserva é de 7 dias, com calma e constância. " +
  "A espera para uso do valor guardado é de 90 dias antes de investir.";

test("normalizeFacts: ano sozinho não é dado; número fora do texto não passa; teto de 3", () => {
  const fatos = normalizeFacts(
    [
      { value: "2026", label: "Ano de referência para planejamento" },
      { value: "99%", label: "número inventado" },
      { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
      { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
      { value: "90 dias", label: "Espera para uso do valor guardado na reserva" },
      { value: "30%", label: "duplicado" },
      { value: "trinta", label: "Minutos de reunião evitados com o roteiro" },
      { value: "2026", label: "Ano de referência para planejamento financeiro e taxas" },
      { value: "4", label: "passos" },
    ],
    TEXTO,
  );
  assert.deepEqual(
    fatos.map((f) => f.value),
    ["6 meses", "7 dias", "90 dias"],
  );
});

test("extrairFatosDoTexto: completa do próprio texto sem inventar", () => {
  const fatos = extrairFatosDoTexto(TEXTO, [{ value: "6 meses", label: "Cobertura de despesas essenciais da reserva" }]);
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
                        { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
                        { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
                        { value: "90 dias", label: "Espera para uso do valor guardado na reserva" },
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

import { reforcarTresDados } from "../../src/lib/pipeline-core.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

test("reforcarTresDados: insere trecho prático e fecha os 3; trecho inválido não altera", async () => {
  const original = globalThis.fetch;
  const dois =
    "A reserva de emergência cobre 6 meses de despesas, com prazo de 7 dias para saque.\n\n## Fechamento\nRevise o plano.";
  const responder = (obj: unknown) =>
    (async () =>
      ({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }],
          }),
      }) as Response) as typeof fetch;
  try {
    globalThis.fetch = responder({
      trecho:
        "A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque e espera de 90 dias para uso do valor guardado, sem deixar a casa descoberta e usando o restante na dívida mais cara para reduzir o saldo com calma.",
      facts: [
        { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
        { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
        { value: "90 dias", label: "Espera para uso do valor guardado na reserva" },
      ],
    });
    const r = await reforcarTresDados({ apiKey: "x", model: "m" }, "Título", dois, [
      { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
      { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
    ]);
    assert.equal(r.heroFacts.length, 3);
    assert.match(r.content, /reserva de emergência cobre/);
    assert.ok(r.content.indexOf("reserva de emergência cobre") < r.content.indexOf("## Fechamento"));

    globalThis.fetch = responder({ trecho: "Curto demais.", facts: [] });
    const sem = await reforcarTresDados({ apiKey: "x", model: "m" }, "Título", dois, [
      { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
      { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
    ]);
    assert.equal(sem.content, dois);
    assert.equal(sem.heroFacts.length, 2);
  } finally {
    globalThis.fetch = original;
  }
});

test("artigo novo com só 2 dados: reforço completa e publica com 3", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(0, 8)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  const sim = new Sim(db);
  try {
    sim.tick(D(0, 9, 50), { "*": "dois-dados" });
    const post = sim.state.db.posts[0];
    assert.equal(post.status, "published");
    assert.equal(post.hero_facts.length, 3);
    assert.match(post.content, /reserva de emergência/);
  } finally {
    sim.close();
  }
});

test("pendente só por falta do 3º dado: reprocessa, completa e publica na janela", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(1, 9)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  db.posts.push({
    id: "pDoisDados",
    niche_id: "n-Financas",
    subtopic_id: null,
    title: "Sobrou dinheiro: pagar dívida ou guardar",
    slug: "sobrou-dinheiro-pagar-divida-ou-guardar",
    excerpt: "Resumo.",
    meta_description: "Descrição.",
    status: "pending",
    word_count: 320,
    content: [
      "## Comece pelo básico",
      "A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque, com calma e constância.",
      "palavra ".repeat(300).trim(),
      "## Fechamento",
      "Revise o plano com calma.",
    ].join("\n\n"),
    hero_facts: [
      { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
      { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
    ],
    published_at: null,
    created_at: iso(D(0, 9)),
  });
  const sim = new Sim(db);
  try {
    sim.tick(D(0, 9, 50), { "*": "dois-dados" });
    const post = sim.state.db.posts.find((p: any) => p.id === "pDoisDados");
    assert.equal(post.status, "published");
    assert.equal(post.hero_facts.length, 3);
    assert.match(post.content, /reserva de emergência/);
    assert.equal(sim.state.db.posts.length, 1, "sem duplicar artigo na janela");
  } finally {
    sim.close();
  }
});

import { acrescentarLinksAlvo } from "../completar-fatos.ts";
test("links-alvo: liga alvo e pilar, idempotente, sem auto-link", () => {
  const out = acrescentarLinksAlvo({
    slug: "dividas-caras-e-baratas-qual-credor-pagar-primeiro",
    content: "Texto.\n\n## Referências\n\n- fonte",
    nicheSlug: "sair-das-dividas",
    nicheNome: "Adeus, dívida",
  })!;
  assert.ok(!out.includes("<!--"), "sem marcador visível");
  assert.ok(out.includes("/post/como-renegociar-divida-do-cartao-de-credito/"));
  assert.ok(out.includes("/nicho/sair-das-dividas/"));
  assert.ok(out.indexOf("## Continue por aqui") < out.indexOf("## Referências"));
  assert.equal(acrescentarLinksAlvo({ slug: "x", content: out }), null);
  const self = acrescentarLinksAlvo({ slug: "inss-pro-labore-quanto-pagar", content: "Texto.", nicheSlug: "financas-para-autonomos", nicheNome: "PJ sem drama" })!;
  assert.ok(!self.includes("/post/inss-pro-labore-quanto-pagar/"));
});

test("links-virada: segunda passada liga alvo novo sem duplicar título", () => {
  const antigo = acrescentarLinksAlvo({
    slug: "fatura-do-cartao-estourou-em-janeiro-o-que-fazer",
    content: "Texto.",
    nicheSlug: "sair-das-dividas",
    nicheNome: "Adeus, dívida",
  })!;
  const novo = acrescentarLinksAlvo({
    slug: "fatura-do-cartao-estourou-em-janeiro-o-que-fazer",
    content: antigo,
  })!;
  assert.ok(!novo.includes("<!--"), "sem marcador visível");
  assert.ok(novo.includes("/post/como-economizar-no-supermercado/"));
  assert.equal((novo.match(/## Continue por aqui/g) ?? []).length, 1);
  assert.equal(
    acrescentarLinksAlvo({ slug: "fatura-do-cartao-estourou-em-janeiro-o-que-fazer", content: novo }),
    null,
  );
});

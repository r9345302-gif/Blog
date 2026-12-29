/**
 * Cluster da virada (pauta aprovada pelo Augusto em 2026-12-23): 8 itens na
 * ordem do arquivo, um por janela, mesmo nicho duas vezes no dia (itens 1 e
 * 2 em Primeiros passos) sem furar o teto de 2/dia. Itens 5/8 do cluster de
 * dívidas pendentes fora da sequência não bloqueiam a virada.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLUSTER_DIVIDAS } from "../cluster-dividas.ts";
import { CLUSTER_VIRADA } from "../cluster-virada.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

test("pauta da virada: 8 itens na ordem aprovada, com links e riscos no ângulo", () => {
  assert.equal(CLUSTER_VIRADA.length, 8);
  assert.deepEqual(
    CLUSTER_VIRADA.map((i) => i.nichoSlug),
    [
      "primeiros-passos",
      "primeiros-passos",
      "financas-para-familias",
      "financas-para-autonomos",
      "financas-para-neurodivergentes",
      "financas-para-familias",
      "primeiros-passos",
      "financas-para-familias",
    ],
  );
  for (const item of CLUSTER_VIRADA) {
    assert.ok(item.titulo.endsWith("?"), item.titulo);
    assert.ok(item.angulo.includes(`"${item.titulo}"`), "título da pauta no ângulo");
    assert.match(item.angulo, /Inclua no texto/);
    assert.match(item.angulo, /Cuidado:/);
    assert.match(item.angulo, /\/post\/[a-z0-9-]+\//, "link interno com barra final");
    // Briefing sem frase de bastidor vazável (defeito de 2026-12-23).
    assert.doesNotMatch(item.angulo, /com atribuição|risco editorial|ângulo aprovado|título aprovado|links internos obrigatórios/i);
  }
  // Número sem fonte oficial não entra como fato: atribuição/ressalva no ângulo.
  assert.match(CLUSTER_VIRADA[1]!.angulo, /Decreto 13\.219/);
  assert.match(CLUSTER_VIRADA[3]!.angulo, /LC 238\/2026/);
  assert.match(CLUSTER_VIRADA[5]!.angulo, /projeção/);
  assert.match(CLUSTER_VIRADA[7]!.angulo, /média de pesquisa/);
});

const mundoVirada = (dividasPendentes: boolean) => {
  const db = freshDb({ timezone: "UTC" });
  const base = { next_run_at: iso(D(5, 9)), created_at: iso(D(-5, 9)), min_words: 100 };
  db.niches.push(
    niche("Sair das dívidas", { ...base, slug: "sair-das-dividas" }),
    niche("Primeiros passos com dinheiro", { ...base, slug: "primeiros-passos" }),
    niche("Finanças para famílias", { ...base, slug: "financas-para-familias" }),
    niche("Autônomos e PJ", { ...base, slug: "financas-para-autonomos" }),
    niche("Neurodivergentes", { ...base, slug: "financas-para-neurodivergentes" }),
    niche("Finanças para casais", { ...base, slug: "financas-para-casais" }),
  );
  // Cluster de dívidas: itens publicados; 5 e 8 pendentes pulados (fora da
  // sequência) ou todos publicados, conforme o cenário.
  CLUSTER_DIVIDAS.forEach((item, i) => {
    const pendente = dividasPendentes && (item.ordem === 5 || item.ordem === 8);
    db.posts.push({
      id: `pDivida${item.ordem}`,
      niche_id: "n-Sair das dívidas",
      subtopic_id: null,
      title: item.titulo,
      slug: `divida-${item.ordem}`,
      excerpt: "Resumo.",
      meta_description: "Descrição.",
      status: pendente ? "pending" : "published",
      word_count: 300,
      content: "palavra ".repeat(300).trim(),
      hero_facts: [],
      published_at: pendente ? null : iso(D(-4, 9 + i)),
      created_at: iso(D(-4, 9)),
    });
    if (pendente)
      for (let t = 1; t <= 2; t++)
        db.pipeline_runs.push({
          id: `rDivida${item.ordem}-${t}`,
          niche_id: "n-Sair das dívidas",
          step: "reprocess",
          status: "error",
          message: `post pDivida${item.ordem}: tentativa ${t} — continua em revisão`,
          source: "robot",
          created_at: iso(D(-1, 9, t * 5)),
        });
  });
  return db;
};

test("dívidas 5/8 pendentes fora da sequência não bloqueiam a virada", () => {
  const sim = new Sim(mundoVirada(true));
  try {
    const r = sim.tick(D(0, 8, 30)); // antes da janela: só registra
    assert.match(r.stdout, /📌 CLUSTER VIRADA na fila: item 1\/8/);
    const subs = sim.state.db.subtopics.filter((s: any) =>
      CLUSTER_VIRADA.some((i) => i.titulo === s.title),
    );
    assert.equal(subs.length, 1, "um item por vez");
    const r2 = sim.tick(D(0, 8, 45));
    assert.match(r2.stdout, /📌 CLUSTER VIRADA na fila \(já registrado\): item 1\/8/);
    assert.equal(
      sim.state.db.subtopics.filter((s: any) => s.title === CLUSTER_VIRADA[0]!.titulo).length,
      1,
      "sem duplicar o registro",
    );
  } finally {
    sim.close();
  }
});

test("virada: itens 1 e 2 tentados pelo subtema exato nas duas janelas, teto intacto", () => {
  const sim = new Sim(mundoVirada(false));
  try {
    // Dia 70 = 25/12/2026, contexto real da pauta. O Gemini falso não
    // sustenta os números dos títulos do cluster, então os itens caem em
    // revisão — e a janela é preenchida pelo próximo candidato, sem
    // publicar incompleto (conserto de 2026-12-26; antes este teste
    // passava gerando outro subtema do nicho, não o item aprovado).
    sim.tick(D(70, 8, 30));
    const antes = sim.state.db.posts.length;
    const publicados = () =>
      sim.state.db.posts.slice(antes).filter((p: any) => p.status === "published").length;
    const r1 = sim.tick(D(70, 9, 50)); // item 1 — Primeiros passos
    assert.match(r1.stdout, /📌 CLUSTER VIRADA: janela reservada ao item 1\/8/);
    sim.tick(D(70, 11)); // reserva expirada: preenchimento entra
    assert.equal(publicados(), 1, "janela das 9h preenchida após a reserva");
    sim.tick(D(70, 12)); // janela usada
    assert.equal(publicados(), 1);
    const r = sim.tick(D(70, 15, 50)); // item 2 — Primeiros passos de novo
    assert.match(r.stdout, /📌 CLUSTER VIRADA: janela reservada ao item 2\/8/);
    sim.tick(D(70, 17)); // reserva expirada
    assert.equal(publicados(), 2, "janela das 15h preenchida, teto de 2/dia");
    sim.tick(D(70, 17, 30)); // teto do dia: nada além de 2
    assert.equal(publicados(), 2);
    // 100% automático: item defeituoso é descartado sem gravar post e o
    // subtema segue "new" para regeração/destrave — tentado pelo exato.
    for (const item of CLUSTER_VIRADA.slice(0, 2))
      assert.ok(
        sim.state.db.subtopics.some((s: any) => s.title === item.titulo),
        `item ${item.ordem} tentado pelo subtema exato`,
      );
  } finally {
    sim.close();
  }
});

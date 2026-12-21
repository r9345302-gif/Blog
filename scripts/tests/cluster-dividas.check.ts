/**
 * Cluster de dívidas (pauta aprovada pelo Augusto em 2026-12-19): registro
 * um item por vez, sequência exata entre nichos nas janelas da cadência
 * (2/dia, 9h e 15h), inclusive "Sair das dívidas" duas vezes no mesmo dia
 * (itens 3 e 4) sem furar o teto diário.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLUSTER_DIVIDAS } from "../cluster-dividas.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

test("pauta do cluster: 8 itens na ordem aprovada, com links e riscos no ângulo", () => {
  assert.equal(CLUSTER_DIVIDAS.length, 8);
  assert.deepEqual(
    CLUSTER_DIVIDAS.map((i) => i.nichoSlug),
    [
      "sair-das-dividas",
      "primeiros-passos",
      "sair-das-dividas",
      "sair-das-dividas",
      "primeiros-passos",
      "sair-das-dividas",
      "financas-para-familias",
      "financas-para-casais",
    ],
  );
  for (const item of CLUSTER_DIVIDAS) {
    assert.ok(item.titulo.endsWith("?"), item.titulo);
    assert.ok(item.angulo.includes(`"${item.titulo}"`), "título aprovado no ângulo");
    assert.match(item.angulo, /Links internos obrigatórios/);
    assert.match(item.angulo, /Risco editorial:/);
    assert.match(item.angulo, /\/post\/[a-z0-9-]+\//, "link interno com barra final");
  }
  assert.match(CLUSTER_DIVIDAS[0]!.angulo, /BCB SGS 25477\/25478/);
  assert.match(CLUSTER_DIVIDAS[1]!.angulo, /sem número nacional inventado/);
  assert.match(CLUSTER_DIVIDAS[3]!.angulo, /Serasa\/CDC/);
  assert.match(CLUSTER_DIVIDAS[4]!.angulo, /MP 1\.394\/2026/);
  assert.match(CLUSTER_DIVIDAS[4]!.angulo, /Klavi/);
});

const mundoCluster = () => {
  const db = freshDb({ timezone: "UTC" });
  const base = { next_run_at: iso(D(5, 9)), created_at: iso(D(-5, 9)), min_words: 100 };
  db.niches.push(
    niche("Sair das dívidas", { ...base, slug: "sair-das-dividas" }),
    niche("Primeiros passos com dinheiro", { ...base, slug: "primeiros-passos" }),
    niche("Finanças para famílias", { ...base, slug: "financas-para-familias" }),
    niche("Finanças para casais", { ...base, slug: "financas-para-casais" }),
    // Nicho vencido fora do cluster: não pode furar a sequência.
    niche("Tecnologia", { next_run_at: iso(D(-1, 9)), created_at: iso(D(-4, 9)), min_words: 100 }),
  );
  return db;
};

test("fora da janela registra só o item 1, sem publicar; repetir não duplica", () => {
  const sim = new Sim(mundoCluster());
  try {
    const r1 = sim.tick(D(0, 8, 30)); // antes das 9h UTC
    assert.equal(sim.state.db.posts.length, 0);
    assert.match(r1.stdout, /📌 CLUSTER DÍVIDAS na fila: item 1\/8/);
    assert.match(r1.stdout, /Cadência: fora da janela/);
    const subs = sim.state.db.subtopics.filter((s: any) =>
      CLUSTER_DIVIDAS.some((i) => i.titulo === s.title),
    );
    assert.equal(subs.length, 1, "um item por vez");
    assert.equal(subs[0].status, "new");
    const r2 = sim.tick(D(0, 8, 45));
    assert.match(r2.stdout, /📌 CLUSTER DÍVIDAS na fila \(já registrado\): item 1\/8/);
    assert.equal(
      sim.state.db.subtopics.filter((s: any) => s.title === CLUSTER_DIVIDAS[0]!.titulo).length,
      1,
      "sem duplicar o registro",
    );
  } finally {
    sim.close();
  }
});

test("sequência exata nas janelas: 1 e 2 no dia 1, 3 e 4 (mesmo nicho) no dia 2", () => {
  const sim = new Sim(mundoCluster());
  try {
    sim.tick(D(0, 8, 30)); // registro antes da janela
    sim.tick(D(0, 9, 50)); // item 1 — Sair das dívidas
    assert.equal(sim.state.db.posts.length, 1);
    sim.tick(D(0, 12)); // janela usada: nada
    assert.equal(sim.state.db.posts.length, 1);
    sim.tick(D(0, 15, 50)); // item 2 — Primeiros passos
    assert.equal(sim.state.db.posts.length, 2);
    sim.tick(D(0, 16)); // teto do dia
    assert.equal(sim.state.db.posts.length, 2);
    sim.tick(D(1, 9, 50)); // item 3 — Sair das dívidas
    assert.equal(sim.state.db.posts.length, 3);
    const r = sim.tick(D(1, 15, 50)); // item 4 — Sair das dívidas de novo no mesmo dia
    assert.equal(sim.state.db.posts.length, 4, "item 4 sai na janela das 15h");
    assert.match(r.stdout, /📌 CLUSTER DÍVIDAS: janela reservada ao item 4\/8/);
    assert.deepEqual(
      sim.state.db.posts.map((p: any) => p.niche_id),
      [
        "n-Sair das dívidas",
        "n-Primeiros passos com dinheiro",
        "n-Sair das dívidas",
        "n-Sair das dívidas",
      ],
    );
    const usados = sim.state.db.subtopics
      .filter((s: any) => s.status === "used")
      .map((s: any) => s.title);
    assert.deepEqual(usados.sort(), CLUSTER_DIVIDAS.slice(0, 4).map((i) => i.titulo).sort());
  } finally {
    sim.close();
  }
});

test("sem os nichos do cluster, loga explícito e o robô segue normal", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(0, 8)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 9, 50));
    assert.match(r.stdout, /📌 CLUSTER DÍVIDAS: nicho\(s\) não encontrado\(s\)/);
    assert.equal(sim.state.db.posts.length, 1, "fluxo normal não é bloqueado");
  } finally {
    sim.close();
  }
});

test("pendente incorrigível após N tentativas: sequência destrava sem publicar incompleto", () => {
  const db = mundoCluster();
  // Itens 1 e 2 publicados; item 3 preso em revisão com 6 reprocessamentos.
  for (const [i, ordem] of [0, 1].entries())
    db.posts.push({
      id: `pCluster${ordem}`,
      niche_id: "n-Sair das dívidas",
      subtopic_id: null,
      title: CLUSTER_DIVIDAS[ordem]!.titulo,
      slug: `cluster-${ordem + 1}`,
      excerpt: "Resumo.",
      meta_description: "Descrição.",
      status: "published",
      word_count: 300,
      content: "palavra ".repeat(300).trim(),
      hero_facts: [],
      published_at: iso(D(-1, i === 0 ? 9 : 15)),
      created_at: iso(D(-1, 9)),
    });
  db.posts.push({
    id: "pCluster3",
    niche_id: "n-Sair das dívidas",
    subtopic_id: null,
    title: CLUSTER_DIVIDAS[2]!.titulo,
    slug: "sobrou-dinheiro-pagar-divida-ou-guardar",
    excerpt: "Resumo.",
    meta_description: "Descrição.",
    status: "pending",
    word_count: 300,
    content: "palavra ".repeat(300).trim(),
    hero_facts: [],
    published_at: null,
    created_at: iso(D(0, 9)),
  });
  for (let i = 1; i <= 6; i++)
    db.pipeline_runs.push({
      id: `r${i}`,
      niche_id: "n-Sair das dívidas",
      step: "reprocess",
      status: "error",
      message: `post pCluster3: tentativa ${i} — continua em revisão`,
      source: "robot",
      created_at: iso(D(0, 9, i * 5)),
    });
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 9, 40));
    assert.match(r.stdout, /sequência destravada para o próximo item/);
    const item3 = sim.state.db.posts.find((p: any) => p.id === "pCluster3");
    assert.equal(item3.status, "pending", "não publica incompleto");
    const item4 = sim.state.db.posts.find(
      (p: any) => p.title?.includes("Serasa") || p.slug?.includes("serasa"),
    );
    assert.ok(item4, "item 4 gerado na janela após o destrave");
    assert.equal(item4.status, "published");
  } finally {
    sim.close();
  }
});

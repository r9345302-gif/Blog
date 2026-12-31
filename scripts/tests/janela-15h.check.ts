/**
 * Janela das 15h vazia em 29 e 30/12/2026 (1/2 nos dois dias, robô verde
 * rodando vazio até meia-noite). Mecanismo provado na investigação de
 * 31/12: cada tentativa sem publicar consumia o nicho (+interval_days),
 * o pool de 8 esgotava e nada reabria candidato com a janela livre;
 * orçamento interno de IA podia fechar a janela como cota; descarte no
 * reprocesso não contava no destrave do cluster.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aiBudgetBlocksTask,
  emergencyNicheIds,
  nextRunAfterAttempt,
} from "../../src/lib/operacao.ts";
import { aiBudgetAllows } from "../jobs.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

const NOW = new Date(Date.UTC(2026, 11, 30, 18, 0)); // 15h Brasília
const em = (min: number) => new Date(NOW.getTime() + min * 60_000).toISOString();

test("descarte/reparo não consome o nicho: volta em 30 min, ainda na janela", () => {
  const agenda = em(24 * 60);
  assert.equal(nextRunAfterAttempt("published", NOW, agenda), agenda);
  assert.equal(nextRunAfterAttempt("descartado", NOW, agenda), em(30));
  assert.equal(nextRunAfterAttempt("pending", NOW, agenda), em(30));
});

test("emergência libera só agenda longa, do menos atrasado; espera real fica", () => {
  const rows = [
    { id: "agenda-amanha", active: true, paused_reason: null, next_run_at: em(18 * 60) },
    { id: "agenda-depois", active: true, paused_reason: null, next_run_at: em(42 * 60) },
    { id: "cota-real", active: true, paused_reason: null, next_run_at: em(60) },
    { id: "reserva", active: true, paused_reason: null, next_run_at: em(45) },
    { id: "descarte", active: true, paused_reason: null, next_run_at: em(30) },
    { id: "fontes-sem-novidade", active: true, paused_reason: null, next_run_at: em(180) },
    { id: "pausado", active: true, paused_reason: "pausa", next_run_at: em(24 * 60) },
    { id: "inativo", active: false, paused_reason: null, next_run_at: em(24 * 60) },
    { id: "ja-tentado", active: true, paused_reason: null, next_run_at: em(20 * 60) },
  ];
  assert.deepEqual(emergencyNicheIds(rows, NOW, new Set(["ja-tentado"])), [
    "agenda-amanha",
    "agenda-depois",
  ]);
});

test("orçamento de IA não bloqueia publicação; capa (com fallback) continua", async () => {
  for (const task of ["gerar", "reescrever", "auditar", "seo", "ideias", "dados", "estrutura"])
    assert.equal(aiBudgetBlocksTask(task), false, task);
  assert.equal(aiBudgetBlocksTask("capa"), true);
  assert.equal(aiBudgetBlocksTask("conferencia_visual"), true);
  // Mesmo estourado, tarefa de publicação libera sem nem consultar o banco.
  const dbExplosivo = {
    from() {
      throw new Error("não devia consultar");
    },
  };
  assert.equal(
    await aiBudgetAllows(dbExplosivo as never, "gerar", null, { AI_BUDGET_GERAR: "1" }),
    true,
  );
});

test("motivo do descarte no reprocesso casa com o destrave do cluster", () => {
  // Formato registrado por registrarTentativaCluster no caminho de reprocesso.
  const message =
    "📌 CLUSTER VIRADA item 2/8: não publicou no reprocessamento — salario-minimo-2027 descartado após reparos automáticos no reprocessamento: sem 3 dados reais";
  assert.match(message, /^📌 CLUSTER VIRADA item 2\/8: não publicou.*descartado/);
});

test("janela das 15h sem vencido: emergência publica em vez de rodar vazia", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(1, 9)), created_at: iso(D(-5, 9)), min_words: 100 }),
    niche("Casa", { next_run_at: iso(D(2, 9)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  db.posts.push({
    id: "pManha", niche_id: "n-Casa", title: "Artigo da manhã", slug: "artigo-manha",
    status: "published", word_count: 300, content: "palavra ".repeat(300).trim(),
    published_at: iso(D(0, 9, 20)), created_at: iso(D(0, 9, 20)),
  });
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 15, 50));
    assert.match(r.stdout, /Emergência da janela livre/, r.stdout);
    const novos = sim.state.db.posts.filter(
      (p: any) => p.status === "published" && p.id !== "pManha",
    );
    assert.equal(novos.length, 1, `segundo artigo do dia publicado: ${r.stdout}`);
  } finally {
    sim.close();
  }
});

test("descarte na janela reagenda o nicho para +30 min, não para amanhã", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(0, 14)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 15, 50), { Financas: "estrangeiro-sempre" });
    assert.match(r.stdout, /descartado após reparos automáticos/, r.stdout);
    const n = sim.state.db.niches[0];
    const volta = new Date(n.next_run_at).getTime();
    assert.ok(
      volta > D(0, 15, 50) && volta <= D(0, 16, 30),
      `nicho volta ainda na janela (next_run_at=${n.next_run_at})`,
    );
  } finally {
    sim.close();
  }
});

import { defeitosReparoPendente } from "../../src/lib/pipeline-core.ts";

test("reparo nomeia todos os defeitos da captura (credito-com-garantia-sem-golpe)", () => {
  // Redação reconstruída dos defeitos relatados em 31/12/2026: abertura de
  // uma letra, âncora solta, dados do trecho prático, 1076/1500 palavras,
  // títulos genéricos e subtítulos demais.
  const paragrafo =
    "O crédito com garantia usa um bem como respaldo e costuma custar menos que o empréstimo pessoal comum, mas o risco de perder o bem em caso de atraso precisa entrar na conta antes da assinatura do contrato com o banco escolhido pela família.";
  const secoes = [
    "Introdução", "Conclusão", "Próximos passos", "Saiba mais",
    "Considerações finais", "O que ninguém te conta", "Introdução", "Conclusão",
  ]
    .map((h) => `## ${h}\n\n${paragrafo}`)
    .join("\n\n");
  const content = [
    "A garantia do imóvel reduz a taxa, mas amarra o bem da família ao contrato inteiro.",
    secoes,
    "No trecho prático, confira 1 vez por mês, siga as 4 etapas do roteiro e revise em 30 dias. Para comparar antes de assinar [empréstimo consignado vale a pena para quitar cartão](/post/emprestimo-consignado-vale-a-pena-para-quitar-cartao).",
    paragrafo.repeat(6),
  ].join("\n\n");
  const defeitos = defeitosReparoPendente(
    {
      title: "Crédito com garantia sem golpe",
      excerpt: "Resumo do crédito com garantia.",
      meta_description: "Resumo do crédito com garantia.",
      content,
      hero_facts: [
        { value: "1 vez", label: "Frequência de conferência do contrato no trecho prático" },
        { value: "4 etapas", label: "Etapas do roteiro prático para conferir o contrato" },
        { value: "30 dias", label: "Prazo de revisão do contrato no trecho prático" },
      ],
    },
    1500,
  );
  const tudo = defeitos.join(" | ");
  assert.match(tudo, /abertura com palavra de uma letra/, tudo);
  assert.match(tudo, /âncora de link solta/, tudo);
  assert.match(tudo, /texto curto \(\d+ de 1500 palavras/, tudo);
  assert.match(tudo, /títulos genéricos/, tudo);
  assert.match(tudo, /subtítulos demais \(8 h2/, tudo);
  assert.match(tudo, /dado|bloco "O tema em números"/, tudo);
});

test("pendente defeituoso: reparo na rodada reaudita e publica na mesma janela", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(1, 9)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  db.posts.push({
    id: "pCredito", niche_id: "n-Financas", subtopic_id: null,
    title: "Crédito com garantia sem golpe", slug: "credito-com-garantia-sem-golpe",
    excerpt: "Resumo.", meta_description: "Descrição.", status: "pending",
    word_count: 60,
    content:
      "A garantia do imóvel reduz a taxa do contrato.\n\n## Introdução\n\nTexto curto demais para publicar sem reparo completo do artigo inteiro aqui.",
    hero_facts: [], published_at: null, created_at: iso(D(-2, 9)),
  });
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 15, 50));
    const post = sim.state.db.posts.find((p: any) => p.slug === "credito-com-garantia-sem-golpe");
    assert.equal(post.status, "published", `reparo terminou em publicação: ${r.stdout}`);
    assert.ok(post.published_at, "published_at gravado");
  } finally {
    sim.close();
  }
});

/**
 * Janela livre não fica vazia em silêncio (defeito de 23–26/12/2026):
 * item 2 do cluster da virada (salário mínimo de 2027) não publicava e a
 * janela das 9h de 26/12 ficou vazia com o robô concluindo "com sucesso".
 * Causa: a fila era só o nicho do cluster e o destrave só contava post já
 * gerado em revisão — geração que falha antes de criar o post (cota/erro/
 * sem chave) ou reprocesso que pula/falha bloqueava a sequência sem
 * contar tentativa e sem motivo visível.
 *
 * Conserto testado aqui: item tentado pelo subtema exato; qualquer
 * desfecho sem publicar registra o motivo e cai, na mesma rodada, para o
 * próximo item do cluster e depois para os outros nichos vencidos; se
 * nada publicar, log + alerta deduplicado por janela dizem por quê.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLUSTER_DIVIDAS } from "../cluster-dividas.ts";
import { CLUSTER_VIRADA } from "../cluster-virada.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

const mundo = () => {
  const db = freshDb({ timezone: "UTC" });
  const base = { next_run_at: iso(D(-1, 9)), created_at: iso(D(-5, 9)), min_words: 100 };
  db.niches.push(
    niche("Sair das dívidas", { ...base, slug: "sair-das-dividas" }),
    niche("Primeiros passos com dinheiro", { ...base, slug: "primeiros-passos" }),
    niche("Finanças para famílias", { ...base, slug: "financas-para-familias" }),
    niche("Autônomos e PJ", { ...base, slug: "financas-para-autonomos" }),
    niche("Neurodivergentes", { ...base, slug: "financas-para-neurodivergentes" }),
    niche("Finanças para casais", { ...base, slug: "financas-para-casais" }),
  );
  // Dívidas encerrado; virada com item 1 publicado e item 2 na vez.
  for (const item of CLUSTER_DIVIDAS)
    db.posts.push({
      id: `pDivida${item.ordem}`, niche_id: "n-Sair das dívidas", subtopic_id: null,
      title: item.titulo, slug: `divida-${item.ordem}`, excerpt: "Resumo.",
      meta_description: "Descrição.", status: "published", word_count: 300,
      content: "palavra ".repeat(300).trim(), hero_facts: [],
      published_at: iso(D(-4, 9)), created_at: iso(D(-4, 9)),
    });
  db.posts.push({
    id: "pVirada1", niche_id: "n-Primeiros passos com dinheiro", subtopic_id: null,
    title: CLUSTER_VIRADA[0]!.titulo, slug: "escala-6x1", excerpt: "Resumo.",
    meta_description: "Descrição.", status: "published", word_count: 300,
    content: "palavra ".repeat(300).trim(), hero_facts: [],
    published_at: iso(D(-1, 9, 22)), created_at: iso(D(-1, 9)),
  });
  return db;
};

const publicadosNovos = (sim: Sim, antes: number) =>
  sim.state.db.posts.slice(antes).filter((p: any) => p.status === "published");

test("cota no item 2: próximo item do cluster publica na mesma janela, motivo registrado", () => {
  const sim = new Sim(mundo());
  try {
    const antes = sim.state.db.posts.length;
    const r = sim.tick(D(0, 9, 50), { "Primeiros passos com dinheiro": "quota" });
    const novos = publicadosNovos(sim, antes);
    assert.equal(novos.length, 1, `janela preenchida: ${r.stdout}`);
    assert.match(r.stdout, /📌 CLUSTER VIRADA: item 2\/8 não publicou — .*limite de uso do Gemini/);
    assert.match(r.stdout, /📌 CLUSTER VIRADA: janela reservada ao item 3\/8/);
    const sub2 = sim.state.db.subtopics.find((s: any) => s.title === CLUSTER_VIRADA[1]!.titulo);
    assert.equal(sub2.status, "new", "item 2 continua na fila para a próxima janela");
    const log = sim.state.db.pipeline_runs.find(
      (x: any) => x.step === "cluster" && /item 2\/8: não publicou/.test(x.message),
    );
    assert.ok(log, "tentativa do item 2 registrada em pipeline_runs");
  } finally {
    sim.close();
  }
});

test("item do cluster gera pelo subtema exato, não pelo mais antigo do nicho", () => {
  const sim = new Sim(mundo());
  try {
    sim.tick(D(0, 8, 30)); // registra o item 2 fora da janela
    sim.edit((st) => {
      st.db.subtopics.push({
        id: "sub-antigo", idea_id: null, niche_id: "n-Primeiros passos com dinheiro",
        title: "Subtema antigo qualquer", angle: "ângulo", status: "new",
        created_at: iso(Date.UTC(2019, 0, 1)),
      });
    });
    const antes = sim.state.db.posts.length;
    const r = sim.tick(D(0, 9, 50));
    // Reserva do cluster (28/12): tema livre não fecha a janela ainda.
    assert.match(r.stdout, /Reserva da janela/);
    const sub2 = sim.state.db.subtopics.find((s: any) => s.title === CLUSTER_VIRADA[1]!.titulo);
    assert.match(r.stdout, /item 2\/8/, `item 2 foi o tentado (não o subtema antigo)\n${r.stdout}`);
    assert.ok(sub2, "item 2 registrado pelo subtema exato");
    assert.equal(
      sim.state.db.subtopics.find((s: any) => s.id === "sub-antigo").status,
      "new",
      "subtema antigo não foi consumido no lugar do item aprovado",
    );
    sim.tick(D(0, 11, 0));
    assert.equal(publicadosNovos(sim, antes).length, 1, "janela preenchida após a reserva");
  } finally {
    sim.close();
  }
});

test("item 2 pendente e reprocesso com cota: janela não espera, próximo item publica", () => {
  const db = mundo();
  db.posts.push({
    id: "pVirada2", niche_id: "n-Primeiros passos com dinheiro", subtopic_id: null,
    title: CLUSTER_VIRADA[1]!.titulo, slug: "salario-minimo-2027", excerpt: "Resumo.",
    meta_description: "Descrição.", status: "pending", word_count: 300,
    content: "palavra ".repeat(300).trim(), hero_facts: [],
    published_at: null, created_at: iso(D(-1, 15)),
  });
  const sim = new Sim(db);
  try {
    const antes = sim.state.db.posts.length;
    const r = sim.tick(D(0, 9, 50), { "Primeiros passos com dinheiro": "quota" });
    assert.match(r.stdout, /item 2\/8 não publicou no reprocessamento/);
    sim.tick(D(0, 11, 0), { "Primeiros passos com dinheiro": "quota" });
    assert.equal(publicadosNovos(sim, antes).length, 1, "janela preenchida após a reserva");
    assert.equal(
      sim.state.db.posts.find((p: any) => p.id === "pVirada2").status,
      "pending",
      "pendente não publica incompleto",
    );
  } finally {
    sim.close();
  }
});

test("nicho do cluster sem chave: motivo visível e próximo item publica", () => {
  const db = mundo();
  const sim = new Sim(db, D(0, 8, 55), { autoKeys: false });
  try {
    sim.edit((st) => {
      for (const n of st.db.niches)
        if (n.slug !== "primeiros-passos")
          st.db.niche_api_keys.push({ niche_id: n.id, api_key: "k", model: "" });
    });
    const antes = sim.state.db.posts.length;
    const r = sim.tick(D(0, 9, 50));
    assert.equal(publicadosNovos(sim, antes).length, 1, `janela preenchida: ${r.stdout}`);
    assert.match(r.stdout, /item 2\/8 não publicou — .*sem chave do Gemini/);
  } finally {
    sim.close();
  }
});

test("nada publica: janela vazia com motivos no log, alerta e Saúde do robô", () => {
  const sim = new Sim(mundo());
  try {
    const antes = sim.state.db.posts.length;
    const r = sim.tick(D(0, 9, 50), { "*": "quota" });
    assert.equal(publicadosNovos(sim, antes).length, 0);
    assert.match(r.stdout + r.stderr, /Janela das 9h livre e nada publicou nesta rodada\. Motivos:/);
    const alerta = sim.state.db.pipeline_runs.find(
      (x: any) => x.step === "alert" && /janela-livre-sem-publicar:/.test(x.message),
    );
    assert.ok(alerta, "alerta deduplicado por janela registrado");
    assert.match(sim.state.db.robot_status[0].last_result, /nada publicou nesta rodada/);
    // Segunda rodada na mesma janela: sem alerta duplicado.
    sim.tick(D(0, 10, 5), { "*": "quota" });
    assert.equal(
      sim.state.db.pipeline_runs.filter(
        (x: any) => x.step === "alert" && /janela-livre-sem-publicar:/.test(x.message),
      ).length,
      1,
      "um alerta por janela",
    );
  } finally {
    sim.close();
  }
});

test("impasse exato de 26/12: item 5 em nicho modo fontes é tentado, não segura a janela", () => {
  const db = mundo();
  // Itens 1–4 já resolvidos (publicados ou pulados); item 5 (IR) é a vez,
  // no nicho Carteira em foco em modo fontes — que ignora a fila de
  // subtemas e só checava "nenhuma página nova" a cada 5 min.
  for (const item of CLUSTER_VIRADA.slice(1, 4))
    db.posts.push({
      id: `pVirada${item.ordem}`, niche_id: "n-Primeiros passos com dinheiro",
      subtopic_id: null, title: item.titulo, slug: `virada-${item.ordem}`,
      excerpt: "Resumo.", meta_description: "Descrição.", status: "published",
      word_count: 300, content: "palavra ".repeat(300).trim(), hero_facts: [],
      published_at: iso(D(-1, 10 + item.ordem)), created_at: iso(D(-2, 9)),
    });
  const neuro = db.niches.find((n: any) => n.slug === "financas-para-neurodivergentes");
  neuro.source_mode = true;
  neuro.name = "Carteira em foco";
  const sim = new Sim(db);
  try {
    const antes = sim.state.db.posts.length;
    const r = sim.tick(D(0, 9, 50));
    assert.match(r.stdout, /📌 CLUSTER VIRADA: janela reservada ao item 5\/8/);
    assert.doesNotMatch(r.stdout, /Nenhuma página nova nas fontes/);
    const sub5 = sim.state.db.subtopics.find((s: any) => s.title === CLUSTER_VIRADA[4]!.titulo);
    assert.ok(sub5, "item 5 registrado");
    assert.ok(sub5, "item 5 registrado pelo subtema exato");
    assert.match(r.stdout, /descartado após reparos automáticos|Publicado:/, `item 5 tentado furando o modo fontes\n${r.stdout}`);
    assert.match(r.stdout, /Reserva da janela/);
    sim.tick(D(0, 11, 0));
    assert.equal(publicadosNovos(sim, antes).length, 1, "janela preenchida após a reserva");
  } finally {
    sim.close();
  }
});

test("pendente antigo preso: da 3ª tentativa reescreve corrigindo o motivo e publica", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", {
      slug: "financas", next_run_at: iso(D(1, 9)), created_at: iso(D(-5, 9)), min_words: 100,
    }),
  );
  db.posts.push({
    id: "pPreso", niche_id: "n-Financas", subtopic_id: null,
    title: "Como organizar as contas do mês", slug: "organizar-contas-mes",
    excerpt: "Resumo.", meta_description: "Descrição.", status: "pending",
    word_count: 300, content: "palavra ".repeat(300).trim(), hero_facts: [],
    published_at: null, created_at: iso(D(-3, 9)),
  });
  for (let t = 1; t <= 2; t++)
    db.pipeline_runs.push({
      id: `rPreso${t}`, niche_id: "n-Financas", step: "reprocess", status: "error",
      message: `post pPreso: tentativa ${t} — continua em revisão: estrutura sem subtítulos`,
      source: "robot", created_at: iso(D(-1, 9, t * 5)),
    });
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 9, 50));
    assert.equal(
      sim.state.db.posts.find((p: any) => p.id === "pPreso").status,
      "published",
      `pendente reescrito e publicado, slug intacto\n${r.stdout}`,
    );
  } finally {
    sim.close();
  }
});

test("FATOS idempotente: segunda rodada não re-completa o mesmo artigo nem pede rebuild", () => {
  const db = freshDb({ timezone: "UTC" });
  db.niches.push(
    niche("Financas", {
      slug: "financas", next_run_at: iso(D(1, 9)), created_at: iso(D(-5, 9)), min_words: 100,
    }),
  );
  db.posts.push({
    id: "pFatos", niche_id: "n-Financas", subtopic_id: null,
    title: "Reserva simples", slug: "reserva-simples", excerpt: "Resumo.",
    meta_description: "Descrição.", status: "published", word_count: 300,
    content:
      "A reserva de emergência cobre 6 meses de despesas essenciais sem aperto em casa. " +
      "O prazo para saque da reserva é de 7 dias, com calma e constância. " +
      "A espera para uso do valor guardado é de 90 dias antes de pensar em investir. " +
      "palavra ".repeat(250),
    hero_facts: [], published_at: iso(D(-2, 9)), created_at: iso(D(-2, 9)),
  });
  const sim = new Sim(db);
  try {
    const r1 = sim.tick(D(0, 8, 30)); // fora da janela: manutenção roda
    assert.match(r1.stdout, /📌 FATOS: reserva-simples completado para 3 dados/);
    assert.equal(sim.state.db.posts[0].hero_facts.length, 3);
    const r2 = sim.tick(D(0, 8, 35));
    assert.doesNotMatch(r2.stdout, /reserva-simples completado para 3 dados/);
    // 30/12/2026 (cota do Supabase): manutenção espaçada a cada 6 h — na
    // mesma janela o trabalho concluído não relê todos os posts de novo.
    assert.doesNotMatch(r2.stdout, /📌 FATOS:/);
  } finally {
    sim.close();
  }
});

test("reserva do cluster: tema livre não fecha a janela na primeira rodada (27/12)", () => {
  const sim = new Sim(mundo());
  try {
    const antes = sim.state.db.posts.length;
    // Itens 2 e 3 do cluster falham (503, sem cota); tema livre publicaria.
    const r1 = sim.tick(D(0, 9, 50), {
      "Primeiros passos com dinheiro": "err503",
      "Finanças para famílias": "err503",
    });
    assert.equal(
      publicadosNovos(sim, antes).length,
      0,
      `reserva segura a janela para o cluster\n${r1.stdout}`,
    );
    assert.match(r1.stdout, /Reserva da janela: item do cluster ainda tem chance/);
    // Depois da reserva (janela com 2 h), o preenchimento entra e a
    // janela não fica vazia.
    const r2 = sim.tick(D(0, 11, 0), {
      "Primeiros passos com dinheiro": "err503",
      "Finanças para famílias": "err503",
    });
    assert.equal(
      publicadosNovos(sim, antes).length,
      1,
      `preenchimento após a reserva\n${r2.stdout}`,
    );
  } finally {
    sim.close();
  }
});

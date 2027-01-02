/**
 * Cadência de publicação: 2 artigos por dia, um às 9h e um às 15h no fuso
 * do site. Testes da regra pura e do robô de verdade (banco/Gemini falsos).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cadenceTargetMinute, evaluateCadence, heartbeatSleepSeconds } from "../../src/lib/cadencia.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

const SP = "America/Sao_Paulo"; // UTC-3: 9h local = 12h UTC, 15h local = 18h UTC
const at = (hUtc: number, m = 0) => new Date(Date.UTC(2026, 11, 17, hUtc, m));

test("fora da janela não publica; às 9h abre a primeira janela", () => {
  const antes = evaluateCadence(at(11, 55), [], SP); // 8h55 local
  assert.equal(antes.canPublish, false);
  assert.equal(antes.block, "fora-da-janela");
  assert.equal(antes.nextWindowHour, 9);
  const abertura = evaluateCadence(at(12, 50), [], SP); // 9h50 local, depois do alvo variável
  assert.equal(abertura.canPublish, true);
  assert.equal(abertura.currentWindow, 9);
});

test("janela usada não publica o segundo; às 15h abre a segunda", () => {
  const publicado9h = [at(12, 5).toISOString()];
  const manha = evaluateCadence(at(14), publicado9h, SP); // 11h local
  assert.equal(manha.canPublish, false);
  assert.equal(manha.block, "janela-usada");
  assert.equal(manha.nextWindowHour, 15);
  const tarde = evaluateCadence(at(18, 50), publicado9h, SP); // 15h50 local
  assert.equal(tarde.canPublish, true);
  assert.equal(tarde.currentWindow, 15);
});

test("teto de 2 por dia: com 8 publicados hoje, nada mais sai e não há compensação", () => {
  const oito = Array.from({ length: 8 }, (_, i) => at(12, i).toISOString());
  const estado = evaluateCadence(at(18, 30), oito, SP); // 15h30 local
  assert.equal(estado.publishedToday, 8);
  assert.equal(estado.canPublish, false);
  assert.equal(estado.block, "teto-do-dia");
  assert.equal(estado.nextWindowHour, 9);
  assert.match(estado.nextWindowAt, /^2026-12-18T12:/); // amanhã janela das 9h, minuto variável
});

test("publicação manual conta no dia e ocupa a janela em que caiu", () => {
  // Robert publicou na mão às 10h local (13h UTC): a janela das 9h está usada.
  const estado = evaluateCadence(at(14), [at(13).toISOString()], SP);
  assert.equal(estado.publishedToday, 1);
  assert.equal(estado.block, "janela-usada");
  // Duas manuais de manhã: teto atingido, nem a janela das 15h publica.
  const teto = evaluateCadence(at(18, 5), [at(13).toISOString(), at(14).toISOString()], SP);
  assert.equal(teto.block, "teto-do-dia");
});

test("fuso configurado manda; vazio ou inválido cai para America/Sao_Paulo", () => {
  assert.equal(evaluateCadence(at(12, 50), [], "").timezone, SP);
  assert.equal(evaluateCadence(at(12, 50), [], "fuso/invalido").timezone, SP);
  const utc = evaluateCadence(at(9, 50), [], "UTC");
  assert.equal(utc.canPublish, true);
  assert.equal(utc.currentWindow, 9);
});

test("heartbeat: fora da janela dorme até a abertura, com teto de 10 min", () => {
  // 8h55 local: faltam 5 min para as 9h → acorda logo depois da abertura.
  const perto = evaluateCadence(at(11, 55), [], SP);
  const alvo = cadenceTargetMinute(2026, 12, 17, 9);
  assert.equal(heartbeatSleepSeconds(perto, at(11, 55), false), Math.min(600, (5 + alvo) * 60 + 2));
  // 3h local: faltam 6h → teto de 600s, a corrente acorda e confere de novo.
  const longe = evaluateCadence(at(6), [], SP);
  assert.equal(heartbeatSleepSeconds(longe, at(6), false), 600);
});

test("heartbeat: janela livre sem publicar tenta de novo em 5 min", () => {
  const livre = evaluateCadence(at(12, 50), [], SP); // 9h50 local
  assert.equal(heartbeatSleepSeconds(livre, at(12, 50), false), 300);
});

test("heartbeat: publicou, dorme até a próxima janela (teto de 10 min)", () => {
  const manha = evaluateCadence(at(12, 50), [], SP); // publicou na janela das 9h
  assert.equal(heartbeatSleepSeconds(manha, at(12, 50), true), 600);
  // Publicou às 14h56 local na janela das 9h: acorda logo depois das 15h.
  const quase = evaluateCadence(at(17, 56), [], SP);
  assert.equal(heartbeatSleepSeconds(quase, at(17, 56), true), 600); // teto; perto do alvo variável acorda exato
  const tarde = evaluateCadence(at(18, 50), [at(12, 5).toISOString()], SP);
  assert.equal(heartbeatSleepSeconds(tarde, at(18, 50), true), 600);
});

test("heartbeat: janela usada e teto do dia dormem até a próxima janela", () => {
  const usada = evaluateCadence(at(17, 58), [at(12, 5).toISOString()], SP); // 14h58 local
  assert.equal(heartbeatSleepSeconds(usada, at(17, 58), false), 600); // próxima é 15h19 (alvo variável), teto de 10 min
  const teto = evaluateCadence(at(18, 30), [at(12, 5).toISOString(), at(18, 5).toISOString()], SP);
  assert.equal(heartbeatSleepSeconds(teto, at(18, 30), false), 600);
});

const base = (settings: Record<string, unknown> = { timezone: "UTC" }) => {
  const db = freshDb(settings);
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(0, 8)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  return db;
};

test("robô fora da janela não gera nada, mesmo com nicho vencido", () => {
  const sim = new Sim(base());
  try {
    const r = sim.tick(D(0, 8, 30)); // antes das 9h UTC
    assert.equal(sim.state.db.posts.length, 0);
    assert.match(r.stdout, /Cadência: fora da janela/);
  } finally {
    sim.close();
  }
});

test("robô publica 1 na janela das 9h e só volta às 15h, sem bolo", () => {
  const db = base();
  db.niches.push(niche("Tecnologia", { next_run_at: iso(D(0, 8)), created_at: iso(D(-4, 9)) }));
  const sim = new Sim(db);
  try {
    sim.tick(D(0, 9, 50));
    assert.equal(sim.state.db.posts.length, 1, "um artigo na janela das 9h");
    sim.tick(D(0, 9, 55));
    sim.tick(D(0, 12));
    assert.equal(sim.state.db.posts.length, 1, "janela usada: nada mais até as 15h");
    sim.tick(D(0, 15, 50));
    assert.equal(sim.state.db.posts.length, 2, "segundo artigo na janela das 15h");
    sim.tick(D(0, 16));
    assert.equal(sim.state.db.posts.length, 2, "teto do dia: nada além de 2");
  } finally {
    sim.close();
  }
});

test("dia com 8 publicados (manutenção) não sai mais nenhum artigo", () => {
  const db = base();
  for (let i = 0; i < 8; i++) {
    db.posts.push({
      id: `p${i}`,
      niche_id: "n-Financas",
      title: `Antigo ${i}`,
      slug: `antigo-${i}`,
      status: "published",
      word_count: 1500,
      content: "texto\n\nmais texto",
      published_at: iso(D(0, 9, i)),
      created_at: iso(D(0, 9, i)),
    });
  }
  const sim = new Sim(db);
  try {
    const r = sim.tick(D(0, 15, 50));
    assert.equal(sim.state.db.posts.length, 8);
    assert.match(r.stdout, /teto do dia atingido \(8\/2 hoje\)/);
  } finally {
    sim.close();
  }
});

test("reprocessamento de pendente respeita a janela e conta como o artigo dela", () => {
  const db = base();
  db.posts.push({
    id: "pPend",
    niche_id: "n-Financas",
    title: "Pendente limpo",
    slug: "pendente-limpo",
    excerpt: "Resumo",
    meta_description: "Meta",
    status: "pending",
    word_count: 1500,
    content:
      "## Introdução\n\nTexto limpo. A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque e espera de 90 dias para uso do valor guardado, com calma e constância.\n\n" +
      "palavra ".repeat(300).trim() +
      "\n\n## Fechamento\n\nFim.",
    hero_facts: [],
    published_at: null,
    created_at: iso(D(-1, 9)),
  });
  const sim = new Sim(db);
  try {
    sim.tick(D(0, 8, 30)); // fora da janela: nem reprocessa
    assert.equal(sim.state.db.posts.find((p: any) => p.id === "pPend").status, "pending");
    sim.tick(D(0, 9, 50)); // janela livre: reprocessa e publica
    const posts = sim.state.db.posts;
    assert.equal(posts.find((p: any) => p.id === "pPend").status, "published");
    assert.equal(posts.length, 1, "reprocessado é o artigo da janela; nicho não gera outro");
  } finally {
    sim.close();
  }
});

test("horário variável: alvo entre 3 e 47, muda por dia/janela e segura antes dele", () => {
  const alvos = new Set<number>();
  for (let d = 21; d <= 28; d++) {
    for (const h of [9, 15]) {
      const m = cadenceTargetMinute(2026, 12, d, h);
      assert.ok(m >= 3 && m <= 47, `alvo ${m} fora de 3..47`);
      alvos.add(m);
    }
  }
  assert.ok(alvos.size >= 8, "alvos variam entre dias/janelas");
  // 21/12 janela 9h: alvo 42 — às 9h10 espera, às 9h42 libera.
  const cedo = evaluateCadence(new Date(Date.UTC(2026, 11, 21, 12, 10)), [], SP);
  assert.equal(cedo.canPublish, false);
  assert.equal(cedo.block, "aguardando-horario-variavel");
  assert.equal(cedo.targetMinute, 42);
  const naHora = evaluateCadence(new Date(Date.UTC(2026, 11, 21, 12, 42)), [], SP);
  assert.equal(naHora.canPublish, true);
  // Falhou depois do alvo: continua liberado dentro da janela (sem perder).
  const depois = evaluateCadence(new Date(Date.UTC(2026, 11, 21, 14, 30)), [], SP);
  assert.equal(depois.canPublish, true);
});

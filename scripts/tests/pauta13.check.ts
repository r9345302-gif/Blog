/**
 * Gancho temporário do artigo do 13º (18/12/2026): entra na fila do nicho
 * Primeiros passos antes da janela e só publica o texto preparado dentro
 * de uma janela livre da cadência (9h/15h America/Sao_Paulo).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateCadence } from "../../src/lib/cadencia.ts";
import { PAUTA_13, decisaoPauta13 } from "../pauta-13.ts";
import { Sim, freshDb, iso, niche } from "./support/sim.ts";

const SP = "America/Sao_Paulo";
// 18/12/2026: 8h55 local = 11h55 UTC; 9h02 local = 12h02 UTC; 15h02 = 18h02 UTC.
const utc = (h: number, m = 0, day = 18) => Date.UTC(2026, 11, day, h, m);

test("decisão: só publica em 18/12 com janela livre; depois expira", () => {
  const antes = evaluateCadence(new Date(utc(11, 55)), [], SP);
  assert.equal(decisaoPauta13(new Date(utc(11, 55)), antes), "aguardar");
  const janela9 = evaluateCadence(new Date(utc(12, 2)), [], SP);
  assert.equal(decisaoPauta13(new Date(utc(12, 2)), janela9), "publicar");
  const usada = evaluateCadence(new Date(utc(14)), [new Date(utc(12, 5)).toISOString()], SP);
  assert.equal(decisaoPauta13(new Date(utc(14)), usada), "aguardar");
  const janela15 = evaluateCadence(new Date(utc(18, 2)), [new Date(utc(12, 5)).toISOString()], SP);
  assert.equal(decisaoPauta13(new Date(utc(18, 2)), janela15), "publicar");
  const diaSeguinte = evaluateCadence(new Date(utc(12, 2, 19)), [], SP);
  assert.equal(decisaoPauta13(new Date(utc(12, 2, 19)), diaSeguinte), "expirada");
});

test("texto preparado preserva conta conferida e links internos", () => {
  assert.match(PAUTA_13.content, /R\$ 248,60/);
  assert.match(PAUTA_13.content, /R\$ 1\.251,40/);
  assert.match(PAUTA_13.content, /sexta-feira, 18 de dezembro/);
  assert.match(PAUTA_13.content, /\/post\/primeiro-salario-como-organizar\//);
  assert.match(PAUTA_13.content, /\/post\/dividas-caras-e-baratas-qual-credor-pagar-primeiro\//);
  assert.match(PAUTA_13.content, /\/post\/como-organizar-contas-automaticas\//);
});

function base() {
  const db = freshDb({ timezone: SP });
  db.niches.push(
    niche("Primeiros passos com dinheiro", {
      slug: "primeiros-passos",
      next_run_at: iso(utc(20, 0, 19)),
      created_at: iso(utc(9, 0, 1)),
      min_words: 100,
    }),
    niche("Outro nicho", {
      slug: "outro",
      next_run_at: iso(utc(10, 0, 17)),
      created_at: iso(utc(9, 0, 1)),
      min_words: 100,
    }),
  );
  return db;
}

test("antes da janela: registra na fila como próximo, sem publicar", () => {
  const sim = new Sim(base(), utc(11, 50));
  try {
    const r = sim.tick(utc(11, 55));
    const st = sim.state;
    assert.equal(st.db.posts.length, 0);
    const sub = st.db.subtopics.find((s: any) => s.title === PAUTA_13.title);
    assert.ok(sub, "subtema do 13º na fila");
    assert.equal(sub.status, "new");
    const primeiros = st.db.niches.find((n: any) => n.slug === "primeiros-passos");
    const outro = st.db.niches.find((n: any) => n.slug === "outro");
    assert.ok(primeiros.next_run_at < outro.next_run_at, "nicho mais atrasado da fila");
    assert.match(r.stdout, /PAUTA 13º na fila/);
  } finally {
    sim.close();
  }
});

test("janela das 9h: publica o texto preparado como artigo da janela", () => {
  const sim = new Sim(base(), utc(11, 50));
  try {
    sim.tick(utc(11, 55));
    const r = sim.tick(utc(12, 2));
    const st = sim.state;
    assert.equal(st.db.posts.length, 1);
    const post = st.db.posts[0];
    assert.equal(post.slug, PAUTA_13.slug);
    assert.equal(post.status, "published");
    assert.match(post.content, /R\$ 1\.251,40/);
    const sub = st.db.subtopics.find((s: any) => s.title === PAUTA_13.title);
    assert.equal(sub.status, "used");
    assert.match(r.stdout, /PAUTA 13º publicado na janela das 9h/);
  } finally {
    sim.close();
  }
});

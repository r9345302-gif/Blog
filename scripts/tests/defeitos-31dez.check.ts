/**
 * Regressão dos logs de 31/12/2026 (causa exata do 1/2 pelo 3º dia):
 * descartes por falso acento em palavra correta ("acima", "significa",
 * "calcula" tratadas como proparoxítonas), abertura de uma letra com
 * capitular, subtítulos-pergunta demais, tabela sem dados e texto curto
 * queimando reparos/janela. Conserto determinístico não gasta reescrita;
 * defeito real continua segurando.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  errosMecanicos,
  estruturaBloqueante,
  repararMecanicoDeterministico,
  sanearConteudo,
} from "../../src/lib/pipeline-core.ts";
import { palavrasSuspeitasSemAcento } from "../../src/lib/seo-rules.ts";

test("falso acento: acima/significa/calcula não são suspeitas", () => {
  const frase =
    "Quem ganha acima do mínimo precisa conferir: isso significa que o reajuste calcula só o piso, verifica a regra, simula o valor e confirma na próxima folha, a última do ano.";
  assert.deepEqual(palavrasSuspeitasSemAcento(frase), []);
  assert.deepEqual(
    errosMecanicos("Salário mínimo 2027", "Resumo", `Um salário novo entra em vigor. ${frase}`),
    [],
  );
  // Proparoxítona real sem acento continua segurando.
  assert.deepEqual(palavrasSuspeitasSemAcento("sem vortice e sem panico"), ["vortice"]);
  // Ambígua verbo/substantivo segue suspeita (não acentuar por engano).
  assert.deepEqual(palavrasSuspeitasSemAcento("a formula diaria"), ["formula"]);
});

test("abertura de uma letra: saneamento corrige sem reescrita", () => {
  const r = repararMecanicoDeterministico(
    "O boleto do empréstimo chegou com a fatura estourada.\n\n## O que conferir\n\nTexto.",
  );
  assert.match(r.content, /^Um boleto do empréstimo/);
  assert.deepEqual(errosMecanicos("Título", "Resumo", r.content), []);
  const r2 = repararMecanicoDeterministico("A fatura do cartão venceu ontem.\n\nTexto.");
  assert.match(r2.content, /^Uma fatura do cartão/);
  const r3 = repararMecanicoDeterministico("E o salário caiu menor este mês.\n\nTexto.");
  assert.match(r3.content, /^O salário caiu menor/);
  // Sem saneamento, a trava continua vendo o defeito real.
  assert.ok(
    errosMecanicos("Título", "Resumo", "O boleto chegou.").some((e) =>
      e.includes("palavra de uma letra"),
    ),
  );
});

test("subtítulos-pergunta demais: excedente vira declarativo", () => {
  const corpo = [
    "Um texto de abertura direto ao ponto.",
    "",
    "## Quem recebe o reajuste?",
    "",
    "Texto.",
    "",
    "## Quando o valor cai na conta?",
    "",
    "Texto.",
    "",
    "## O que muda no desconto?",
    "",
    "Texto.",
    "",
    "## Como conferir o extrato?",
    "",
    "Texto.",
  ].join("\n");
  assert.ok(estruturaBloqueante(corpo).some((e) => e.includes("pergunta demais")));
  const r = repararMecanicoDeterministico(corpo);
  assert.deepEqual(estruturaBloqueante(r.content), []);
  assert.match(r.content, /## Como conferir o extrato\n/);
});

test("tabela sem dados sai inteira, com o deslize órfão", () => {
  const corpo = [
    "Um texto de abertura direto ao ponto.",
    "",
    "Deslize a tabela para ver os valores.",
    "",
    "| Faixa | Desconto |",
    "| --- | --- |",
    "",
    "## O que conferir",
    "",
    "Texto final.",
  ].join("\n");
  assert.ok(errosMecanicos("Título", "Resumo", corpo).some((e) => e.includes("tabela sem linhas")));
  const r = repararMecanicoDeterministico(corpo);
  assert.doesNotMatch(r.content, /Deslize a tabela|\| Faixa \|/);
  assert.deepEqual(errosMecanicos("Título", "Resumo", r.content), []);
  // Tabela com dados fica.
  const comDados = corpo.replace(
    "| --- | --- |\n",
    "| --- | --- |\n| até R$ 1.743 | 7,5% |\n",
  );
  assert.match(repararMecanicoDeterministico(comDados).content, /\| até R\$ 1\.743 \|/);
});

test("saneamento completo aplica o reparo mecânico de uma vez", () => {
  const s = sanearConteudo({
    title: "Salário mínimo 2027: o que muda",
    excerpt: "Resumo limpo.",
    meta_description: "Meta limpa.",
    content:
      "O salário mínimo novo vale acima do anterior e isso significa ganho real para quem recebe o piso.\n\n## Quem recebe?\n\nTexto.\n\n## Quando cai?\n\nTexto.\n\n## O que muda?\n\nTexto.\n\n## Como conferir?\n\nTexto.",
    hero_facts: [],
  });
  assert.match(s.campos.content, /^Um salário mínimo novo/);
  assert.deepEqual(estruturaBloqueante(s.campos.content), []);
  assert.deepEqual(errosMecanicos(s.campos.title, s.campos.excerpt, s.campos.content), []);
});

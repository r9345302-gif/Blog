import assert from "node:assert/strict";
import test from "node:test";
import { estruturaBloqueante, formatoEditorial, mesmoEsqueleto, problemasDeMolde } from "../../src/lib/pipeline-core.ts";

// Headings reais lidos ao vivo em 02/01/2027 (teto, abono, aluguel).
const recente = (faq: string) => `Abertura.\n\n## Qual é a fórmula exata?\nTexto.\n## O que fazer quando oferecem mais?\nTexto.\n## Passo a passo para aplicar hoje mesmo\nTexto.\n## ${faq}\nTexto.\n## Retomando o controle do seu dinheiro\nTexto.`;

test("etapa 3: passo a passo + FAQ repetido bloqueia e é mesmo esqueleto", () => {
  const a = recente("Perguntas frequentes sobre acordos digitais");
  const b = recente("Dúvidas frequentes sobre o abono salarial");
  assert.ok(estruturaBloqueante(a).some((x) => x.includes("molde repetido")));
  assert.equal(mesmoEsqueleto(a, b), true);
  assert.ok(problemasDeMolde("Título", "Resumo específico.", a).some((x) => x.includes("fecho genérico")));
});

test("etapa 3: procedimento sem FAQ e comparação sem passo passam", () => {
  const procedimento = `Resposta.\n\n## Quem recebe em 2027\nTexto.\n## A consulta no aplicativo\nTexto.\n## Passo a passo para sacar\nTexto.\n## A conferência final\nTexto.`;
  const comparacao = `Resposta.\n\n## O Pix proporcional no começo\nTexto.\n## Quando a conta conjunta ajuda\nTexto.\n## Quem ganha menos fica protegido\nTexto.\n## O critério para escolher\nTexto.`;
  assert.deepEqual(estruturaBloqueante(procedimento), []);
  assert.deepEqual(estruturaBloqueante(comparacao), []);
  assert.equal(mesmoEsqueleto(procedimento, comparacao), false);
});

test("etapa 3: formato nasce do tema", () => {
  assert.match(formatoEditorial("Aluguel proporcional ou conta conjunta para casais"), /COMPARAÇÃO/);
  assert.match(formatoEditorial("Abono salarial 2027: quem tem direito"), /PROCEDIMENTO/);
  assert.match(formatoEditorial("Crédito com garantia sem golpe"), /ERRO E CONSERTO/);
  assert.match(formatoEditorial("Consórcio vale a pena?"), /DECISÃO/);
});

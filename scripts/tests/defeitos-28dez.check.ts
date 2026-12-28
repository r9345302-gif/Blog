/**
 * Regressão dos defeitos de 27/12/2026 (lidos em 28/12), redação real:
 * - "Prazo de dopamina nas finanças: como criar urgência sem panico":
 *   "panico" fora do dicionário e a trava de título só via palavra
 *   corrigível pelo dicionário — proparoxítona nova passava.
 * - Consignado: meta "O emprestimo consignado compensa... taxa e menor"
 *   (só o título tinha trava de acento), "Análise esses números" criado
 *   pelo corretor de acentos e referência "INSS — contribuição mensal"
 *   sem relação com o texto.
 * - Bets: bloco seguiu com "15 reais / 450 reais do exemplo fictício"
 *   porque a correção de 27/12 só refez os dados da dívida em casal.
 * - Janela/cluster: tema livre fechava a janela na mesma rodada e o
 *   cluster nunca avançava (reserva real da janela em cadencia.ts).
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  avisosDeTitulo,
  corrigirAcentos,
  errosMecanicos,
  fontesRealmenteUsadas,
  normalizeFacts,
  problemasDeAcentoMeta,
} from "../../src/lib/pipeline-core.ts";
import { palavrasSuspeitasSemAcento } from "../../src/lib/seo-rules.ts";
import { podePreencherJanela } from "../../src/lib/cadencia.ts";
import {
  corrigirArtigos26Dez,
  corrigirArtigoConsignado,
} from "../completar-fatos.ts";

test("panico: dicionário corrige e a trava de título reconhece a família", () => {
  assert.equal(
    corrigirAcentos("Prazo de dopamina nas finanças: como criar urgência sem panico"),
    "Prazo de dopamina nas finanças: como criar urgência sem pânico",
  );
  // Proparoxítona ainda fora do dicionário também segura o título.
  assert.match(
    avisosDeTitulo("Como sair do vortice das contas").join("; "),
    /acentuação a conferir no título: vortice/,
  );
  assert.deepEqual(palavrasSuspeitasSemAcento("sem panico e sem vortice"), ["vortice"]);
});

test("detector de suspeitas não pega verbo comum nem palavra curta correta", () => {
  assert.deepEqual(
    palavrasSuspeitasSemAcento(
      "O banco publica a taxa, indica o caminho e explica o clima do mês para quem é rico.",
    ),
    [],
  );
  assert.deepEqual(
    errosMecanicos("Título", "Resumo", "Um banco publica a taxa e indica o caminho certo para o leitor sair do aperto sem pressa."),
    [],
  );
});

test("meta sem acento segura: emprestimo do consignado", () => {
  assert.equal(
    corrigirAcentos("O emprestimo consignado compensa para quitar o rotativo do cartão quando a taxa e menor."),
    "O empréstimo consignado compensa para quitar o rotativo do cartão quando a taxa e menor.",
  );
  assert.match(
    problemasDeAcentoMeta("", "Como sair do vortice do rotativo sem trocar de dívida").join("; "),
    /acentuação a conferir em descrição.meta: vortice/,
  );
  assert.deepEqual(problemasDeAcentoMeta("Resumo limpo.", "Meta limpa e acentuada."), []);
});

test("imperativo Analise não vira Análise pelo corretor", () => {
  assert.equal(
    corrigirAcentos("Analise esses números com calma antes de decidir."),
    "Analise esses números com calma antes de decidir.",
  );
  // Substantivo continua acentuado.
  assert.equal(corrigirAcentos("a analise do extrato"), "a análise do extrato");
});

test("referência só entra se o texto usa: INSS contribuição fora do consignado", () => {
  const corpo =
    "Segundo o Banco Central (série SGS 25468), a modalidade para aposentados e pensionistas do INSS ficou em 1,76% ao mês.";
  const fontes = [
    {
      nome: "INSS — contribuição mensal de 2026",
      url: "https://www.gov.br/inss/contribuicao",
      trecho: "A contribuição mensal é de 7,5% sobre o salário de contribuição.",
    },
    {
      nome: "Banco Central — juros médios do consignado INSS (SGS 25468)",
      url: "https://api.bcb.gov.br/sgs/25468",
      trecho: "Taxa média de 1,76% ao mês.",
    },
  ];
  const usadas = fontesRealmenteUsadas(corpo, fontes, fontes.map((f) => f.url));
  assert.deepEqual(usadas.map((f) => f.nome), [
    "Banco Central — juros médios do consignado INSS (SGS 25468)",
  ]);
});

const BETS_REAL = `Um boleto do aluguel venceu na mesa da cozinha e a fatura do cartão chegou com o valor estourado mais uma vez.

## Onde foi parar o dinheiro que antes ia para as apostas?

Como organizar as contas com oscilação de energia e foco exige um método simples de quatro etapas, conforme orienta o Banco Central: planejamento, registro, agrupamento e avaliação.

## Erros comuns ao tentar mudar o destino do dinheiro sobrando

No lugar de restrições impossíveis, o ideal é escolher apenas uma meta comportamental por mês, como eliminar uma taxa desnecessária ou guardar uma quantia simbólica.

## Passo a passo para aplicar hoje no seu banco

Abra o extrato dos últimos trinta dias e pinte de vermelho todas as tarifas e gastos impulsivos. Para garantir a eficácia do seu planejamento, revise em 30 dias todos os lançamentos automáticos da sua conta. Além disso, em um exemplo fictício, um corte de 15 reais em pequenas despesas diárias economiza 450 reais ao longo de trinta dias para o seu orçamento.

## O novo destino do seu orçamento pessoal

Aquele boleto que antes vencia na mesa da cozinha sem perspectiva de pagamento agora encontra um cenário de maior controle e previsibilidade.

## Continue por aqui

- [todos os guias de Dinheiro do zero](/nicho/primeiros-passos/)`;

test("correção bets: bloco refeito com dados reais do método, sem exemplo", () => {
  const correcao = corrigirArtigos26Dez({
    slug: "para-onde-foi-o-dinheiro-das-bets",
    title: "Para onde foi o dinheiro das bets e como usar o seu",
    excerpt: "Para onde foi o dinheiro das apostas online.",
    meta_description: "Para onde foi o dinheiro das apostas online e como redirecionar.",
    content: BETS_REAL,
    hero_facts: [
      { value: "30 dias", label: "Abra o extrato dos últimos trinta dias e pinte de vermelho todas as tarifas e gastos" },
      { value: "15 reais", label: "Valor cortado por dia no exemplo fictício" },
      { value: "450 reais", label: "Total economizado no mês no exemplo fictício" },
    ],
  });
  assert.ok(correcao);
  assert.equal(correcao.hero_facts.length, 3);
  assert.deepEqual(
    correcao.hero_facts.map((f) => f.value),
    ["30 dias", "4 etapas", "1 meta"],
  );
  assert.equal(normalizeFacts(correcao.hero_facts, correcao.content).length, 3);
  // Idempotente: segunda passada não muda mais nada.
  assert.equal(
    corrigirArtigos26Dez({
      slug: "para-onde-foi-o-dinheiro-das-bets",
      title: "Para onde foi o dinheiro das bets e como usar o seu",
      excerpt: "Para onde foi o dinheiro das apostas online.",
      meta_description: "Para onde foi o dinheiro das apostas online e como redirecionar.",
      content: correcao.content,
      hero_facts: correcao.hero_facts,
    }),
    null,
  );
});

test("correção consignado: Analise, meta e referência sem relação", () => {
  const correcao = corrigirArtigoConsignado({
    slug: "emprestimo-consignado-vale-a-pena-para-quitar-cartao",
    excerpt: "Resumo.",
    meta_description:
      "O emprestimo consignado compensa para quitar o rotativo do cartão quando a taxa e menor.",
    content:
      "Texto.\n\nAnálise esses números com calma antes de tomar qualquer decisão definitiva.\n\n**Referências oficiais consultadas em 27/12/2026:**\n\n- [INSS — contribuição mensal de 2026](https://www.gov.br/inss)\n- [Banco Central — juros médios do consignado INSS (SGS 25468)](https://api.bcb.gov.br/sgs/25468)",
  });
  assert.ok(correcao);
  assert.match(correcao.content, /Analise esses números/);
  assert.doesNotMatch(correcao.content, /contribuição mensal/);
  assert.match(correcao.content, /Banco Central/);
  assert.match(correcao.meta_description, /taxa é menor/);
});

test("reserva da janela: tema livre só após chance real do cluster", () => {
  const inicio = "2026-12-27T12:00:00.000Z"; // 9h Brasília
  const as = (min: number) => new Date(new Date(inicio).getTime() + min * 60_000);
  // 50 min de janela, 2 tentativas, motivo de revisão: reserva segura.
  assert.equal(
    podePreencherJanela({
      windowStartedAt: inicio,
      now: as(50),
      tentativasClusterNaJanela: 2,
      motivos: ["📌 CLUSTER VIRADA item 5/8: ficou em revisão"],
    }),
    false,
  );
  // 90 min ou 4 tentativas: preenchimento libera (janela não fica vazia).
  assert.equal(
    podePreencherJanela({ windowStartedAt: inicio, now: as(90), tentativasClusterNaJanela: 2, motivos: [] }),
    true,
  );
  assert.equal(
    podePreencherJanela({ windowStartedAt: inicio, now: as(50), tentativasClusterNaJanela: 4, motivos: [] }),
    true,
  );
  // Cota/sem chave libera na hora: esperar não muda o desfecho.
  assert.equal(
    podePreencherJanela({
      windowStartedAt: inicio,
      now: as(10),
      tentativasClusterNaJanela: 1,
      motivos: ["📌 CLUSTER VIRADA item 2/8: limite de uso do Gemini (cota da chave)"],
    }),
    true,
  );
});

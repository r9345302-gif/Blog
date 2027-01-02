/**
 * Regressão dos defeitos confirmados ao vivo em 26/12/2026 (bets e dívida
 * em casal), preparados em 27/12/2026. Causas provadas no código, fixtures
 * com a redação real:
 * - Sitemap listou URL longa das bets que devolvia 404; prerender só por
 *   crawl de links, sem páginas explícitas dos slugs do banco.
 * - "<!-- pauta-links-alvo -->" visível ao leitor (react-markdown sem
 *   rehype-raw renderiza HTML cru como texto).
 * - Aviso do DAS fora de tema em redação variante, sem o prefixo que a
 *   trava reconhecia.
 * - Dados de destaque do exemplo fictício ("R$ 3000", "prazo de revisao
 *   recomendada"): a trava aceitava exemplo declarado e o regex exigia
 *   acento em "fictício".
 * - "ficticio"/"Alem" fora do dicionário de acentos; "renda e de R$";
 *   "vência" no fecho das bets.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  avisosForaDeTema,
  corrigirAcentos,
  corrigirPalavrasTrocadas,
  errosDePalavraTrocada,
  errosMecanicos,
  normalizeFacts,
  problemaDoFato,
  sanearConteudo,
} from "../../src/lib/pipeline-core.ts";
import { verificarPaginas } from "../internal-link-check.ts";
import {
  acrescentarLinksAlvo,
  corrigirArtigos26Dez,
} from "../completar-fatos.ts";

const AVISO_VARIANTE =
  "> Valores de DAS e de salário mínimo mudam com o tempo. Consulte a tabela oficial vigente no mês do pagamento em vez de usar um valor citado em artigo.";

const DIVIDA_CASAL = `Um extrato chegou na tela do celular e o silêncio tomou a sala. Há uma parcela esquecida no cartão e o limite do mês evaporou antes da metade, gerando tensão imediata entre os dois.

A saída para esse momento não é apontar culpados, mas aplicar um método em quatro etapas para mapear os gastos e retomar o controle em parceria.

A melhor forma de começar é abrir os aplicativos de banco lado a lado, sem cobrar explicações sobre o passado.

O Custo Efetivo Total (CET) diz quanto efetivamente custa um empréstimo ou financiamento, incluindo não só os juros, mas também tarifas, impostos e outros encargos cobrados do cliente.

A ordem de pagamento começa sempre pelas dívidas que acumulam juros mais altos ou colocam serviços essenciais em risco.

Se o casal ganha salários diferentes, a divisão do valor restante precisa respeitar a proporção de cada renda para não sufocar quem recebe menos.

O segredo para a reunião mensal de contas dar certo é marcar dia e hora com antecedência, longe de momentos de estresse financeiro.

1. Abra os aplicativos de banco e liste todas as dívidas e saldos devedores atuais em uma planilha compartilhada.
2. Some a renda líquida dos dois para descobrir o orçamento total disponível para o mês.
3. Defina quais faturas e contas fixas serão pagas primeiro, priorizando o custo efetivo total mais alto.
4. Programe as transferências automáticas para a conta conjunta ou para o pagamento proporcional das despesas.

Para testar a divisão proporcional na prática, veja este exemplo ficticio: se uma renda e de R$ 3000 e a outra de R$ 2000, o total soma R$ 5000 e a contribuição deve seguir exata proporção. Alem disso, vale a regra de revisar em 30 dias os gastos do casal para evitar surpresas.

### E se um dos dois ganha muito mais que o outro?

O ideal é dividir os custos fixos de forma proporcional à renda líquida de cada um.

### Como lidar com gastos escondidos do parceiro?

O gasto escondido costuma sinalizar medo de julgamento ou falta de alinhamento nas prioridades.

${AVISO_VARIANTE}

<!-- pauta-links-alvo -->

- [como renegociar a dívida do cartão sem cair em armadilha](/post/como-renegociar-divida-do-cartao-de-credito/)
- [todos os guias de Dois bolsos, um plano](/nicho/financas-para-casais/)`;

const BETS = `Um boleto do aluguel venceu na mesa da cozinha e a fatura do cartão chegou com o valor estourado mais uma vez.

## Onde foi parar o dinheiro que antes ia para as apostas?

Método simples de quatro etapas: planejamento, registro, agrupamento e avaliação. Abra o extrato dos últimos trinta dias e revise em 30 dias os lançamentos. Escolha apenas uma meta comportamental por mês.

## O que fazer com o valor que sobra

Texto do artigo com método, conta e decisão prática para o leitor.

## Como proteger o primeiro salário

Texto do artigo com método, conta e decisão prática para o leitor.

Aquele boleto que antes vência na mesa da cozinha sem perspectiva de pagamento agora encontra um cenário de maior controle e previsibilidade.

<!-- pauta-links-alvo -->

- [todos os guias de Dinheiro do zero](/nicho/primeiros-passos/)`;

test("aviso do DAS em redação variante fora de tema é reconhecido e removido", () => {
  assert.ok(avisosForaDeTema(DIVIDA_CASAL).length >= 1);
  const saneado = sanearConteudo({
    title: "Dívida em casal: como juntar as contas sem brigar",
    excerpt: "Método prático para mapear gastos em casal.",
    meta_description: "Método prático para mapear gastos em casal.",
    content: DIVIDA_CASAL,
  });
  assert.doesNotMatch(saneado.campos.content, /Valores de DAS/);
  assert.equal(avisosForaDeTema(saneado.campos.content).length, 0);
});

test("dado de exemplo fictício/recomendação não vira destaque, com ou sem acento", () => {
  const fatos = [
    { value: "R$ 3000", label: "primeira renda no exemplo ficticio" },
    { value: "R$ 2000", label: "segunda renda no exemplo ficticio" },
    { value: "30 dias", label: "prazo de revisao recomendada" },
  ];
  for (const f of fatos) assert.ok(problemaDoFato(f, DIVIDA_CASAL), f.label);
  assert.equal(normalizeFacts(fatos, DIVIDA_CASAL).length, 0);
  // Nem declarando com acento no rótulo.
  assert.ok(
    problemaDoFato(
      { value: "R$ 3000", label: "Primeira renda no exemplo fictício do casal" },
      DIVIDA_CASAL,
    ),
  );
});

test("acentos: ficticio/Alem corrigem; rótulo de destaque também", () => {
  assert.equal(corrigirAcentos("exemplo ficticio"), "exemplo fictício");
  assert.equal(corrigirAcentos("Alem disso"), "Além disso");
  assert.equal(corrigirAcentos("metodo"), "método");
  const fatos = normalizeFacts(
    [{ value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergencia" }],
    "A reserva de emergência cobre 6 meses de despesas essenciais da família.",
  );
  assert.equal(fatos[0]?.label, "Cobertura de despesas essenciais da reserva de emergência");
});

test("palavra trocada: vência vira vencia; renda e de R$ ganha o é", () => {
  const { texto } = corrigirPalavrasTrocadas(
    "Aquele boleto que antes vência na mesa da cozinha. Se uma renda e de R$ 3000, some.",
  );
  assert.match(texto, /antes vencia na mesa/);
  assert.match(texto, /renda é de R\$ 3000/);
  assert.equal(errosDePalavraTrocada(texto).length, 0);
});

test("marcador HTML no corpo é defeito mecânico e o passe de links não insere marcador", () => {
  assert.ok(
    errosMecanicos("Título", "Resumo", "Texto.\n\n<!-- pauta-links-alvo -->\n\n- [x](/post/x/)")
      .some((e) => e.includes("marcador HTML")),
  );
  const out = acrescentarLinksAlvo({
    slug: "fatura-do-cartao-estourou-em-janeiro-o-que-fazer",
    content: "Texto do artigo sobre fatura e cartão.",
    nicheSlug: "sair-das-dividas",
    nicheNome: "Adeus, dívida",
  })!;
  assert.doesNotMatch(out, /<!--/);
  assert.match(out, /## Continue por aqui/);
  // Idempotente e limpa marcador legado sem duplicar bloco.
  const legado = acrescentarLinksAlvo({
    slug: "divida-em-casal-como-juntar-as-contas-sem-virar-briga",
    content: DIVIDA_CASAL,
    nicheSlug: "financas-para-casais",
    nicheNome: "Dois bolsos, um plano",
  })!;
  assert.doesNotMatch(legado, /<!--/);
  assert.equal(acrescentarLinksAlvo({ slug: "x", content: out }), null);
});

test("correção dívida em casal: limpa aviso/marcador/acentos, ganha h2 e fecho, sem dado de método", () => {
  const correcao = corrigirArtigos26Dez({
    slug: "divida-em-casal-como-juntar-as-contas-sem-virar-briga",
    title: "Dívida em casal: como juntar as contas sem brigar",
    excerpt: "Como organizar dívidas em casal e juntar as contas sem brigar?",
    meta_description:
      "Como organizar dívidas em casal e juntar as contas sem brigar? Conheça um método prático para mapear gastos.",
    content: DIVIDA_CASAL,
    hero_facts: [
      { value: "R$ 3000", label: "primeira renda no exemplo ficticio" },
      { value: "R$ 2000", label: "segunda renda no exemplo ficticio" },
      { value: "30 dias", label: "prazo de revisao recomendada" },
    ],
  });
  assert.ok(correcao);
  assert.doesNotMatch(correcao.content, /Valores de DAS|<!--|ficticio|Alem disso|renda e de/);
  assert.match(correcao.content, /exemplo fictício: se uma renda é de R\$ 3000/);
  assert.match(correcao.content, /Além disso/);
  assert.ok((correcao.content.match(/^## /gm) ?? []).length >= 5);
  assert.match(correcao.content, /exige enxergar o mesmo mapa/);
  assert.match(correcao.content, /## Continue por aqui/);
  // Bloco não é refeito com método (02/01/2027): completador/radar tratam.
  assert.deepEqual(
    correcao.hero_facts.map((f) => f.value),
    ["R$ 3000", "R$ 2000", "30 dias"],
  );
  // Idempotente: corrigido, nunca mais toca.
  assert.equal(
    corrigirArtigos26Dez({
      slug: "divida-em-casal-como-juntar-as-contas-sem-virar-briga",
      title: "Dívida em casal: como juntar as contas sem brigar",
      excerpt: correcao.excerpt,
      meta_description: correcao.meta_description,
      content: correcao.content,
      hero_facts: correcao.hero_facts,
    }),
    null,
  );
});

test("correção bets: vência e marcador saem, slug e links intactos", () => {
  const correcao = corrigirArtigos26Dez({
    slug: "para-onde-foi-o-dinheiro-das-bets",
    title: "Para onde foi o dinheiro das bets e como usar o seu",
    excerpt: "Para onde foi o dinheiro das apostas online.",
    meta_description: "Para onde foi o dinheiro das apostas online e como redirecionar.",
    content: BETS,
    hero_facts: [],
  });
  assert.ok(correcao);
  assert.doesNotMatch(correcao.content, /vência|<!--/);
  assert.match(correcao.content, /antes vencia na mesa da cozinha/);
  assert.match(correcao.content, /## Continue por aqui/);
  assert.match(correcao.content, /\/nicho\/primeiros-passos\//);
});

test("sitemap com slug divergente do prerender reprova a verificação", () => {
  const pagina = (canonical: string) =>
    `<html><head><link rel="canonical" href="${canonical}"></head><body><main><h1>Título</h1></main></body></html>`;
  const pages = new Map([
    ["/", pagina("https://pautablog.com.br/")],
    [
      "/post/para-onde-foi-o-dinheiro-das-bets/",
      pagina("https://pautablog.com.br/post/para-onde-foi-o-dinheiro-das-bets/"),
    ],
  ]);
  const erros = verificarPaginas(
    pages,
    [
      "https://pautablog.com.br/",
      "https://pautablog.com.br/post/para-onde-foi-o-dinheiro-das-bets-e-como-usar-o-seu/",
    ],
    "https://pautablog.com.br",
    "/",
    ["para-onde-foi-o-dinheiro-das-bets"],
  );
  assert.ok(erros.some((e) => e.includes("para-onde-foi-o-dinheiro-das-bets-e-como-usar-o-seu")));
});

test("marcador visível no HTML reprova a verificação do build", () => {
  const pagina =
    `<html><head><link rel="canonical" href="https://pautablog.com.br/post/x/"></head>` +
    `<body><main><h1>Título</h1><p>&lt;!-- pauta-links-alvo --&gt;</p></main></body></html>`;
  const erros = verificarPaginas(
    new Map([
      ["/", pagina.replace("/post/x/", "/")],
      ["/post/x/", pagina],
    ]),
    ["https://pautablog.com.br/", "https://pautablog.com.br/post/x/"],
    "https://pautablog.com.br",
    "/",
    ["x"],
  );
  assert.ok(erros.some((e) => e.includes("marcador interno visível")));
});

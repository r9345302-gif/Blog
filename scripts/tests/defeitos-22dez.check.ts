/**
 * Regressão dos defeitos publicados em 2026-12-22 (investigação de causa
 * raiz aprovada pelo Augusto em 2026-12-23). Fixtures usam a redação real
 * que escapou:
 * - "Oboleto": abertura "O boleto..." + capitular do CSS colando o espaço.
 * - Título "5 passos" com lista de 4 itens.
 * - Bloco de dados do TDAH com "5 passos" da âncora do artigo irmão e
 *   "3 semanas" de cena imaginada vestida de média.
 * - Rótulo cortado em 90 caracteres no meio da frase.
 * - "preguica" sem acento no corpo.
 * - Âncora de link solta no fim da frase.
 * - Resumo com fórmula "Descubra..." (metaSemFormula só cuidava da meta).
 * - Esqueleto idêntico entre os dois artigos seguidos.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  errosMecanicos,
  esqueletoArtigo,
  extrairFatosDoTexto,
  mesmoEsqueleto,
  normalizeFacts,
  problemaDoFato,
  promessaContavel,
  rotuloCompleto,
} from "../../src/lib/pipeline-core.ts";
import { corrigirAcentosConteudo } from "../../src/lib/seo-rules.ts";
import { corrigirArtigos22Dez } from "../completar-fatos.ts";

const CHAT_ABERTURA =
  "O boleto vencido chegou ao aplicativo do celular e o estômago aperta só de pensar em ligar para o atendimento telefônico.";
const TDAH_ABERTURA =
  "O boleto chega por e-mail, a notificação do banco pisca no celular e o estômago aperta de repente.";

test("abertura com palavra de uma letra reprova (capitular cola: Oboleto)", () => {
  for (const abertura of [CHAT_ABERTURA, TDAH_ABERTURA]) {
    const erros = errosMecanicos("Título qualquer", "", `${abertura}\n\n## Seção\n\nTexto.`);
    assert.ok(erros.some((e) => e.includes("palavra de uma letra")), erros.join(" | "));
  }
  const ok = errosMecanicos(
    "Título qualquer",
    "",
    "Um boleto vencido chegou ao aplicativo do celular.\n\n## Seção\n\nTexto.",
  );
  assert.equal(ok.length, 0, ok.join(" | "));
});

test("palavra colada literal e pontuação sem espaço reprovam", () => {
  const erros = errosMecanicos(
    "Título",
    "",
    "Abertura limpa aqui.\n\nOboleto chegou e a conta.Veja o extrato com calma.",
  );
  assert.ok(erros.some((e) => e.includes("Oboleto")), erros.join(" | "));
  assert.ok(erros.some((e) => e.includes("espaço comido")), erros.join(" | "));
});

const LISTA_4 = `## Passo a passo para aplicar hoje no seu banco

1. Abra o aplicativo oficial do seu banco.
2. Copie o modelo de mensagem e envie no chat.
3. Exija o envio do Custo Efetivo Total por escrito.
4. Confira se o valor do boleto gerado cabe no seu orçamento antes de confirmar a operação.`;

test("título promete 5 passos e lista 4: promessa contável reprova", () => {
  const erros = promessaContavel(
    "Como renegociar dívida pelo chat do banco em 5 passos",
    LISTA_4,
  );
  assert.equal(erros.length, 1);
  assert.match(erros[0]!, /promete 5 passos, mas o texto lista 4/);
  const ok = promessaContavel(
    "Como renegociar dívida pelo chat do banco em 5 passos",
    `${LISTA_4}\n5. Salve o termo do acordo e o comprovante antes de fechar o chat.`,
  );
  assert.equal(ok.length, 0);
  assert.equal(promessaContavel("Título sem promessa contável", LISTA_4).length, 0);
});

const TDAH_CORPO = `A notificação do banco pisca no celular e o estômago aperta.

Imagine uma pessoa que recebe um alerta de fatura alta e, em vez de conferir os gastos, abandona o celular na gaveta por três semanas seguidas. Esse comportamento não nasce da preguica, mas de uma resposta de sobrevivência.

Se encontrar uma cobrança inesperada, use os canais oficiais para negociar ou [como renegociar dívida pelo chat do banco em 5 passos](/post/como-renegociar-divida-pelo-chat-do-banco/).

## O ciclo de sete dias que substitui a planilha tradicional

O ciclo dura 7 dias e os alertas chegam com dois dias de antecedência para contas recorrentes esquecidas, sem projetar os próximos doze meses.`;

test("dado de âncora do artigo irmão não sustenta destaque (5 passos)", () => {
  const problema = problemaDoFato(
    { value: "5 passos", label: "Quantidade de etapas para renegociar dívida pelo chat do banco" },
    TDAH_CORPO,
  );
  assert.match(problema, /não aparece no corpo do próprio artigo/);
  const normalizados = normalizeFacts(
    [{ value: "5 passos", label: "Quantidade de etapas para renegociar dívida pelo chat" }],
    TDAH_CORPO,
  );
  assert.equal(normalizados.length, 0);
});

test("exemplo imaginado não vira média (3 semanas)", () => {
  const problema = problemaDoFato(
    { value: "3 semanas", label: "Período médio de evitação que ocorre após um pico de estresse" },
    TDAH_CORPO,
  );
  assert.ok(problema.length > 0, "cena imaginada vestida de média precisa reprovar");
  const extraidos = extrairFatosDoTexto(TDAH_CORPO);
  assert.ok(
    !extraidos.some((f) => f.value.includes("semana")),
    `extração não pode colher a cena imaginada: ${JSON.stringify(extraidos)}`,
  );
});

test("dado do próprio corpo, inclusive por extenso, sustenta destaque", () => {
  assert.equal(
    problemaDoFato({ value: "7 dias", label: "Ciclo semanal que substitui a planilha tradicional" }, TDAH_CORPO),
    "",
  );
  assert.equal(
    problemaDoFato(
      { value: "2 dias", label: "Antecedência dos alertas para contas recorrentes esquecidas" },
      TDAH_CORPO,
    ),
    "",
  );
  assert.equal(
    problemaDoFato(
      { value: "12 meses", label: "Horizonte da planilha anual que o ciclo semanal substitui" },
      TDAH_CORPO,
    ),
    "",
  );
});

test("rótulo cortado no meio da frase não entra", () => {
  const cortado =
    "Além disso, considere o exemplo fictício: se a sua dívida original era de R$ 1.000,00 e o";
  const corpo = `Considere o exemplo fictício: se a sua dívida original era de R$ 1.000,00 e o banco ofereceu um desconto de 40%, o valor final à vista será de R$ 600,00.`;
  assert.notEqual(rotuloCompleto(cortado), cortado);
  assert.ok(!/\be o$/u.test(rotuloCompleto(cortado)), rotuloCompleto(cortado));
  assert.match(
    problemaDoFato({ value: "40%", label: cortado }, corpo),
    /rótulo cortado ou incompleto/,
  );
  // Desde 27/12/2026, dado de exemplo fictício não vira destaque nem
  // declarado no rótulo (defeito da dívida em casal).
  assert.ok(
    problemaDoFato(
      { value: "40%", label: "Desconto do exemplo fictício sobre a dívida original de R$ 1.000" },
      corpo,
    ).length > 0,
  );
});

test("preguica ganha acento no corpo", () => {
  assert.equal(
    corrigirAcentosConteudo("Esse comportamento não nasce da preguica, mas de culpa."),
    "Esse comportamento não nasce da preguiça, mas de culpa.",
  );
});

test("âncora solta no fim da frase reprova; frase que governa o link passa", () => {
  const solta = errosMecanicos(
    "Título",
    "",
    `Abertura limpa.\n\nPara quem mora sozinho, o desafio exige ainda mais atenção aos limites reais [finanças para quem mora sozinho](/nicho/financas-para-quem-mora-sozinho/).`,
  );
  assert.ok(solta.some((e) => e.includes("âncora de link solta")), solta.join(" | "));
  const solta2 = errosMecanicos(
    "Título",
    "",
    `Abertura limpa.\n\nUse os canais oficiais do banco para negociar ou [como renegociar dívida pelo chat do banco em 5 passos](/post/como-renegociar-divida-pelo-chat-do-banco/).`,
  );
  assert.ok(solta2.some((e) => e.includes("âncora de link solta")), solta2.join(" | "));
  const governada = errosMecanicos(
    "Título",
    "",
    `Abertura limpa.\n\nPara esse caso, veja [finanças para quem mora sozinho](/nicho/financas-para-quem-mora-sozinho/). O roteiro está em [como renegociar dívida pelo chat do banco em 5 passos](/post/como-renegociar-divida-pelo-chat-do-banco/).`,
  );
  assert.equal(governada.length, 0, governada.join(" | "));
  const explore = errosMecanicos(
    "Título",
    "",
    `Abertura limpa.\n\nSe quiser encontrar ferramentas adaptadas, explore [todos os artigos sobre Carteira em foco](/nicho/financas-para-neurodivergentes/).`,
  );
  assert.equal(explore.length, 0, explore.join(" | "));
});

const ESQUELETO_22 = (tema: string) => `Abertura em cena do ${tema}.

## Por que isso acontece com o seu dinheiro

Texto de explicação do mecanismo.

## O desenvolvimento do tema

Mais texto com exemplo fictício declarado: valores fictícios de R$ 100.

## Passo a passo para aplicar hoje

1. Primeiro item.
2. Segundo item.
3. Terceiro item.
4. Quarto item.

## Perguntas frequentes sobre o tema

### Primeira pergunta?

Resposta curta.

### Segunda pergunta?

Resposta curta.

### Terceira pergunta?

Resposta curta.

## Fecho do artigo

Texto final.`;

test("esqueleto idêntico ao artigo anterior é detectado", () => {
  const a = ESQUELETO_22("chat");
  const b = ESQUELETO_22("tdah");
  assert.deepEqual(esqueletoArtigo(a), esqueletoArtigo(b));
  assert.equal(mesmoEsqueleto(b, a), true);
  const diferente = `Abertura direta com a resposta.

## A conta que decide

| Faixa | Valor |
| --- | --- |
| A | R$ 10 |

## O que muda na prática

Texto sem passo a passo nem FAQ.`;
  assert.equal(mesmoEsqueleto(diferente, a), false);
  assert.equal(mesmoEsqueleto(b, ""), false);
});

const CHAT_PUBLICADO = {
  slug: "como-renegociar-divida-pelo-chat-do-banco",
  title: "Como renegociar dívida pelo chat do banco em 5 passos",
  excerpt: "Resolva dívidas pelo chat do banco com roteiros prontos por escrito.",
  meta_description: "Negociar dívida pelo chat do banco evita pressão e lida com o saldo por escrito.",
  content: `${CHAT_ABERTURA}

## Por que o chat é mais seguro

Texto do artigo sobre o chat do banco e o Custo Efetivo Total do acordo.

${LISTA_4}

Revise em 30 dias o impacto da nova parcela no orçamento. Além disso, considere o exemplo fictício: se a sua dívida original era de R$ 1.000,00 e o banco ofereceu um desconto de 40%, o valor final para pagamento à vista será de R$ 600,00.`,
  hero_facts: [
    { value: "30 dias", label: "Prazo recomendado para revisar o impacto da nova parcela no orçamento no exemplo fictício" },
    { value: "R$ 600,00", label: "Valor final da dívida com desconto aplicado para pagamento à vista no exemplo fictício" },
    { value: "40%", label: "Além disso, considere o exemplo fictício: se a sua dívida original era de R$ 1.000,00 e o" },
  ],
};

test("correção do artigo do chat: abertura, 5º passo e bloco refeito, idempotente", () => {
  const correcao = corrigirArtigos22Dez(CHAT_PUBLICADO);
  assert.ok(correcao, "precisa corrigir");
  assert.ok(correcao.content.startsWith("Um boleto vencido"));
  assert.match(correcao.content, /^5\. Salve o termo do acordo/m);
  // Bloco antigo de exemplo fictício não valida mais (27/12/2026): a
  // correção de texto entra e o bloco fica para o completador refazer.
  assert.deepEqual(
    correcao.hero_facts.map((f) => f.value),
    ["30 dias", "R$ 600,00", "40%"],
  );
  assert.equal(errosMecanicos(CHAT_PUBLICADO.title, correcao.excerpt, correcao.content).length, 0);
  assert.equal(promessaContavel(CHAT_PUBLICADO.title, correcao.content).length, 0);
  const deNovo = corrigirArtigos22Dez({ ...CHAT_PUBLICADO, ...correcao });
  assert.equal(deNovo, null, "segunda passada não mexe de novo");
});

const TDAH_PUBLICADO = {
  slug: "financas-com-tdah-como-cuidar-do-dinheiro",
  title: "Finanças com TDAH: como cuidar do dinheiro sem culpa ou pânico",
  excerpt:
    "O aplicativo do banco abre na tela e sua mente trava. Descubra como estruturar suas finanças sem cair na culpa.",
  meta_description: "Finanças com TDAH em ciclos curtos, sem planilha rígida e sem culpa.",
  content: `${TDAH_ABERTURA}

Aprenda a aplicar o método de ciclos curtos para organizar suas contas sem depender de planilhas rígidas ou força de vontade infinita.

Imagine uma pessoa que recebe um alerta de fatura alta e, em vez de conferir os gastos, abandona o celular na gaveta por três semanas seguidas. Esse comportamento não nasce da preguica, mas de uma resposta de sobrevivência gerada por anos de cobrança e culpa acumuladas.

Para quem mora sozinho e precisa lidar com aluguel, condomínio e contas de consumo em uma única renda, o desafio da estabilidade exige ainda mais atenção aos limites reais [finanças para quem mora sozinho](/nicho/financas-para-quem-mora-sozinho/).

## O ciclo de sete dias que substitui a planilha tradicional

O ciclo dura 7 dias e os alertas chegam com dois dias de antecedência para contas recorrentes esquecidas, sem projetar os próximos doze meses.

## Passo a passo para retomar o controle do dinheiro hoje

1. Liste as contas que vencem nesta semana.
2. Ative alertas com antecedência no aplicativo.
3. Separe um valor pequeno para a primeira reserva.
4. Se encontrar uma cobrança inesperada ou juros, use os canais oficiais do banco para negociar ou [como renegociar dívida pelo chat do banco em 5 passos](/post/como-renegociar-divida-pelo-chat-do-banco/).`,
  hero_facts: [
    { value: "3 semanas", label: "Período médio de evitação que ocorre após um pico de estresse com faturas" },
    { value: "5 passos", label: "Quantidade de etapas para renegociar dívida pelo chat do banco de forma prática" },
    { value: "7 dias", label: "O ciclo de sete dias que substitui a planilha tradicional" },
  ],
};

test("correção do artigo do TDAH: abertura, preguiça, âncoras, resumo e bloco do próprio texto", () => {
  const correcao = corrigirArtigos22Dez(TDAH_PUBLICADO);
  assert.ok(correcao, "precisa corrigir");
  assert.ok(correcao.content.startsWith("Quando a notificação do banco pisca"));
  assert.ok(!correcao.content.includes("preguica"));
  assert.ok(correcao.content.includes("preguiça"));
  assert.ok(!correcao.content.includes("Aprenda a aplicar"));
  assert.ok(!correcao.excerpt.includes("Descubra"));
  assert.deepEqual(
    correcao.hero_facts.map((f) => f.value),
    ["7 dias", "2 dias", "12 meses"],
  );
  for (const fato of correcao.hero_facts) assert.equal(problemaDoFato(fato, correcao.content), "");
  assert.equal(errosMecanicos(TDAH_PUBLICADO.title, correcao.excerpt, correcao.content).length, 0);
  const deNovo = corrigirArtigos22Dez({ ...TDAH_PUBLICADO, ...correcao });
  assert.equal(deNovo, null, "segunda passada não mexe de novo");
});

test("correção dos artigos de 22/12 não toca outro slug", () => {
  assert.equal(
    corrigirArtigos22Dez({ ...CHAT_PUBLICADO, slug: "primeiro-salario-como-organizar" }),
    null,
  );
});

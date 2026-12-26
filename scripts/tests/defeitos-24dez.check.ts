/**
 * Regressão dos defeitos de 2026-12-23/24 que escaparam das travas de
 * 23/12 (material escolar e body doubling) e do item 2 do cluster da
 * virada preso. Causas provadas no código, fixtures com a redação real:
 * - Aviso do DAS do MEI disparado pela palavra "das" (/\bDAS\b/i), com a
 *   revalidação usando o mesmo regex e se considerando "no tema".
 * - Lei citada como "Lei 12.886 de 2013" fora do regex (exigia "/2013").
 * - Tabela só com cabeçalho, placeholder "Referência 1", "esse exemplo
 *   do Rio" sem o exemplo, "cada item item por item", "Dívida o
 *   pagamento" (verbo acentuado como substantivo), tabela sem acentos.
 * - Estrutura sem subtítulos rebaixada a aviso no reprocessamento.
 * - Correção da escala voltando null em silêncio pela abertura "O aviso…".
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  avisosForaDeTema,
  citacaoLegalSemFontes,
  corrigirAcentos,
  errosDePalavraTrocada,
  errosMecanicos,
  estruturaBloqueante,
  exemploPendente,
  placeholderDeFonte,
  sanearConteudo,
  tabelaSemLinhas,
  validarReparoEstrutura,
} from "../../src/lib/pipeline-core.ts";
import {
  corrigirArtigoEscala6x1,
  corrigirArtigos23e24Dez,
} from "../completar-fatos.ts";

const AVISO_DAS =
  "> **Confira antes de pagar:** o valor do DAS do MEI muda com o salário mínimo e com os acréscimos de ICMS/ISS. Consulte a guia oficial vigente no mês do pagamento em vez de usar um valor citado em artigo.";

test("a palavra 'das' não dispara o aviso do DAS; a sigla DAS/MEI dispara", () => {
  const body = sanearConteudo({
    title: "Como destravar contas com sessões de 15 minutos de body doubling",
    excerpt: "Apoio mútuo para destravar as contas.",
    meta_description: "Apoio mútuo para destravar as contas.",
    content:
      "A ausência de companhia não impede o progresso na gestão das suas contas.\n\n## Rotina\n\nTexto das famílias e das contas da casa.",
  });
  assert.doesNotMatch(body.campos.content, /Confira antes de pagar/);
  assert.equal(avisosForaDeTema(body.campos.content).length, 0);

  // Aviso presente num texto que só tem a palavra "das": fora de tema.
  const comAviso = `Gestão das suas contas sem pânico.\n\n${AVISO_DAS}`;
  assert.ok(avisosForaDeTema(comAviso).length >= 1);

  // Tema de verdade (sigla em maiúsculas) continua ganhando o aviso, um só.
  const mei = sanearConteudo({
    title: "MEI em 2027: o que muda?",
    excerpt: "Teto novo e DAS novo.",
    meta_description: "Teto novo e DAS novo.",
    content: "O DAS do MEI acompanha o salário mínimo novo.\n\n## Guia\n\nTexto.",
  });
  assert.match(mei.campos.content, /Confira antes de pagar/);
  assert.equal(avisosForaDeTema(mei.campos.content).length, 0);
});

test("valor perto de 'das contas' não é apagado pelo saneamento", () => {
  const r = sanearConteudo({
    title: "Contas de janeiro",
    excerpt: "Ordem para pagar.",
    meta_description: "Ordem para pagar.",
    content: "Some o total das contas de R$ 500 e divida em duas partes iguais.",
  });
  assert.match(r.campos.content, /R\$ 500/);
});

test("lei citada como 'de 2013' sem fontes reprova; com fonte passa", () => {
  assert.ok(
    citacaoLegalSemFontes(
      "Conforme estabelece a Lei 12.886 de 2013, produtos de limpeza são responsabilidade da instituição.",
    ).length >= 1,
  );
  assert.ok(
    citacaoLegalSemFontes("O Decreto nº 13.219, de 23 de dezembro de 2026, fixa o piso.").length >= 1,
  );
  const comFonte =
    "Conforme a Lei 12.886 de 2013, vale a regra.\n\n**Fontes consultadas:** [Presidência — Lei 12.886/2013](https://portaldalegislacao.presidencia.gov.br/ccivil_03/_ato2011-2014/2013/lei/l12886.htm)";
  assert.equal(citacaoLegalSemFontes(comFonte).length, 0);
});

test("tabela sem linhas, placeholder e exemplo pendente reprovam", () => {
  const material = [
    "Um boleto da escola chegou junto com o IPVA.",
    "O objetivo é comparar cada item item por item.",
    "Esse exemplo do Rio demonstra que nenhuma loja vence em tudo.",
    "| Opção de compra | Custo simulado | Para quem serve |\n| --- | --- | --- |",
    "Texto depois da tabela vazia, das famílias para a escola.",
  ].join("\n\n");
  assert.ok(tabelaSemLinhas(material).length >= 1);
  assert.ok(exemploPendente(material).length >= 1);
  assert.ok(errosMecanicos("Material escolar", "", material).length >= 2);
  assert.ok(errosDePalavraTrocada(material).some((e) => e.includes("item item")));

  const tabelaBoa =
    "| Opção | Custo |\n| --- | --- |\n| Bairro | R$ 45 |\n| Rede | R$ 30 |";
  assert.equal(tabelaSemLinhas(tabelaBoa).length, 0);

  assert.ok(placeholderDeFonte("**Fontes consultadas:** Referência 1").length >= 1);
  assert.ok(
    placeholderDeFonte("**Fontes consultadas:** [Referência 1](https://exemplo.com/fonte)").length >= 1,
  );
  assert.equal(
    placeholderDeFonte("**Fontes consultadas:** [Planalto — Decreto 13.219/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13219.htm)").length,
    0,
  );
});

test("'Divida o pagamento' é verbo e não ganha acento; 'a dívida' ganha", () => {
  assert.equal(
    corrigirAcentos("4. Divida o pagamento remanescente entre janeiro e fevereiro."),
    "4. Divida o pagamento remanescente entre janeiro e fevereiro.",
  );
  assert.match(corrigirAcentos("A divida do cartao venceu."), /A dívida do cartão/);
  assert.equal(
    corrigirAcentos("Celebra pequenas vitorias em silencio para comecar."),
    "Celebra pequenas vitórias em silêncio para começar.",
  );
});

test("reparo de estrutura só aceita subtítulos, sem número/link novo", () => {
  const original = Array.from({ length: 8 }, (_, i) =>
    `Parágrafo ${i + 1} do artigo com texto suficiente para contar palavras e manter o comprimento total do corpo publicado.`,
  ).join("\n\n");
  const reparado = original.replace(
    "Parágrafo 3",
    "## O que conferir na prática\n\nParágrafo 3",
  ).replace("Parágrafo 5", "## Onde o plano costuma travar\n\nParágrafo 5")
    .replace("Parágrafo 7", "## Como fechar o mês sem susto\n\nParágrafo 7");
  assert.equal(validarReparoEstrutura(original, reparado), true);
  assert.equal(
    validarReparoEstrutura(original, reparado + "\n\nGuarde R$ 999 por mês."),
    false,
  );
  assert.equal(validarReparoEstrutura(original, original), false);
});

const MATERIAL_REAL = `O boleto da escola chegou junto com o IPVA e o IPTU, e a lista de materiais pede dezenas de itens.

O objetivo deste artigo é mostrar como comparar cada item item por item e usar os direitos garantidos por lei.

A variação de preços em uma mesma cidade acontece porque cada papelaria define margens próprias. Esse exemplo do Rio demonstra que nenhuma loja vence em todas as categorias de produtos de papelaria ou didáticos.

A legislação brasileira proíbe expressamente a cobrança de itens de uso coletivo. Conforme estabelece a Lei 12.886 de 2013, produtos de limpeza são responsabilidade exclusiva da instituição de ensino.

Comprar tudo no mesmo pacote fechado facilita a entrega, mas esconde preços elevados.

| Opção de compra | Custo simulado | Para quem serve |
| --- | --- | --- |

Avaliar o que sobrou do ano anterior reduz custos das famílias.

1. Separe a lista oficial enviada pela escola.
2. Faça um inventário dos materiais do ano anterior.
3. Pesquise os preços em três estabelecimentos.
4. Dívida o pagamento remanescente entre o final de janeiro e o início de fevereiro.

### A escola pode obrigar a compra de marca específica de material?

Não, a instituição não pode exigir marcas específicas.

Para ilustrar, considere o exemplo fictício: comprar os cadernos básicos em um comércio de bairro totaliza 45 reais, enquanto o mesmo pacote em uma grande rede custa 30 reais, gerando uma diferença de 15 reais.

${AVISO_DAS}`;

test("correção do material escolar limpa os defeitos e é idempotente", () => {
  const post = {
    slug: "menor-preco-lista-material-escolar",
    title: "Como pagar o menor preço na lista de material escolar de janeiro",
    excerpt: "Comparar preços da lista e usar seus direitos.",
    content: MATERIAL_REAL,
  };
  const correcao = corrigirArtigos23e24Dez(post);
  assert.ok(correcao, "correção deveria aplicar");
  assert.doesNotMatch(correcao.content, /Confira antes de pagar|item item|Dívida o pagamento/);
  assert.match(correcao.content, /Procon-RJ/);
  assert.match(correcao.content, /R\$ 247,32 a R\$ 631,25/);
  assert.match(correcao.content, /Divida o pagamento/);
  assert.match(correcao.content, /Fontes consultadas/);
  assert.equal(estruturaBloqueante(correcao.content).length, 0);
  assert.equal(
    errosMecanicos(post.title, post.excerpt, correcao.content).length,
    0,
    errosMecanicos(post.title, post.excerpt, correcao.content).join(" | "),
  );
  assert.equal(corrigirArtigos23e24Dez({ ...post, content: correcao.content }), null);
});

const BODY_REAL = `A aba do aplicativo do banco está aberta na tela do celular.

Tentar resolver tudo sozinho gera paralisia financeira e culpa desnecessária.

Nenhum conselho não solicitado é permitido durante o processo. O parceiro apenas pergunta o que você conseguiu finalizar.

O acompanhamento atua como body doubling, onde a presença de outra pessoa ajuda a manter o foco.

| Tipo de parceiro | Como atua | Para quem serve |
| --- | --- | --- |
| O animador | Celebra pequenas vitorias cotidianas | Quem precisa de incentivo emocional para comecar |
| O colega silencioso | Cada um faz sua tarefa em silencio | Quem prefere concentração sem conversas |

Extratos, saldos, senhas e códigos de verificação permanecem sob seu controle pessoal.

A ausência de companhia não impede o progresso na gestão das suas contas.

### Preciso contar quanto ganho para pedir ajuda?

Absolutamente não.

No exemplo fictício, a divisão de duas tarefas pendentes em blocos de 15 minutos resultou em 2 sessões semanais.

${AVISO_DAS}

**Fontes consultadas:** Referência 1`;

test("correção do body doubling limpa DAS, placeholder, acentos e estrutura", () => {
  const post = {
    slug: "como-destravar-contas-body-doubling",
    title: "Como destravar contas com sessões de 15 minutos de body doubling",
    excerpt: "Apoio mútuo para destravar as contas.",
    content: BODY_REAL,
  };
  const correcao = corrigirArtigos23e24Dez(post);
  assert.ok(correcao, "correção deveria aplicar");
  assert.doesNotMatch(correcao.content, /Confira antes de pagar|Referência 1|\bvitorias\b|\bcomecar\b|\bsilencio\b/);
  assert.match(correcao.content, /vitórias/);
  assert.equal(estruturaBloqueante(correcao.content).length, 0);
  assert.equal(
    errosMecanicos(post.title, post.excerpt, correcao.content).length,
    0,
    errosMecanicos(post.title, post.excerpt, correcao.content).join(" | "),
  );
  assert.equal(corrigirArtigos23e24Dez({ ...post, content: correcao.content }), null);
  assert.equal(corrigirArtigos23e24Dez({ ...post, slug: "outro" }), null);
});

test("correção da escala aplica com a abertura real 'O aviso de mudança…'", () => {
  const post = {
    slug: "escala-6x1-acabou-o-que-conferir",
    title: "Escala 6x1 acabou: o que conferir na escala e holerite?",
    excerpt: "Jornada de 42 horas.",
    content: `O aviso de mudança na escala de trabalho chegou no mural da firma bem na semana em que o boleto do aluguel venceu.

Desde 16 de dezembro de 2026, a jornada máxima passou a ser de 42 horas semanais, conforme estabelecido pela EC 141/2026.

Em um exemplo fictício com um salário de R$ 1.621,00, a divisão anterior por 220 resultava em um valor hora menor do que a divisão atual por 210.

Os dias de trabalho podem chegar a até 8 horas e 24 minutos, conforme decisão do Supremo Tribunal Federal de 15 de dezembro de 2026, com atribuição.

> **Confira antes de pagar:** valores de DAS e de salário mínimo mudam com o tempo. Consulte a tabela oficial vigente no mês do pagamento em vez de usar um valor citado em artigo.

> **Compare o custo total:** taxas de juros variam por banco, perfil e momento. Antes de trocar uma dívida, compare o custo efetivo total das propostas reais que você recebeu.`,
  };
  const correcao = corrigirArtigoEscala6x1(post);
  assert.ok(correcao, "correção deveria aplicar com a abertura real");
  assert.match(correcao.content, /^Um aviso de mudança/);
  assert.doesNotMatch(correcao.content, /com atribuição|Confira antes|Compare o custo/);
  assert.equal(corrigirArtigoEscala6x1({ ...post, content: correcao.content }), null);
});

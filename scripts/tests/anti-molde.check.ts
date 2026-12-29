import assert from "node:assert/strict";
import test from "node:test";
import {
  avisosDeTitulo,
  corrigirPalavrasTrocadas,
  errosDePalavraTrocada,
  estruturaBloqueante,
  fontesRealmenteUsadas,
  limparReferenciasSemRelacao,
  metaSemFormula,
  problemasDeMolde,
} from "../../src/lib/pipeline-core.ts";
import { corrigirArtigoSupermercado } from "../completar-fatos.ts";
import { corrigirAcentos } from "../../src/lib/seo-rules.ts";
import { AJUSTES_DADOS_FRACOS, precisaAjusteDados } from "../completar-fatos.ts";
import { normalizeFacts } from "../../src/lib/pipeline-core.ts";

const MOLDE = `Descubra como organizar tudo sem esforço.

## O que é o método?

Texto. É importante ressaltar que vale destacar o cenário desafiador.

## Como começar hoje?

Mais texto.

## Quanto guardar por mês?

| Faixa | Valor |
| --- | --- |
| A | R$ 100 |

## Perguntas frequentes

Respostas curtas. No fim das contas, você consegue, passo de cada vez.`;

test("problemasDeMolde: detecta fórmula, clichê, FAQ+tabela e subtítulos em pergunta", () => {
  const problemas = problemasDeMolde(
    "Como organizar as contas sem emocao",
    "Descubra o passo a passo completo",
    MOLDE,
  );
  assert.ok(problemas.some((p) => p.includes("resumo abre com fórmula")));
  assert.ok(problemas.some((p) => p.includes("clichê de IA")));
  assert.ok(problemas.some((p) => p.includes("molde completo")));
  assert.ok(problemas.some((p) => p.includes("acentuação")));
});

test("problemasDeMolde: artigo variado e acentuado passa limpo", () => {
  const texto = `O aluguel vence dia 10 e o salário cai dia 5: esse desencontro é o problema.

## O mês em que a fatura vence duas vezes

No exemplo fictício, as contas fixas somam R$ 1.150 e a reserva recebe R$ 320 no dia 6.

## Corte primeiro o que não dói

A assinatura esquecida sai antes do mercado.

## A conferência de sexta

Feche a semana conferindo o extrato por 15 minutos.

## O que muda no mês seguinte

O desencontro some quando o vencimento muda de dia.`;
  assert.deepEqual(
    problemasDeMolde(
      "Aluguel sozinho: o que conferir antes de assinar",
      "Some aluguel, condomínio e IPTU antes de assinar: o custo real passa do anúncio.",
      texto,
    ),
    [],
  );
});

test("título sem acento detectável: correção determinística resolve os casos conhecidos", () => {
  for (const titulo of [
    "Como renegociar divida do cartao com seguranca",
    "Reserva de emergencia sem emocao",
    "Orcamento com renda variavel e instavel",
    "Contas automaticas para dois salarios",
  ]) {
    const corrigido = corrigirAcentos(titulo);
    assert.deepEqual(avisosDeTitulo(corrigido), [], corrigido);
  }
});

test("ajuste de dados fracos: só age com marcador fraco e valida no trecho", () => {
  assert.deepEqual(Object.keys(AJUSTES_DADOS_FRACOS).sort(), [
    "como-consultar-o-cpf-de-graca-pelo-celular",
    "como-organizar-financas-sem-planilhas",
    "diferenca-reserva-emergencia-fundo-mes-fraco-pj",
    "dividas-caras-e-baratas-qual-credor-pagar-primeiro",
  ]);
  // Marcador fraco presente: precisa ajustar; já ajustado: nunca mais.
  assert.equal(
    precisaAjusteDados("como-organizar-financas-sem-planilhas", [
      { value: "5 a 6 por cento", label: "discalculia" },
    ]),
    true,
  );
  assert.equal(
    precisaAjusteDados("dividas-caras-e-baratas-qual-credor-pagar-primeiro", [
      { value: "300%", label: "rotativo" },
      { value: "130%", label: "parcelado" },
    ]),
    true,
  );
  for (const [slug, ajuste] of Object.entries(AJUSTES_DADOS_FRACOS)) {
    assert.equal(precisaAjusteDados(slug, ajuste.fatos), false, slug);
    // Os 3 dados precisam ser literais no texto do trecho enriquecido.
    const trecho =
      slug === "como-organizar-financas-sem-planilhas"
        ? "renda de R$ 2.800, contas fixas R$ 1.540, reserva R$ 420, conferência em 15 minutos"
        : "dívida de R$ 2.000 a 15% gera R$ 300; a 3% gera R$ 60; diferença de R$ 240";
    // Ajustes antigos eram dados de exemplo fictício: desde 27/12/2026
    // não validam mais como destaque (completador refaz com dados reais).
    assert.ok(normalizeFacts(ajuste.fatos, trecho).length < 3, slug);
  }
  assert.equal(precisaAjusteDados("outro-artigo", [{ value: "300%" }]), false);
});


const SEM_SUBTITULOS = `A fatura vence dia 10 e o salário cai dia 5.

No exemplo fictício, a família separa R$ 900 para o mercado. Isso significa que a lista precisa caber nesse teto.

No exemplo fictício, a troca de marca libera R$ 60. Isso significa que sobra para a reserva.

## Perguntas frequentes

Respostas curtas.`;

test("anti-molde 2.0: sem subtítulos no corpo é detectado e bloqueia", () => {
  const problemas = problemasDeMolde(
    "Como economizar no supermercado sem passar aperto",
    "Lista por refeição e teto semanal protegem a dispensa sem culpa.",
    SEM_SUBTITULOS,
    "Aprenda a economizar no supermercado com trocas inteligentes.",
  );
  assert.ok(problemas.some((p) => p.includes("sem subtítulos suficientes")), problemas.join("; "));
  assert.ok(problemas.some((p) => p.includes("descrição/meta abre com fórmula")));
  assert.ok(estruturaBloqueante(SEM_SUBTITULOS).length >= 1);
});

test("anti-molde 2.0: 4 a 6 h2 declarativos passa; pergunta demais não", () => {
  const bom = `Resposta direta primeiro.

## O teto da semana
Texto.
## A lista por refeição
Texto.
## Onde a troca de marca ajuda
Texto.
## O que conferir no caixa
Texto.`;
  assert.deepEqual(estruturaBloqueante(bom), []);
  const perguntas = bom.replace(/## .+/g, (h) => `${h}?`);
  assert.ok(estruturaBloqueante(perguntas).some((p) => p.includes("pergunta demais")));
});

test("palavra trocada: idosas semanais corrige para idas e o resto bloqueia", () => {
  const texto = "Complete com idosas semanais focadas em hortifrúti fresco.";
  const corrigido = corrigirPalavrasTrocadas(texto);
  assert.equal(corrigido.texto, "Complete com idas semanais focadas em hortifrúti fresco.");
  assert.deepEqual(errosDePalavraTrocada(corrigido.texto), []);
  assert.ok(errosDePalavraTrocada("Os idosos semanais da feira.").length >= 1);
  assert.ok(errosDePalavraTrocada("Guarde o dinheiro de de forma separada.").length >= 1);
  assert.deepEqual(errosDePalavraTrocada("As idosas da feira compram cedo."), []);
});

test("meta sem fórmula: troca pelo resumo limpo e nunca publica Aprenda/Descubra", () => {
  const r = metaSemFormula(
    "Aprenda a economizar no supermercado com trocas inteligentes e listas por refeição.",
    "Lista por refeição e teto semanal protegem a dispensa da família sem culpa.",
  );
  assert.equal(r.corrigiu, true);
  assert.ok(!/^(aprenda|descubra|confira)/i.test(r.meta));
  assert.deepEqual(metaSemFormula("Teto semanal e lista por refeição.", "x"), {
    meta: "Teto semanal e lista por refeição.",
    corrigiu: false,
  });
});

test("referências: só fonte comprovada ou citada; INSS/DAS fora de artigo de mercado", () => {
  const fontes = [
    { nome: "INSS — contribuição mensal de 2026", url: "https://www.gov.br/inss/tabela", trecho: "Microempreendedor R$ 1.621,00 5% R$ 81,05" },
    { nome: "INSS — acréscimos de ICMS e ISS no DAS do MEI", url: "https://www.gov.br/inss/das", trecho: "acréscimo de R$ 1 e R$ 5" },
    { nome: "Banco Central — juros médios do cartão rotativo (SGS 25477)", url: "https://api.bcb.gov.br/sgs25477", trecho: "taxa média foi de 15,19%." },
  ];
  const mercado = "## O teto da semana\n\nLista por refeição e troca de marca no mercado.";
  assert.deepEqual(fontesRealmenteUsadas(mercado, fontes), []);
  const cartao = "Segundo o Banco Central, a taxa média do rotativo foi de 15,19% ao mês.";
  assert.deepEqual(
    fontesRealmenteUsadas(cartao, fontes).map((f) => f.url),
    ["https://api.bcb.gov.br/sgs25477"],
  );
  // 28/12: comprovação do auditor sozinha não basta quando a fonte tem
  // valor literal e o texto não usa nenhum (INSS contribuição no artigo
  // do consignado); com o valor no texto, entra.
  assert.deepEqual(
    fontesRealmenteUsadas(mercado, fontes, ["https://www.gov.br/inss/tabela"]).map((f) => f.url),
    [],
  );
  assert.deepEqual(
    fontesRealmenteUsadas(
      "O MEI recolhe R$ 81,05 de contribuição ao INSS.",
      fontes,
      ["https://www.gov.br/inss/tabela"],
    ).map((f) => f.url),
    ["https://www.gov.br/inss/tabela"],
  );
});

test("correção do supermercado: idosas, meta e referências sem relação, idempotente", () => {
  const post = {
    slug: "como-economizar-no-supermercado",
    excerpt: "Lista por refeição e teto semanal protegem a dispensa.",
    meta_description: "Aprenda a economizar no supermercado com trocas inteligentes.",
    content: `## O teto da semana\n\nComplete com idosas semanais focadas em hortifrúti fresco.\n\n**Referências oficiais consultadas em 21/12/2026:**\n\n- [INSS — contribuição mensal de 2026](https://www.gov.br/inss/tabela)\n- [INSS — acréscimos de ICMS e ISS no DAS do MEI](https://www.gov.br/inss/das)`,
  };
  const correcao = corrigirArtigoSupermercado(post);
  assert.ok(correcao);
  assert.ok(correcao.content.includes("idas semanais"));
  assert.ok(!correcao.content.includes("idosas"));
  assert.ok(!correcao.content.includes("Referências oficiais"));
  assert.ok(!/^aprenda/i.test(correcao.meta_description));
  // Idempotente: corrigido não é tocado de novo; outro slug nunca é tocado.
  assert.equal(
    corrigirArtigoSupermercado({ ...post, content: correcao.content, meta_description: correcao.meta_description }),
    null,
  );
  assert.equal(corrigirArtigoSupermercado({ ...post, slug: "outro-artigo" }), null);
  const limpo = limparReferenciasSemRelacao(
    "O INSS recolhe a contribuição.\n\n**Referências oficiais consultadas em 21/12/2026:**\n\n- [INSS — contribuição mensal de 2026](https://www.gov.br/inss/tabela)",
  );
  assert.deepEqual(limpo.removidas, []);
});

test("metaSemFormula: isca no meio/fim sai, frase informativa fica (26/12/2026)", () => {
  const r = metaSemFormula(
    "O primeiro salário caiu na conta? Descubra como organizar suas finanças. Clique e confira!",
    "resumo",
  );
  assert.equal(r.corrigiu, true);
  assert.doesNotMatch(r.meta, /descubra|clique/i);
  assert.match(r.meta, /primeiro salário/);
  const ok = metaSemFormula(
    "Sim: quem retira pró-labore recolhe INSS. Veja quanto custa nas alíquotas de 11% e 20%, quando o MEI basta e como emitir a guia.",
    "resumo",
  );
  assert.equal(ok.corrigiu, false);
});

test("problemasDeMolde: título longo e meta com isca viram aviso de busca", () => {
  const problemas = problemasDeMolde(
    "Cuidados com idosos e renda variável: proteção financeira para famílias brasileiras",
    "Resumo limpo.",
    "## Um\n\nTexto.\n\n## Dois\n\nTexto.\n\n## Três\n\nTexto.\n\n## Quatro\n\nTexto.",
    "Descubra o passo a passo completo para cuidar dos pais idosos sem culpa. Clique e confira!",
  );
  assert.ok(problemas.some((x) => x.includes("título longo")));
  assert.ok(problemas.some((x) => x.includes("isca de clique")));
});

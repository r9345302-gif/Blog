import assert from "node:assert/strict";
import test from "node:test";
import { avisosDeTitulo, problemasDeMolde } from "../../src/lib/pipeline-core.ts";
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

A assinatura esquecida sai antes do mercado. Feche a semana conferindo o extrato por 15 minutos.`;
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
    "como-organizar-financas-sem-planilhas",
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
    assert.equal(normalizeFacts(ajuste.fatos, trecho).length, 3, slug);
  }
  assert.equal(precisaAjusteDados("outro-artigo", [{ value: "300%" }]), false);
});

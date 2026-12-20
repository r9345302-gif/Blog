import assert from "node:assert/strict";
import test from "node:test";
import { avisosDeTitulo, problemasDeMolde } from "../../src/lib/pipeline-core.ts";
import { corrigirAcentos } from "../../src/lib/seo-rules.ts";
import { aplicarEnriquecimento, ENRIQUECIMENTOS } from "../enriquecer-fracos.ts";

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

test("enriquecimento: 8 artigos, trecho com exemplo declarado e conta presente", () => {
  assert.equal(ENRIQUECIMENTOS.length, 8);
  assert.equal(new Set(ENRIQUECIMENTOS.map((e) => e.slug)).size, 8);
  for (const item of ENRIQUECIMENTOS) {
    assert.match(item.trecho, /exemplo fictício/i, item.slug);
    assert.ok((item.trecho.match(/R\$ [\d.]+/g) ?? []).length >= 3, item.slug);
    assert.ok(!/^\s*(descubra|aprenda|confira|veja como)/i.test(item.excerpt), item.slug);
    assert.deepEqual(avisosDeTitulo(corrigirAcentos(item.secao)), [], item.secao);
  }
});

test("aplicarEnriquecimento: insere antes da última seção e é idempotente", () => {
  const item = ENRIQUECIMENTOS[0]!;
  const original = "Abertura.\n\n## Primeira parte\n\nTexto.\n\n## Fechamento\n\nFim.";
  const uma = aplicarEnriquecimento(original, item);
  assert.equal(uma.aplicado, true);
  assert.ok(uma.content.indexOf(item.secao) < uma.content.indexOf("## Fechamento"));
  const duas = aplicarEnriquecimento(uma.content, item);
  assert.equal(duas.aplicado, false);
  assert.equal(duas.content, uma.content);
});

test("enriquecimento: aritmética dos exemplos confere", () => {
  const porSlug = new Map(ENRIQUECIMENTOS.map((e) => [e.slug, e.trecho]));
  // sem planilhas: 1540 + 840 + 420 = 2800
  assert.equal(1540 + 840 + 420, 2800);
  assert.match(porSlug.get("como-organizar-financas-sem-planilhas")!, /R\$ 2\.800/);
  // RPG: 75 x 4 = 300
  assert.match(porSlug.get("orcamento-estilo-rpg")!, /R\$ 300/);
  // renda variável: média de 2400/3600/1800 = 2600
  assert.equal((2400 + 3600 + 1800) / 3, 2600);
  // automáticas: 3200 - 1150 - 320 = 1730; 900 + 830 = 1730
  assert.equal(3200 - 1150 - 320, 900 + 830);
  // casar: 18000/12 = 1500; 18000/8 = 2250; margem 10% = 1800
  assert.equal(18000 / 12, 1500);
  assert.equal(18000 / 8, 2250);
  // aluguel: 1400 + 380 + 120 = 1900; 1900/4500 ≈ 42%
  assert.equal(1400 + 380 + 120, 1900);
  assert.equal(Math.round((1900 / 4500) * 100), 42);
  // sem emoção: 1800 + 600 + 600 = 3000; 600 x 6 = 3600
  assert.equal(1800 + 600 + 600, 3000);
  // dívidas: 2000 x 15% = 300; 2000 x 3% = 60; diferença 240
  assert.equal(2000 * 0.15 - 2000 * 0.03, 240);
});

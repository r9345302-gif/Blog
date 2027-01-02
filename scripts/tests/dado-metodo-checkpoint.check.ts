/**
 * Etapa 2 (02/01/2027): dado de destaque de método + Checkpoint visível.
 * Redação real lida ao vivo em 01/01/2027:
 * - teto da parcela: "30 vezes / 7 dias / 4 etapas" (método atribuído ao
 *   Banco Central e multiplicador genérico de proposta);
 * - aluguel proporcional: "1 conversa / 3 meses revisão trimestral /
 *   4 etapas do método prático";
 * - abono salarial: callout "> Checkpoint O dinheiro do abono não cai..."
 *   sem negrito e sem dois pontos (o prompt sugeria "**Checkpoint**").
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  errosMecanicos,
  extrairFatosDoTexto,
  normalizeFacts,
  problemaDoFato,
  sanearConteudo,
} from "../../src/lib/pipeline-core.ts";
import { limparResiduoIngles } from "../../src/lib/seo-rules.ts";
import { buildRadar } from "../../src/lib/operacao.ts";

const TETO =
  "Propostas exibem parcelas tentadoras em trinta vezes que escondem juros abusivos e tarifas embutidas. O Código de Defesa do Consumidor garante 7 dias para arrependimento em contratações fora do estabelecimento. Segundo o Banco Central, o método em quatro etapas inclui planejamento, registro, agrupamento e avaliação para identificar o impacto real de qualquer encargo.";

const ALUGUEL =
  "Para organizar a rotina financeira a dois com eficiência, o método prático consiste em seguir 4 etapas fundamentais descritas no roteiro, realizar apenas 1 conversa mensal rápida para recalcular os valores e manter a revisão das porcentagens a cada 3 meses. Estabeleça uma revisão trimestral ou semestral dos ganhos líquidos para recalcular as porcentagens de aluguel e despesas.";

test("dado de método reprova: etapas/conversa/revisão/vezes genérico", () => {
  assert.match(
    problemaDoFato(
      { value: "4 etapas", label: "Segundo o Banco Central, o método em quatro etapas inclui planejamento, registro" },
      TETO,
    ),
    /método/,
  );
  assert.match(
    problemaDoFato(
      { value: "30 vezes", label: "Prazo em que propostas exibem parcelas tentadoras escondendo juros abusivos" },
      TETO,
    ),
    /multiplicador genérico/,
  );
  assert.match(
    problemaDoFato({ value: "1 conversa", label: "Frequência mensal para recalcular valores" }, ALUGUEL),
    /método/,
  );
  assert.match(
    problemaDoFato({ value: "3 meses", label: "Prazo para revisão trimestral das porcentagens" }, ALUGUEL),
    /método/,
  );
  assert.match(
    problemaDoFato({ value: "4 etapas", label: "Passos do método prático para organizar a rotina" }, ALUGUEL),
    /método/,
  );
});

test("dado real passa: prazo legal e vezes com regra", () => {
  assert.equal(
    problemaDoFato(
      { value: "7 dias", label: "Prazo garantido pelo Código de Defesa do Consumidor para arrependimento em contratações" },
      TETO,
    ),
    "",
  );
  const regra =
    "O teto do benefício é de 2 vezes o salário mínimo vigente, conforme a regra do programa para quem recebe o piso.";
  assert.equal(
    problemaDoFato({ value: "2 vezes", label: "Teto do benefício em salários mínimos pela regra do programa" }, regra),
    "",
  );
});

test("normalizeFacts e extração determinística não fecham com método", () => {
  const fatos = normalizeFacts(
    [
      { value: "30 vezes", label: "Prazo em que propostas exibem parcelas tentadoras escondendo juros abusivos" },
      { value: "7 dias", label: "Prazo garantido pelo Código de Defesa do Consumidor para arrependimento em contratações" },
      { value: "4 etapas", label: "Segundo o Banco Central, o método em quatro etapas inclui planejamento, registro" },
    ],
    TETO,
  );
  assert.deepEqual(fatos.map((f) => f.value), ["7 dias"]);
  const extraidos = extrairFatosDoTexto(ALUGUEL, []);
  assert.ok(!extraidos.some((f) => /etapas|conversa/.test(f.value)), JSON.stringify(extraidos));
});

test("Checkpoint sem dois pontos: limpa, detecta e saneia", () => {
  const corpo =
    "> Checkpoint O dinheiro do abono não cai automaticamente na sua conta se houver divergência ou erro nos dados enviados pela empresa.";
  assert.equal(
    limparResiduoIngles(corpo),
    "> **Atenção:** O dinheiro do abono não cai automaticamente na sua conta se houver divergência ou erro nos dados enviados pela empresa.",
  );
  assert.ok(errosMecanicos("Abono salarial 2027", "Resumo", corpo).some((e) => e.includes("Checkpoint")));
  const saneado = sanearConteudo({
    title: "Abono salarial 2027",
    excerpt: "Resumo",
    meta_description: "Meta",
    content: corpo,
    hero_facts: [],
  });
  assert.doesNotMatch(JSON.stringify(saneado.campos), /Checkpoint/);
  // Formas antigas continuam limpas; português legítimo intacto.
  assert.match(limparResiduoIngles("> **Checkpoint**: Confira o extrato."), /\*\*Atenção:\*\*/);
  assert.equal(
    limparResiduoIngles("> **Atenção:** Confira o extrato na Carteira de Trabalho Digital."),
    "> **Atenção:** Confira o extrato na Carteira de Trabalho Digital.",
  );
});

test("radar enxerga dado de método e resíduo no estoque", () => {
  const radar = buildRadar({
    now: new Date("2027-01-02T12:00:00Z"),
    posts: [
      {
        slug: "aluguel-proporcional-versus-conta-conjunta",
        status: "published",
        created_at: "2026-12-30T12:00:00Z",
        cover_url: "https://pautablog.com.br/capas-local/x.webp",
        hero_facts: [
          { value: "1 conversa", label: "Frequência mensal para recalcular valores" },
          { value: "3 meses", label: "Prazo para revisão trimestral das porcentagens" },
          { value: "4 etapas", label: "Passos do método prático para organizar a rotina" },
        ],
        meta_description: "Meta longa o bastante para não cair no item de descrição curta do radar editorial.",
        excerpt: "Resumo",
      },
    ],
    jobs: [],
    aiToday: [],
    niches: [],
  });
  assert.ok(radar.some((i) => i.title === "Dado de destaque de método publicado"));
});

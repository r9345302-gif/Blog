/**
 * Regressão dos defeitos de 28/12/2026 (lidos em 29/12), redação real:
 * - Títulos "Diferenca entre reserva..." e "Como consultar o CPF de graca...",
 *   meta "Conheca a diferenca exata...": cedilha fora do dicionário e sem
 *   família no detector de suspeitas.
 * - Dado "30 dias / Prazo adicional pedido pelo cliente para pagar a fatura"
 *   da cena narrativa de abertura, sem marcador imagine/exemplo.
 * - Rótulo "Tempo necessário para realizar o processo (Text excerpt)" e
 *   "Checkpoint:" no corpo do artigo do CPF.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  corrigirAcentos,
  errosMecanicos,
  fraseDeCenaNarrativa,
  normalizeFacts,
  problemaDoFato,
  problemasDeAcentoMeta,
} from "../../src/lib/pipeline-core.ts";
import { palavrasSuspeitasSemAcento } from "../../src/lib/seo-rules.ts";
import { AJUSTES_DADOS_FRACOS, precisaAjusteDados } from "../completar-fatos.ts";

const CORPO_RESERVA =
  "Um boleto do aluguel venceu hoje e o único cliente grande do mês pediu trinta dias a mais para pagar a fatura. Na correria, você mexe no dinheiro guardado para imprevistos de saúde e paga a conta da casa, deixando o caixa zerado.\n\n" +
  "Segundo dados oficiais do Banco Central com a meta da taxa Selic em 13,75% ao ano, recorrer ao crédito custa caro. Reserve de 3 a 6 meses do seu custo de vida em aplicação de resgate imediato. O objetivo é mostrar a diferença exata entre esses dois bolsos e como gerenciar cada um sem sufoco.";

const CORPO_CPF =
  "A pontuação funciona como uma nota de 0 a 1000 que mede o seu histórico de pagamento ao longo do tempo. A empresa credora tem o prazo legal de até 5 dias úteis para retirar o nome dos órgãos de proteção após a confirmação do pagamento. O processo leva menos de 5 minutos quando você utiliza as credenciais corretas e evita intermediários desnecessários.";

test("cedilha: diferenca/graca/conheca corrigem e família -ença detecta desconhecida", () => {
  assert.equal(
    corrigirAcentos("Diferenca entre reserva de emergência"),
    "Diferença entre reserva de emergência",
  );
  assert.equal(
    corrigirAcentos("Como consultar o CPF de graca pela internet"),
    "Como consultar o CPF de graça pela internet",
  );
  assert.equal(corrigirAcentos("Conheca a diferenca exata"), "Conheça a diferença exata");
  assert.deepEqual(palavrasSuspeitasSemAcento("a recompenca de quitar"), ["recompenca"]);
  assert.ok(problemasDeAcentoMeta("", "Conheca a diferenca exata").length > 0);
  assert.equal(problemasDeAcentoMeta("", corrigirAcentos("Conheca a diferenca exata")).length, 0);
});

test("cena narrativa sem marcador não vira dado de destaque", () => {
  assert.equal(
    fraseDeCenaNarrativa(
      "Um boleto do aluguel venceu hoje e o único cliente grande do mês pediu trinta dias a mais para pagar a fatura",
    ),
    true,
  );
  assert.ok(
    problemaDoFato(
      { value: "30 dias", label: "Prazo adicional pedido pelo cliente para pagar a fatura" },
      CORPO_RESERVA,
    ),
  );
  // Dado sustentado com atribuição/regra na mesma abertura passa.
  assert.equal(
    problemaDoFato(
      { value: "13,75%", label: "Meta da taxa Selic definida pelo Copom ao ano" },
      CORPO_RESERVA,
    ),
    "",
  );
  assert.equal(
    problemaDoFato(
      { value: "3 a 6 meses", label: "Período de cobertura do custo de vida familiar para emergências reais" },
      CORPO_RESERVA,
    ),
    "",
  );
});

test("resíduo (Text excerpt) reprova no rótulo e Checkpoint no corpo", () => {
  assert.ok(
    problemaDoFato(
      { value: "menos de 5 minutos", label: "Tempo necessário para realizar o processo (Text excerpt)" },
      CORPO_CPF,
    ),
  );
  assert.ok(errosMecanicos("Título", "", "Checkpoint: nunca utilize computadores públicos.").length);
  assert.ok(errosMecanicos("Título", "", "Tempo do processo (Text excerpt) aqui.").length);
});

test("ajustes determinísticos dos dois artigos validam 3 dados no texto real", () => {
  for (const slug of [
    "diferenca-reserva-emergencia-fundo-mes-fraco-pj",
    "como-consultar-o-cpf-de-graca-pelo-celular",
  ]) {
    const ajuste = AJUSTES_DADOS_FRACOS[slug]!;
    const corpo = slug.startsWith("diferenca") ? CORPO_RESERVA : CORPO_CPF;
    assert.equal(normalizeFacts(ajuste.fatos, corpo).length, 3, slug);
  }
  assert.equal(
    precisaAjusteDados("como-consultar-o-cpf-de-graca-pelo-celular", [
      { value: "menos de 5 minutos", label: "Tempo necessário para realizar o processo (Text excerpt)" },
    ]),
    true,
  );
  assert.equal(
    precisaAjusteDados(
      "como-consultar-o-cpf-de-graca-pelo-celular",
      AJUSTES_DADOS_FRACOS["como-consultar-o-cpf-de-graca-pelo-celular"]!.fatos,
    ),
    false,
  );
});

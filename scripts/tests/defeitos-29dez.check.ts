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
  limparResiduoFatos,
  limparResiduoIngles,
  normalizeFacts,
  problemaDoFato,
  problemasDeAcentoMeta,
  sanearConteudo,
} from "../../src/lib/pipeline-core.ts";
import { buildRadar } from "../../src/lib/operacao.ts";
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

test("30/12: limpeza genérica alcança hero_facts e Checkpoint no meio do parágrafo", () => {
  // Redação real ao vivo em 30/12/2026 (a manutenção de 29/12 não limpou:
  // o passe não tocava hero_facts e o regex exigia início de linha).
  const rotulo = "Tempo necessário para realizar o processo (Text excerpt)";
  assert.equal(limparResiduoIngles(rotulo), "Tempo necessário para realizar o processo");
  const fatos = limparResiduoFatos([
    { value: "0 a 1000", label: "Escala numérica utilizada para medir a pontuação de crédito" },
    { value: "5 dias úteis", label: "Prazo legal para retirada do nome após a quitação do débito" },
    { value: "menos de 5 minutos", label: rotulo },
  ]);
  assert.equal(normalizeFacts(fatos, CORPO_CPF).length, 3);
  const corpo =
    "Navegue até a aba de consultas de débitos para visualizar o relatório completo. Checkpoint : Nunca utilize computadores públicos ou redes de internet sem fio desconhecidas para consultar documentos pessoais.";
  assert.ok(errosMecanicos("Título", "", corpo).some((e) => e.includes("Checkpoint")));
  assert.equal(
    limparResiduoIngles(corpo),
    "Navegue até a aba de consultas de débitos para visualizar o relatório completo. Atenção: Nunca utilize computadores públicos ou redes de internet sem fio desconhecidas para consultar documentos pessoais.",
  );
  // Formato real do callout publicado (30/12, lido ao vivo): negrito antes
  // dos dois pontos escapava do regex e o leitor via "Checkpoint :".
  assert.equal(
    limparResiduoIngles("> **Checkpoint**: Nunca utilize computadores públicos."),
    "> **Atenção:** Nunca utilize computadores públicos.",
  );
  // Saneamento (geração/reprocesso) limpa na origem, incl. destaques.
  const saneado = sanearConteudo({
    title: "Como consultar o CPF de graça pelo celular",
    excerpt: "Resumo limpo do artigo sobre consulta de CPF pelo celular.",
    meta_description: "Meta limpa do artigo sobre consulta de CPF pelo celular hoje.",
    content: `${CORPO_CPF}\n\n${corpo}`,
    hero_facts: [{ value: "menos de 5 minutos", label: rotulo }],
  });
  assert.doesNotMatch(JSON.stringify(saneado.campos), /Text excerpt|Checkpoint/);
  // Radar enxerga o resíduo mesmo com 3 destaques contados.
  const radar = buildRadar({
    now: new Date("2026-12-30T12:00:00Z"),
    posts: [
      {
        slug: "como-consultar-o-cpf-de-graca-pelo-celular",
        status: "published",
        created_at: "2026-12-28T12:00:00Z",
        cover_url: "https://pautablog.com.br/capas-local/cpf.webp",
        hero_facts: fatos.map((f, i) => (i === 2 ? { ...f, label: rotulo } : f)),
        meta_description: "Meta com tamanho suficiente para não cair no item de descrição curta do radar editorial.",
      },
    ],
    jobs: [],
    aiToday: [],
    niches: [],
  });
  assert.ok(radar.some((i) => i.title.includes("Resíduo de bastidor")));
  // Legítimo não é mutilado: inglês comum sem placeholder fica.
  assert.equal(
    limparResiduoIngles("O aplicativo de cashback devolve parte do valor da compra."),
    "O aplicativo de cashback devolve parte do valor da compra.",
  );
});

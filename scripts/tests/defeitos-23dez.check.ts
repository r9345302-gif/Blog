/**
 * Regressão dos defeitos publicados em 2026-12-23 (artigo da escala 6x1,
 * item 1 do cluster da virada; Augusto: "corrija para nunca mais se
 * repetir o mesmo erro nas postagens"). Fixtures com a redação real:
 * - "com atribuição" vazado do briefing da pauta para o texto publicado.
 * - Avisos fora de tema: DAS/salário mínimo e dívida/juros (este disparado
 *   por "cartão de ponto") num artigo de escala de trabalho.
 * - EC 141/2026 e decisão do STF citados sem seção de fontes.
 * - Exemplo fictício R$ 1.621 ÷ 220/210 sem mostrar R$ 7,37 → R$ 7,72.
 * Cada teste falharia se o defeito voltasse: as travas são determinísticas
 * e bloqueantes em finishPost/reprocessamento, não só pedido no prompt.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  avisosForaDeTema,
  citacaoLegalSemFontes,
  errosMecanicos,
  exemploSemConta,
  frasesDeBastidor,
  sanearConteudo,
} from "../../src/lib/pipeline-core.ts";
import { corrigirArtigoEscala6x1 } from "../completar-fatos.ts";

const FRASE_VAZADA =
  "Os dias de trabalho podem chegar a até 8 horas e 24 minutos durante o período de adaptação das empresas, conforme decisão do Supremo Tribunal Federal de 15 de dezembro de 2026, com atribuição.";

const AVISO_DAS =
  "> **Confira antes de pagar:** valores de DAS e de salário mínimo mudam com o tempo. Consulte a tabela oficial vigente no mês do pagamento em vez de usar um valor citado em artigo.";
const AVISO_DIVIDA =
  "> **Compare o custo total:** taxas de juros variam por banco, perfil e momento. Antes de trocar uma dívida, compare o custo efetivo total das propostas reais que você recebeu.";

const CORPO_ESCALA = `A adaptação exige que o trabalhador acompanhe de perto o cartão de ponto e não aceite acordos verbais informais.

Em um exemplo fictício com um salário de R$ 1.621,00, a divisão anterior por 220 resultava em um valor hora menor do que a divisão atual por 210.

${FRASE_VAZADA}

${AVISO_DAS}

${AVISO_DIVIDA}`;

test("frase de bastidor do briefing reprova (com atribuição e afins)", () => {
  assert.ok(frasesDeBastidor(FRASE_VAZADA).length >= 1);
  for (const frase of [
    "Risco editorial: regras variam.",
    "Ângulo aprovado: desde 16/12 são 42h.",
    "Título aprovado — use exatamente este.",
    "Links internos obrigatórios, distribuídos no texto:",
    "conforme o briefing da pauta",
  ])
    assert.ok(frasesDeBastidor(frase).length >= 1, frase);
  // Atribuição legítima nomeando a fonte não reprova.
  assert.equal(
    frasesDeBastidor("Segundo o STF, a jornada passa a 42 horas semanais.").length,
    0,
  );
  // E entra no gate mecânico que reescreve/segura a publicação.
  assert.ok(
    errosMecanicos("Escala 6x1 acabou?", "", `Abertura limpa.\n\n${FRASE_VAZADA}`).some(
      (e) => e.includes("bastidor"),
    ),
  );
});

test("aviso fora de tema reprova: cartão de ponto não é dívida, salário não é DAS", () => {
  const erros = avisosForaDeTema(CORPO_ESCALA);
  assert.ok(erros.some((e) => e.includes("fora de tema")), erros.join(" | "));
  assert.ok(erros.some((e) => e.includes("empilhados")), erros.join(" | "));
  // Aviso do tema certo, sozinho, passa.
  const ok = `O DAS do MEI vence dia 20 e a guia muda com o salário mínimo.\n\n> **Confira antes de pagar:** o valor do DAS do MEI muda com o salário mínimo e com os acréscimos de ICMS/ISS. Consulte a guia oficial vigente no mês do pagamento em vez de usar um valor citado em artigo.`;
  assert.equal(avisosForaDeTema(ok).length, 0, avisosForaDeTema(ok).join(" | "));
});

test("saneamento não gera aviso fora de tema nem empilha avisos", () => {
  const escala = sanearConteudo({
    title: "Escala 6x1 acabou: o que conferir?",
    excerpt: "Jornada de 42 horas e dois descansos.",
    meta_description: "Jornada de 42 horas e dois descansos.",
    content:
      "Acompanhe o cartão de ponto e confira o salário mínimo no holerite.\n\n## Escala nova\n\nDois descansos por semana.",
  });
  assert.doesNotMatch(escala.campos.content, /Confira antes de pagar|Compare o custo total/);

  const divida = sanearConteudo({
    title: "Trocar a dívida do cartão?",
    excerpt: "Compare o custo total.",
    meta_description: "Compare o custo total.",
    content:
      "A fatura do cartão de crédito cobra juros do rotativo. O DAS do MEI também vence este mês.",
  });
  const avisos = divida.campos.content.match(/^> \*\*/gm) ?? [];
  assert.equal(avisos.length, 1, divida.campos.content);
});

test("lei/EC/STF citado sem fontes reprova; com fontes oficiais passa", () => {
  assert.ok(citacaoLegalSemFontes(CORPO_ESCALA).length >= 1);
  assert.ok(
    citacaoLegalSemFontes("A Lei 12.886/2013 proíbe pedir material coletivo.").length >= 1,
  );
  const comFontes = `${CORPO_ESCALA}\n\n**Fontes consultadas:** [Planalto — EC 141/2026](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc141.htm)`;
  assert.equal(citacaoLegalSemFontes(comFontes).length, 0);
  // Link interno não conta como fonte.
  const soInterno = `${CORPO_ESCALA}\n\n**Fontes consultadas:** [primeiro salário](/post/primeiro-salario-como-organizar/)`;
  assert.ok(citacaoLegalSemFontes(soInterno).length >= 1);
  // Sem citação legal, sem exigência.
  assert.equal(citacaoLegalSemFontes("Guarde cem reais por mês.").length, 0);
});

test("exemplo com divisão sem resultado reprova; com a conta passa", () => {
  assert.ok(exemploSemConta(CORPO_ESCALA).length >= 1);
  const comConta =
    "Em um exemplo fictício com salário de R$ 1.621,00, a conta é: R$ 1.621,00 ÷ 220 = R$ 7,37 por hora; R$ 1.621,00 ÷ 210 = R$ 7,72 por hora.";
  assert.equal(exemploSemConta(comConta).length, 0, exemploSemConta(comConta).join(" | "));
});

test("correção do artigo publicado: limpa os 4 defeitos e é idempotente", () => {
  const post = {
    slug: "escala-6x1-acabou-o-que-conferir",
    title: "Escala 6x1 acabou: o que conferir na escala e no holerite?",
    excerpt: "Jornada de 42 horas.",
    content: `Desde 16 de dezembro de 2026, a jornada máxima passou a ser de 42 horas semanais, conforme estabelecido pela EC 141/2026.\n\n${CORPO_ESCALA}`,
  };
  const correcao = corrigirArtigoEscala6x1(post);
  assert.ok(correcao, "correção deveria aplicar");
  assert.doesNotMatch(correcao.content, /com atribuição/);
  assert.doesNotMatch(correcao.content, /Confira antes de pagar|Compare o custo total/);
  assert.match(correcao.content, /R\$ 7,37/);
  assert.match(correcao.content, /R\$ 7,72/);
  assert.match(correcao.content, /Fontes consultadas/);
  assert.match(correcao.content, /planalto\.gov\.br/);
  assert.match(correcao.content, /noticias\.stf\.jus\.br/);
  assert.equal(frasesDeBastidor(correcao.content).length, 0);
  assert.equal(avisosForaDeTema(correcao.content).length, 0);
  assert.equal(citacaoLegalSemFontes(correcao.content).length, 0);
  assert.equal(exemploSemConta(correcao.content).length, 0);
  // Idempotente: corrigido, nunca mais toca.
  assert.equal(
    corrigirArtigoEscala6x1({ ...post, content: correcao.content }),
    null,
  );
  // Outro slug não é tocado.
  assert.equal(corrigirArtigoEscala6x1({ ...post, slug: "outro-artigo" }), null);
});

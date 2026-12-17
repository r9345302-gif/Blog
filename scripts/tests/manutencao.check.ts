import assert from "node:assert/strict";
import test from "node:test";
import { sanearPendente } from "../manutencao-capas.ts";

const base = (content: string) => ({
  title: "Título do artigo",
  excerpt: "Resumo do artigo.",
  meta_description: "Descrição do artigo.",
  content,
  hero_facts: [{ label: "Destaque", value: "80% dos adultos com TDAH" }],
});

test("saneamento remove estatística sem fonte e destaque numérico", () => {
  const r = sanearPendente(
    "como-organizar-as-contas-tdah",
    base("Muita gente se organiza no papel. Cerca de 80% dos adultos com TDAH relatam dificuldade com contas. Comece pelo básico."),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /80\s*%/);
  assert.match(r.campos.content, /muitas pessoas adultas com TDAH/);
  assert.doesNotMatch(JSON.stringify(r.campos.hero_facts), /80\s*%/);
  assert.ok(r.alteracoes.length > 0);
});

test("saneamento tira taxas específicas e deixa aviso", () => {
  const r = sanearPendente(
    "guardar-cem-reais-reserva-de-emergencia",
    base("Com a Selic a 14,25% ao ano, a poupança rende 0,5% ao mês. Um CDB de 100% do CDI pode ser uma opção com liquidez."),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /14,25|0,5%|100% do CDI/);
  assert.match(r.campos.content, /Taxas mudam/);
});

test("saneamento marca exemplo do casal como fictício e remove bloqueio judicial", () => {
  const r = sanearPendente(
    "conta-conjunta-ou-separada-casamento",
    base("Quem ganha R$ 1.500 entra com 60% das contas. Em caso de dívida, pode haver bloqueio judicial da conta conjunta. Conversem antes."),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /bloqueio judicial/i);
  assert.match(r.campos.content, /Exemplo fictício/);
  assert.match(r.campos.content, /R\$ 1\.500/);
});

test("saneamento remove valores DAS/salário mínimo e afirmação de saúde", () => {
  const pj = sanearPendente(
    "dinheiro-que-sobra-alta-faturamento-pj",
    base("O DAS do MEI fica em R$ 86,05 neste ano. O salário mínimo de R$ 1.621 serve de referência. Separe o imposto todo mês."),
  );
  assert.equal(pj.residuos.length, 0);
  assert.doesNotMatch(pj.campos.content, /86,05|1\.621/);
  assert.match(pj.campos.content, /Confira antes de pagar/);

  const saude = sanearPendente(
    "conversas-dificeis-dinheiro-saude-casal",
    base("Falar de dinheiro pode elevar a pressão arterial do casal. Escolham um horário calmo para conversar."),
  );
  assert.equal(saude.residuos.length, 0);
  assert.doesNotMatch(saude.campos.content, /pressão arterial/i);
  assert.match(saude.campos.content, /horário calmo/);
});

test("saneamento sem afirmação específica registra o motivo e não inventa alteração", () => {
  const r = sanearPendente(
    "formalizar-reajuste-salarial-email-rh",
    base("Escreva um e-mail curto para o RH pedindo a formalização do reajuste combinado. Guarde a resposta por escrito."),
  );
  assert.equal(r.residuos.length, 0);
  assert.match(r.alteracoes.join(" "), /auditoria factual indisponível/);
});

test("saneamento pega redação real: cem por cento do CDI por extenso", () => {
  const r = sanearPendente(
    "guardar-cem-reais-reserva-de-emergencia",
    base(
      "Considere o exemplo de uma conta digital gratuita que rende cem por cento do CDI de forma automática. A poupança rende menos do que contas digitais gratuitas que oferecem liquidez diária e rendem cem por cento do CDI.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /cem por cento do CDI/i);
});

test("saneamento pega redação real: bloqueio de valores em conta conjunta", () => {
  const r = sanearPendente(
    "conta-conjunta-ou-separada-casamento",
    base(
      "### A conta conjunta pode ser bloqueada se um dos dois tiver dívidas?\nSim, a justiça pode determinar o bloqueio de valores em contas conjuntas se um dos titulares sofrer execução de dívidas. O saldo total da conta corre o risco de indisponibilidade até que a origem dos recursos seja comprovada por via judicial. Conversem antes de abrir.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /bloqueio de valores|indisponibilidade|execução de dívidas/i);
  assert.match(r.campos.content, /Conversem antes/);
});

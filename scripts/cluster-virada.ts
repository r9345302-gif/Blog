/**
 * Gancho temporário do cluster da virada (pauta aprovada pelo Augusto em
 * 2026-12-23; arquivo da pauta: workspace/proactivity/cluster-virada-2027.md).
 *
 * Mesmo motor do cluster de dívidas (prepararCluster): registra UM item por
 * vez, na ordem aprovada, um por janela da cadência (9h/15h Brasília,
 * horário variável), destrava em 2 tentativas sem publicar incompleto.
 * Os itens 5 (bets) e 8 (dívida em casal) do cluster de dívidas seguem
 * pendentes reprocessando fora da sequência e não bloqueiam esta fila.
 * Fatos conferidos em 2026-12-23 contra fontes públicas; número sem fonte
 * oficial no catálogo só entra com atribuição no texto, nunca como fato
 * solto — a auditoria continua mandando.
 *
 * Remoção (quando os 8 publicarem, o log avisa): apagar este arquivo, a
 * chamada em scripts/generate.ts e scripts/tests/cluster-virada.check.ts.
 */
import {
  prepararCluster,
  type ClusterConfig,
  type ClusterEstado,
  type ClusterItem,
} from "./cluster-dividas.ts";

const instrucaoTitulo = (titulo: string) =>
  `TÍTULO APROVADO — use exatamente "${titulo}" como título do artigo (campo title do rascunho e dos metadados de SEO), sem reescrever, encurtar nem trocar a pergunta prática.`;

export const CLUSTER_VIRADA: ClusterItem[] = [
  {
    ordem: 1,
    titulo: "Escala 6x1 acabou: o que conferir na sua escala e no holerite?",
    nichoSlug: "primeiros-passos",
    nichoNome: "Primeiros passos",
    angulo: `${instrucaoTitulo("Escala 6x1 acabou: o que conferir na sua escala e no holerite?")}
Ângulo aprovado: desde 16/12/2026 são no máximo 42h semanais e dois descansos remunerados, sem corte de salário (EC 141/2026, com atribuição); divisor do salário-hora cai de 220 para 210; dias de até 8h24 na transição conforme decisão do STF de 15/12/2026, com atribuição. Checklist prático: escala nova, folgas, hora extra e o que fazer se a empresa não ajustou.
Links internos obrigatórios, distribuídos no texto: [primeiro salário: como organizar](/post/primeiro-salario-como-organizar/), [segunda parcela do 13º](/post/segunda-parcela-13-salario-o-que-fazer/).
Risco editorial: regras de transição e categorias específicas variam; citar EC 141/2026 e a decisão do STF com atribuição, sem prometer resultado de reclamação trabalhista.`,
  },
  {
    ordem: 2,
    titulo: "Salário mínimo de 2027 é R$ 1.743: quando cai e o que sobe junto?",
    nichoSlug: "primeiros-passos",
    nichoNome: "Primeiros passos",
    angulo: `${instrucaoTitulo("Salário mínimo de 2027 é R$ 1.743: quando cai e o que sobe junto?")}
Ângulo aprovado: R$ 1.743 confirmados pelo Ministério do Planejamento e Orçamento e no Orçamento de 2027 aprovado pelo Congresso, +R$ 122 sobre os R$ 1.621 de 2026 (cerca de 7,5%, com atribuição); vale de 1º/01/2027 mas só aparece no salário pago em fevereiro; o que acompanha o piso (INSS, BPC, DAS do MEI, abono) e o que não acompanha (quem ganha acima do mínimo).
Links internos obrigatórios, distribuídos no texto: [primeiro salário: como organizar](/post/primeiro-salario-como-organizar/), [guardar R$ 100 por mês: primeira reserva](/post/guardar-cem-reais-reserva-de-emergencia/).
Risco editorial: em 23/12/2026 o decreto ainda era esperado; tratar R$ 1.743 como valor confirmado, não oficial, se o decreto não tiver saído na data da publicação — nunca afirmar vigência oficial sem decreto.`,
  },
  {
    ordem: 3,
    titulo: "Material escolar 2027: a mesma lista de R$ 247 a R$ 631, como pagar o menor preço?",
    nichoSlug: "financas-para-familias",
    nichoNome: "Finanças para famílias",
    angulo: `${instrucaoTitulo("Material escolar 2027: a mesma lista de R$ 247 a R$ 631, como pagar o menor preço?")}
Ângulo aprovado: pesquisa do Procon-RJ de 10–11/12/2026 com lista de 23 itens entre R$ 247,32 e R$ 631,25 (exemplo datado e atribuído, não preço nacional); comparar item a item porque nenhuma loja vence em tudo; o que a escola não pode pedir (material de uso coletivo, Lei 12.886/2013, com atribuição); dividir a compra entre janeiro e fevereiro junto com IPVA/IPTU.
Links internos obrigatórios, distribuídos no texto: [como economizar no supermercado](/post/como-economizar-no-supermercado/), [contas de janeiro: ordem para pagar](/post/ordem-para-pagar-contas-de-janeiro/).
Risco editorial: preços são da pesquisa do Rio naquelas datas; apresentar como exemplo atribuído e datado, sem prometer economia percentual para o leitor.`,
  },
  {
    ordem: 4,
    titulo: "MEI em 2027: teto de R$ 110 mil, DAS novo e dois funcionários, o que muda pra você?",
    nichoSlug: "financas-para-autonomos",
    nichoNome: "Autônomos e PJ",
    angulo: `${instrucaoTitulo("MEI em 2027: teto de R$ 110 mil, DAS novo e dois funcionários, o que muda pra você?")}
Ângulo aprovado: teto sobe de R$ 81 mil para R$ 110 mil em 2027 e permite até dois empregados (LC 238/2026, com atribuição); DAS acompanha o salário mínimo novo — a parcela do INSS é 5% do mínimo e o total soma os acréscimos de ICMS/ISS das evidências oficiais, valendo na guia de janeiro que vence em fevereiro; a guia de 20/01 ainda é a de dezembro, com valor antigo.
Links internos obrigatórios, distribuídos no texto: [PJ paga INSS? Quanto custa no pró-labore](/post/inss-pro-labore-quanto-pagar/), [dinheiro que sobra com alta de faturamento PJ](/post/dinheiro-que-sobra-alta-faturamento-pj/).
Risco editorial: uma fonte aponta R$ 1,00 adicional de CBS/IBS na guia de 2027 e as demais não; não publicar valor fechado de DAS sem confirmar nas evidências oficiais — mostrar a composição (INSS + ICMS/ISS) e mandar conferir no PGMEI.`,
  },
  {
    ordem: 5,
    titulo: "Imposto de renda até R$ 5 mil: o que muda na declaração de 2027?",
    nichoSlug: "financas-para-neurodivergentes",
    nichoNome: "Neurodivergentes",
    angulo: `${instrucaoTitulo("Imposto de renda até R$ 5 mil: o que muda na declaração de 2027?")}
Ângulo aprovado: primeira declaração com a redução anual da Lei 15.270/2025 (imposto zero até R$ 60 mil/ano de rendimentos tributáveis, parcial até R$ 88,2 mil, com atribuição); isento não é dispensado de declarar; a armadilha de duas fontes de renda, cada uma zerando no mês e o ajuste anual cobrando a diferença, com exemplo fictício declarado e conta conferível.
Links internos obrigatórios, distribuídos no texto: [PJ paga INSS? Quanto custa no pró-labore](/post/inss-pro-labore-quanto-pagar/), [primeiro salário: como organizar](/post/primeiro-salario-como-organizar/).
Risco editorial: critérios de obrigatoriedade de 2027 ainda serão divulgados pela Receita Federal; não afirmar dispensa de declarar.`,
  },
  {
    ordem: 6,
    titulo: "INSS em 2027: quem ganha o piso sobe junto, e quem ganha acima?",
    nichoSlug: "financas-para-familias",
    nichoNome: "Finanças para famílias",
    angulo: `${instrucaoTitulo("INSS em 2027: quem ganha o piso sobe junto, e quem ganha acima?")}
Ângulo aprovado: benefício no piso acompanha o salário mínimo confirmado de R$ 1.743 (com atribuição e ressalva do decreto); acima do piso, reajuste só pelo INPC de 2026, cujo índice oficial sai em 12/01/2027 — qualquer percentual ou teto antes disso é projeção e precisa ser rotulado como projeção; útil pra quem ajuda pai e mãe a conferir o extrato.
Links internos obrigatórios, distribuídos no texto: [aposentadoria para quem mora sozinho](/post/aposentadoria-para-quem-mora-sozinho/), [reserva de emergência para pais idosos](/post/reserva-de-emergencia-pais-idosos/).
Risco editorial: percentual e teto são projeção até o INPC fechado e a portaria de janeiro; nunca apresentar projeção como valor oficial.`,
  },
  {
    ordem: 7,
    titulo: "Abono salarial 2027: quem recebe, quanto e em que mês?",
    nichoSlug: "primeiros-passos",
    nichoNome: "Primeiros passos",
    angulo: `${instrucaoTitulo("Abono salarial 2027: quem recebe, quanto e em que mês?")}
Ângulo aprovado: ano-base 2025, até um salário mínimo proporcional aos meses trabalhados; teto de remuneração média de R$ 2.874; pagamentos de 15/02 a 16/08/2027 por mês de nascimento e consulta em 05/02/2027 na Carteira de Trabalho Digital (calendário do Ministério do Trabalho e Emprego divulgado em 09/12/2026, com atribuição).
Links internos obrigatórios, distribuídos no texto: [primeiro salário: como organizar](/post/primeiro-salario-como-organizar/), [guardar R$ 100 por mês: primeira reserva](/post/guardar-cem-reais-reserva-de-emergencia/).
Risco editorial: valor por mês depende do decreto do salário mínimo; calendário e teto de renda são do MTE, com atribuição e data.`,
  },
  {
    ordem: 8,
    titulo: "Mensalidade escolar sobe cerca de 9% em 2027: como negociar a rematrícula?",
    nichoSlug: "financas-para-familias",
    nichoNome: "Finanças para famílias",
    angulo: `${instrucaoTitulo("Mensalidade escolar sobe cerca de 9% em 2027: como negociar a rematrícula?")}
Ângulo aprovado: reajuste médio previsto de cerca de 9% em pesquisa do Grupo Rabbit com 580 escolas (média de pesquisa, atribuída e datada, não regra); o que pedir por escrito (planilha de custos, desconto para irmãos, pagamento à vista) e a conta de trocar de escola somando material, transporte e adaptação, com exemplo fictício declarado.
Links internos obrigatórios, distribuídos no texto: [como economizar no supermercado](/post/como-economizar-no-supermercado/), [contas de janeiro: ordem para pagar](/post/ordem-para-pagar-contas-de-janeiro/).
Risco editorial: 9% é média de pesquisa privada; atribuir, datar e nunca apresentar como reajuste obrigatório ou garantido.`,
  },
];

export const CLUSTER_VIRADA_CONFIG: ClusterConfig = {
  rotulo: "📌 CLUSTER VIRADA",
  itens: CLUSTER_VIRADA,
  ideiaTitulo: (item) => `Cluster da virada (aprovado pelo Augusto): ${item.titulo}`,
  ideiaResumo: (item) =>
    `Item ${item.ordem}/8 do cluster da virada aprovado; título e ângulo definidos na pauta.`,
  diaBase: 2,
  arquivoGancho: "scripts/cluster-virada.ts",
  arquivoTeste: "scripts/tests/cluster-virada.check.ts",
};

export async function prepararClusterVirada(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
  log: (msg: string) => void = console.log,
): Promise<ClusterEstado> {
  return prepararCluster(db, CLUSTER_VIRADA_CONFIG, log);
}

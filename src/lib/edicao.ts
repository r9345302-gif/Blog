// Correções da edição de lançamento. Só para os textos originais; edições posteriores
// do painel têm precedência. As mesmas regras são usadas pela leitura pública e pelos feeds.
export type Revisao = [
  titulo: string,
  resumo: string,
  temas: string,
  alt: string,
  ferramenta: string,
];
export const revisoes: Record<string, Revisao> = {
  "separar-contas-casa-empresa-pro-labore": [
    "Como separar as contas da casa e da empresa com renda baixa",
    "Registre os custos do trabalho antes de transferir dinheiro para a casa. Compare o faturamento com o que sobra de fato.",
    "autonomos pj renda-variavel",
    "Mesa de trabalho com computador junto à janela",
    "mes",
  ],
  "primeiro-salario-como-organizar": [
    "Como dividir o primeiro salário sem gastar tudo?",
    "Separe contas, transporte e alimentação do dinheiro livre. Veja uma simulação de R$ 1.500 líquidos, incluindo a ajuda em casa.",
    "primeiro-salario orcamento comecar",
    "@carteira",
    "mes",
  ],
  "desconto-no-holerite-salario-liquido": [
    "Primeiro holerite: quais descontos reduzem o salário?",
    "Compare o contrato com o valor depositado e identifique a base dos descontos legais e dos benefícios no holerite.",
    "primeiro-salario educacao-financeira comecar",
    "@recibo",
    "mes",
  ],
  "dividas-com-renda-variavel": [
    "Como pagar dívidas quando a renda muda todo mês?",
    "Simule um mês de baixa receita antes de aceitar uma parcela e prepare perguntas para negociar com o credor.",
    "dividas negociacao orcamento",
    "@grafico",
    "dividas",
  ],
  "dossie-de-resultados-sem-reunioes": [
    "Como apresentar resultados ao chefe sem marcar reunião",
    "Use um resumo de uma página para mostrar entregas, explicar seu papel e pedir uma decisão por escrito.",
    "trabalho-remoto introversao",
    "@pasta",
    "modelos",
  ],
  "cartao-de-credito-primeiro-emprego": [
    "Primeiro emprego: como usar o cartão sem criar dívidas?",
    "Compare as datas de fechamento, pagamento e salário. Monte um limite de gastos que caiba na renda disponível.",
    "cartao-de-credito primeiro-salario educacao-financeira",
    "Pessoa usando o celular com um cartão na mão",
    "mes",
  ],
  "roteiro-de-email-para-pedir-aumento": [
    "Como pedir aumento por e-mail: modelo e exemplo",
    "Descreva uma entrega concreta, indique o que mudou nas suas responsabilidades e peça uma conversa sobre remuneração.",
    "negociacao trabalho-remoto introversao",
    "Mesa iluminada com computador e tablet",
    "modelos",
  ],
  "vergonha-do-nome-negativado-plano-de-acao": [
    "Nome negativado: como dar o primeiro passo sem vergonha",
    "Comece pela consulta de uma pendência em canal oficial e separe a conferência do débito da decisão de negociar.",
    "dividas serasa sair-do-vermelho",
    "Homem ajustando os óculos",
    "dividas",
  ],
  "como-organizar-contas-automaticas": [
    "Como automatizar boletos se você esquece os vencimentos",
    "Combine lembretes, débito automático e uma conferência de saldo. Prepare uma saída para os dias em que o pagamento falhar.",
    "automacao-financeira neurodivergencia dinheiro-no-automatico",
    "Pessoa conferindo o celular com um cartão na mão",
    "mes",
  ],
  "reserva-de-emergencia-pais-idosos": [
    "Como montar uma reserva para cuidar de pais idosos",
    "Separe os remédios de uso contínuo dos imprevistos e calcule o que a família consegue guardar a cada mês.",
    "familias reserva-de-emergencia orcamento-familiar",
    "Casal de idosos conversando diante do computador",
    "reserva",
  ],
  "como-responder-contraproposta-chefe-chat": [
    "Como responder a uma contraproposta do chefe pelo chat",
    "Confirme os termos, peça tempo para comparar a oferta e registre a resposta. Use um modelo adaptável à conversa.",
    "negociacao trabalho-remoto",
    "Computador aberto sobre uma mesa branca",
    "modelos",
  ],
  "como-abrir-primeira-conta-corrente-gratuita": [
    "Como abrir a primeira conta sem pagar tarifa mensal",
    "Confira os serviços essenciais, os limites do pacote e as tarifas avulsas antes de contratar uma conta.",
    "comecar educacao-financeira",
    "@banco",
    "mes",
  ],
  "levantamento-de-dividas": [
    "Como listar todas as dívidas e conferir o saldo devedor",
    "Cruze as informações do Registrato com contratos, faturas e contas da casa. Confira o valor atualizado com cada credor.",
    "dividas serasa juros",
    "@lista",
    "dividas",
  ],
  "orcamento-estilo-rpg": [
    "Orçamento estilo RPG: como organizar contas por missões",
    "Transforme uma conta atrasada em pequenas tarefas com começo e fim. Veja como adaptar a rotina sem depender de pontos.",
    "neurodivergencia orcamento",
    "@missao",
    "mes",
  ],
  "negociar-beneficios-e-folga-por-escrito": [
    "Aumento negado: como negociar folga por escrito",
    "Escolha uma alternativa, explique a proposta e combine uma data para a próxima conversa com o gestor.",
    "negociacao introversao",
    "Tablet e caneta sobre a mesa",
    "modelos",
  ],
  "aluguel-sozinho-o-que-conferir": [
    "Aluguel para morar só: o que conferir antes de assinar?",
    "Confira a garantia, a vistoria e as despesas mensais. Some o custo de entrada antes de decidir se o imóvel cabe no orçamento.",
    "morar-sozinho aluguel condominio",
    "Mão segurando um chaveiro",
    "casa",
  ],
  "como-organizar-contas-sem-emocao": [
    "Como revisar gastos sem culpa e escolher o próximo passo",
    "Separe o que já passou do que você ainda pode mudar. Escolha uma conta para analisar de cada vez.",
    "orcamento neurodivergencia",
    "@planos",
    "mes",
  ],
  "como-dividir-despesas-casamento-salarios": [
    "Como dividir os gastos do casamento com rendas diferentes",
    "Compare a divisão meio a meio com uma divisão proporcional. Veja quanto cada pessoa pagaria por um buffet de R$ 5 mil.",
    "casais dinheiro-a-dois conversa-sobre-dinheiro",
    "@aliancas",
    "casal",
  ],
  "automatizar-contas-fixas-morando-sozinho": [
    "Como programar contas fixas de quem mora sozinho",
    "Monte um calendário para aluguel e contas de consumo, com uma verificação de saldo antes do débito automático.",
    "contas-fixas dinheiro-no-automatico morar-sozinho",
    "Sala de estar com sofá e luz natural",
    "mes",
  ],
  "aposentadoria-para-quem-mora-sozinho": [
    "Moro sozinho: como começar a planejar a aposentadoria?",
    "Confira o histórico de contribuições, simule as regras aplicáveis e estime quanto custaria manter a casa sem salário.",
    "aposentadoria morar-sozinho",
    "Escritório doméstico com mesa de madeira",
    "mes",
  ],
  "como-organizar-financas-sem-planilhas": [
    "Como organizar o dinheiro sem planilhas: rotina visual",
    "Use grupos de despesas e lembretes visuais para saber o que falta pagar. Escolha um formato acessível para a sua rotina.",
    "neurodivergencia orcamento",
    "Mão segurando uma lente diante da cidade",
    "mes",
  ],
  "como-separar-orcamento-casa-e-saude-dos-pais": [
    "Como separar as contas da casa e os gastos médicos dos pais",
    "Crie dois orçamentos mensais para distinguir os custos da casa dos gastos recorrentes com o cuidado dos pais.",
    "familias orcamento-familiar plano-de-saude",
    "Casal conversando com outra pessoa à mesa",
    "mes",
  ],
  "quanto-custa-casar-com-dois-salarios-minimos": [
    "Quanto custa casar no civil com dois salários mínimos?",
    "Consulte os emolumentos do estado, confira as regras de gratuidade e separe o custo oficial do valor da recepção.",
    "casais metas-do-casal orcamento-familiar",
    "Miniatura de casa junto a uma chave",
    "casal",
  ],
  "reserva-de-emergencia-morando-sozinho": [
    "Moro sozinho: como calcular minha reserva de emergência?",
    "Some os gastos que continuariam sem salário e simule diferentes períodos de proteção, descontando o que já guardou.",
    "morar-sozinho reserva-de-emergencia contas-fixas",
    "Cofrinho rosa sobre fundo claro",
    "reserva",
  ],
  "reserva-de-emergencia-saude-terceira-idade": [
    "Quando usar a reserva para despesas de saúde dos pais?",
    "Confira a cobertura, diferencie urgência de gasto recorrente e planeje a recomposição do dinheiro usado.",
    "familias reserva-de-emergencia plano-de-saude",
    "@medicamentos",
    "reserva",
  ],
  "calcular-teto-piso-pro-labore": [
    "Como definir piso e teto de retirada com renda variável?",
    "Estime o mínimo para manter a casa e o máximo que o caixa suporta. Confira o tratamento do pró-labore com a contabilidade.",
    "pro-labore renda-variavel autonomos",
    "@balanca",
    "mes",
  ],
  "renda-variavel-e-cuidados-com-idosos": [
    "Como cuidar de pais idosos quando a renda varia?",
    "Planeje os gastos de um mês fraco, combine quem paga cada conta e defina o que fazer se um cliente atrasar.",
    "familias orcamento-familiar reserva-de-emergencia",
    "@cuidado",
    "reserva",
  ],
  "dividas-caras-e-baratas-qual-credor-pagar-primeiro": [
    "Cartão ou cheque especial: qual dívida priorizar?",
    "Confira vencimentos, riscos e custo efetivo total antes de escolher qual saldo renegociar. Compare propostas com o mesmo prazo.",
    "dividas juros cartao-de-credito negociacao",
    "Pessoa segurando um cartão no sofá",
    "dividas",
  ],
  "inss-pro-labore-quanto-pagar": [
    "INSS sobre pró-labore: como conferir o desconto?",
    "Entenda por que o desconto do sócio, o recolhimento do MEI e os planos individuais não são opções intercambiáveis.",
    "pro-labore pj imposto",
    "@escudo",
    "mes",
  ],
  "pro-labore-autonomo-fluxo-de-caixa": [
    "O que é pró-labore e como ele difere do lucro?",
    "Diferencie o pagamento pelo trabalho do sócio, o resultado da empresa e o saldo que precisa permanecer em caixa.",
    "pro-labore pj autonomos",
    "@maleta",
    "mes",
  ],
  "erros-ao-juntar-dinheiro-para-casar": [
    "Poupar para o casamento: erros ao juntar duas rendas",
    "Definam juntos a data, o teto de gastos e quanto falta para o casamento. Separem o dinheiro da festa da reserva de emergência.",
    "casais metas-do-casal dinheiro-a-dois",
    "@economia",
    "casal",
  ],
};

export const dataEdicao = "2026-12-15T03:00:00Z";
// Artigos publicados depois do corte da edição de 15/12. A revisão só vale para o
// updated_at exato que foi auditado; se o painel editar o post, o updated_at muda e
// esta camada deixa de se aplicar automaticamente (sem sobrescrever a edição nova).
export const revisoesNovas: Record<string, { atualizado: string; revisao: Revisao }> = {
  "como-organizar-o-dinheiro-com-tdah": {
    atualizado: "2026-12-15T06:37:41.439262+00:00",
    revisao: [
      "Como organizar o dinheiro com TDAH sem culpa",
      "Monte uma rotina de contas com lembretes, débito automático e limites simples. Veja o que fazer quando o impulso ou o esquecimento aperta.",
      "neurodivergencia tdah orcamento dinheiro-no-automatico",
      "@carteira",
      "mes",
    ],
  },
  "guardar-dinheiro-casamento-um-ano": {
    atualizado: "2026-12-15T06:38:53.211663+00:00",
    revisao: [
      "Como guardar dinheiro para o casamento em 12 meses",
      "Calcule a meta de 12 meses com margem para imprevistos, separe a reserva de emergência e combine cortes sem sufocar a rotina do casal.",
      "casais metas-do-casal dinheiro-a-dois orcamento-familiar",
      "Mão colocando uma moeda em um cofrinho",
      "casal",
    ],
  },
  "orcamento-minimo-morar-sozinho-salario": {
    atualizado: "2026-12-15T06:37:19.269082+00:00",
    revisao: [
      "Orçamento mínimo para morar sozinho com um salário",
      "Some aluguel, condomínio, contas fixas e despesas essenciais antes de assinar o contrato. Veja um exemplo com renda líquida de R$ 3.000.",
      "morar-sozinho aluguel orcamento contas-fixas",
      "@planos",
      "casa",
    ],
  },
};
export const dataEdicaoNovas = "2026-12-15T11:00:00Z";
export function edicao(slug: string, updated?: string | null) {
  if (!updated) return;
  const antiga =
    Object.hasOwn(revisoes, slug) && Date.parse(updated) < Date.parse("2026-12-14T00:00:00Z")
      ? revisoes[slug]
      : undefined;
  const nova =
    Object.hasOwn(revisoesNovas, slug) && updated === revisoesNovas[slug]!.atualizado
      ? revisoesNovas[slug]!.revisao
      : undefined;
  const item = antiga ?? nova;
  if (!item) return;
  const [title, excerpt, topics, alt, tool] = item;
  return {
    title,
    excerpt,
    topics: topics.split(" "),
    alt,
    tool,
    data: antiga ? dataEdicao : dataEdicaoNovas,
  };
}
/** Revisão editorial associada ao slug, exista ou não para o updated_at atual (usada nos links de ferramenta). */
export function revisaoPorSlug(slug: string) {
  return revisoes[slug] ?? revisoesNovas[slug]?.revisao;
}
export function slugsRevisados() {
  return [...Object.keys(revisoes), ...Object.keys(revisoesNovas)];
}
export function temasDaEdicao(
  slug: string,
  updated: string | null | undefined,
  originais: string[],
) {
  return edicao(slug, updated)?.topics ?? originais;
}
const labels: Record<string, string> = {
  "primeiro-salario": "Primeiro salário",
  "educacao-financeira": "Educação financeira",
  comecar: "Começar",
  "automacao-financeira": "Automação financeira",
  "cartao-de-credito": "Cartão de crédito",
  "dinheiro-no-automatico": "Dinheiro no automático",
  "reserva-de-emergencia": "Reserva de emergência",
  "plano-de-saude": "Plano de saúde",
  "orcamento-familiar": "Orçamento familiar",
  "pro-labore": "Pró-labore",
  "renda-variavel": "Renda variável",
  "sair-das-dividas": "Sair das dívidas",
  tdah: "TDAH",
  mei: "MEI",
  pix: "Pix",
  pj: "PJ",
  financas: "Finanças",
  condominio: "Condomínio",
  autonomos: "Autônomos",
  familias: "Famílias",
  orcamento: "Orçamento",
  negociacao: "Negociação",
  neurodivergencia: "Neurodivergência",
  introversao: "Introversão",
  dividas: "Dívidas",
};
export const nomeTema = (slug: string, name: string) =>
  Object.hasOwn(labels, slug) ? labels[slug]! : name.charAt(0).toUpperCase() + name.slice(1);
export const normalizarBusca = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();

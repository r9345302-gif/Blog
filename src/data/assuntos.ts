/**
 * Assuntos do blog — a lista que alimenta menu, home, rodapé, /assuntos e "Explore também".
 *
 * Regra de ouro: o assunto existe aqui (apresentação) e no banco (conteúdo). Um assunto
 * criado só no banco continua visível, mas cai em "Outros assuntos" até ser classificado
 * neste arquivo. É isso que permite crescer para 20+ assuntos sem mexer em componente.
 *
 * - `slug` é o mesmo do assunto no banco (`niches.slug`) e o da URL /nicho/{slug}.
 * - `nome_curto` é o rótulo do menu; `nome` completo vem do banco.
 * - `descricao_curta` tem no máximo 120 caracteres (cabe em duas linhas no celular).
 */
export interface AssuntoDados {
  slug: string;
  /** `slug` de um grupo de `src/data/grupos.ts`. */
  grupo: string;
  nome_curto: string;
  descricao_curta: string;
  descricao_longa: string;
  ordem: number;
}

export const ASSUNTOS: AssuntoDados[] = [
  {
    slug: "financas-para-quem-mora-sozinho",
    grupo: "casa",
    nome_curto: "Morar sozinho",
    descricao_curta:
      "Aluguel, contas e imprevistos de quem banca tudo sozinho — sem planilha de sete abas.",
    descricao_longa:
      "Sair da casa dos pais muda a conta inteira: o aluguel passa a dividir espaço com mercado, transporte e uma reserva que ninguém vê. Os artigos daqui tratam do custo real de morar sozinho, do orçamento que cabe no seu salário e das decisões que só aparecem quando a conta é toda sua.",
    ordem: 1,
  },
  {
    slug: "financas-para-neurodivergentes",
    grupo: "mente",
    nome_curto: "Neurodivergentes",
    descricao_curta:
      "Boletos, impulsos e rotina: um jeito de organizar dinheiro que respeita seu cérebro.",
    descricao_longa:
      "Déficit de atenção, dislexia, autismo: cada um bagunça a relação com dinheiro de um jeito. Em vez de cobrar disciplina, os artigos propõem sistemas simples — lembretes, automação e regras curtas — que sobrevivem a uma semana ruim e a um mês esquecido.",
    ordem: 2,
  },
  {
    slug: "financas-para-casais",
    grupo: "casa",
    nome_curto: "Casais",
    descricao_curta:
      "Dividir conta, combinar prioridades e falar de dinheiro sem transformar tudo em briga.",
    descricao_longa:
      "Quem paga o quê, como guardar junto e o que fazer quando um ganha muito mais que o outro. Aqui o dinheiro é tratado como assunto de conversa — com acordos explícitos, contas combinadas e espaço para os dois terem autonomia.",
    ordem: 3,
  },
  {
    slug: "financas-para-familias",
    grupo: "casa",
    nome_curto: "Famílias",
    descricao_curta:
      "Filhos, escola e orçamento apertado: decisões de dinheiro para quem sustenta mais gente.",
    descricao_longa:
      "Criar filhos encarece tudo, e o orçamento precisa de folga para o imprevisto que sempre chega. Os artigos falam de gasto fixo com criança, reserva de emergência em família e escolhas entre o que é necessário agora e o que pode esperar.",
    ordem: 4,
  },
  {
    slug: "financas-para-autonomos",
    grupo: "bolso",
    nome_curto: "Autônomos e PJ",
    descricao_curta: "Renda que muda de mês em mês: reserva, imposto e salário próprio sem susto.",
    descricao_longa:
      "Sem contracheque, o salário é o que você decide tirar do caixa — e o imposto chega depois. Os artigos tratam de separar as contas da pessoa e do negócio, guardar para os meses fracos e pagar o que é devido sem adiar até virar dívida.",
    ordem: 5,
  },
  {
    slug: "sair-das-dividas",
    grupo: "bolso",
    nome_curto: "Sair das dívidas",
    descricao_curta:
      "Cartão, cheque especial e parcelas: um caminho possível para respirar de novo.",
    descricao_longa:
      "Dívida não se resolve com vergonha, e sim com ordem: saber quanto é, para quem, a que juros e o que cabe no mês. Aqui estão os passos para negociar, priorizar o que cresce mais rápido e construir uma saída que não dependa de sorte.",
    ordem: 6,
  },
  {
    slug: "primeiros-passos",
    grupo: "bolso",
    nome_curto: "Primeiros passos",
    descricao_curta:
      "Quem nunca organizou dinheiro: por onde começar, o que ignorar e o que resolve primeiro.",
    descricao_longa:
      "Para quem começou a ganhar agora ou nunca parou para olhar as contas. Sem promessa de enriquecimento: o básico que muda o mês — saber quanto entra, cortar o que sangra, guardar um pouco e entender o que é juro antes de assinar qualquer coisa.",
    ordem: 7,
  },
  {
    slug: "financas-para-introvertidos",
    grupo: "mente",
    nome_curto: "Introvertidos",
    descricao_curta: "Negociar, cobrar e dizer não gastando menos energia social do que você tem.",
    descricao_longa:
      "Pedir desconto, cobrar o que é devido, recusar o rolê caro: conversas que cansam antes de começar. Os artigos trazem roteiros curtos e limites prontos para resolver o que envolve dinheiro sem transformar cada conversa em desgaste.",
    ordem: 8,
  },
];

/** Índice por slug, para busca O(1) no lugar de `find` repetido. */
export const ASSUNTOS_POR_SLUG = new Map(ASSUNTOS.map((a) => [a.slug, a]));

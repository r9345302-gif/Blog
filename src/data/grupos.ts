/**
 * Grupos do menu (as "seções" do topo).
 *
 * `slug` é usado pelo arquivo de assuntos (`src/data/assuntos.ts`) e pela URL do menu.
 * `ordem` define a ordem das colunas no painel do cabeçalho.
 * Os nomes atuais — Casa, Mente, Bolso — só mudam com aprovação do dono.
 */
export interface Grupo {
  slug: string;
  nome: string;
  /** Uma linha, aparece embaixo do nome do grupo no painel do menu. */
  descricao: string;
  ordem: number;
}

export const GRUPOS: Grupo[] = [
  {
    slug: "casa",
    nome: "Casa",
    descricao: "Aluguel, contas e a vida a dois ou em família.",
    ordem: 1,
  },
  {
    slug: "mente",
    nome: "Mente",
    descricao: "Dinheiro quando a cabeça pesa ou a energia social acaba.",
    ordem: 2,
  },
  {
    slug: "bolso",
    nome: "Bolso",
    descricao: "Renda irregular, dívidas e os primeiros passos.",
    ordem: 3,
  },
];

/** Grupo usado quando um assunto novo ainda não foi classificado no arquivo de dados. */
export const GRUPO_PADRAO: Grupo = {
  slug: "outros",
  nome: "Outros assuntos",
  descricao: "Temas que entraram depois — ainda sem seção própria.",
  ordem: 99,
};

export function grupoPorSlug(slug: string): Grupo {
  return GRUPOS.find((g) => g.slug === slug) ?? GRUPO_PADRAO;
}

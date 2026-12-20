import type { Niche } from "@/lib/types";
import { ASSUNTOS, ASSUNTOS_POR_SLUG, type AssuntoDados } from "@/data/assuntos";
import { GRUPO_PADRAO, GRUPOS, grupoPorSlug, type Grupo } from "@/data/grupos";

/**
 * Junta o que está no banco (assuntos que existem, com id e nome oficial) com o que está
 * nos arquivos de dados (grupo, rótulo curto, descrições e ordem).
 *
 * Regra: nada some. Assunto novo no banco e ainda sem linha no arquivo entra em
 * "Outros assuntos", com o nome do banco e sem descrição própria. É o que permite
 * chegar a 20+ assuntos editando só `src/data/assuntos.ts`.
 */
export interface Assunto {
  id: string;
  slug: string;
  /** Nome de exibição do tema (ex.: "Meu canto, minhas contas"); vem de assuntos.ts. */
  nome: string;
  /** Rótulo curto do menu (ex.: "Morar sozinho"). */
  nomeCurto: string;
  grupoSlug: string;
  grupoNome: string;
  descricaoCurta: string;
  descricaoLonga: string;
  ordem: number;
  cor: string;
  /** Quantos artigos publicados este assunto tem hoje. */
  total: number;
  /** Sem nenhum artigo: continua visível, com aviso e convite. */
  emBreve: boolean;
  /** Ainda não classificado em `src/data/assuntos.ts`. */
  semDados: boolean;
}

export interface GrupoComAssuntos {
  slug: string;
  nome: string;
  descricao: string;
  assuntos: Assunto[];
}

/** Rótulo curto do menu sem depender dos dados: usado em título de página. */
export function nomeCurto(slug: string, nome: string): string {
  const dados = ASSUNTOS_POR_SLUG.get(slug);
  if (dados) return dados.nome_curto;
  return nome.replace(/^Finanças (para )?/i, "").replace(/^./, (c) => c.toUpperCase());
}

function dadosDoAssunto(slug: string): AssuntoDados | undefined {
  return ASSUNTOS_POR_SLUG.get(slug);
}

/** Monta a lista de assuntos na ordem dos grupos + ordem do arquivo. */
export function montarAssuntos(niches: Niche[], totais: Record<string, number> = {}): Assunto[] {
  const lista = niches.map((n): Assunto => {
    const dados = dadosDoAssunto(n.slug);
    const grupo: Grupo = dados ? grupoPorSlug(dados.grupo) : GRUPO_PADRAO;
    const total = totais[n.id] ?? 0;
    return {
      id: n.id,
      slug: n.slug,
      nome: dados?.nome_curto ?? n.name,
      nomeCurto: dados?.nome_curto ?? nomeCurto(n.slug, n.name),
      grupoSlug: grupo.slug,
      grupoNome: grupo.nome,
      descricaoCurta: dados?.descricao_curta ?? n.description ?? "",
      descricaoLonga: dados?.descricao_longa ?? n.description ?? "",
      ordem: dados?.ordem ?? 100 + n.sort_order,
      cor: n.color ?? "#d9480f",
      total,
      emBreve: total === 0,
      semDados: !dados,
    };
  });
  return lista.sort((a, b) => {
    const ga = grupoPorSlug(a.grupoSlug).ordem;
    const gb = grupoPorSlug(b.grupoSlug).ordem;
    return ga - gb || a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR");
  });
}

/** Agrupa em colunas, mantendo só grupos que tenham assuntos. */
export function agrupar(assuntos: Assunto[]): GrupoComAssuntos[] {
  const ordem = [...GRUPOS, GRUPO_PADRAO];
  return ordem
    .map((g) => ({
      slug: g.slug,
      nome: g.nome,
      descricao: g.descricao,
      assuntos: assuntos.filter((a) => a.grupoSlug === g.slug),
    }))
    .filter((g) => g.assuntos.length > 0);
}

/** Atalho: da lista de nichos + contagens para os grupos prontos do menu. */
export function gruposDeAssuntos(
  niches: Niche[],
  totais: Record<string, number> = {},
): GrupoComAssuntos[] {
  return agrupar(montarAssuntos(niches, totais));
}

/* ------------------------------------------------------------------ */
/* Compatibilidade com o código antigo (`src/lib/niche-groups.ts`)      */
/* ------------------------------------------------------------------ */

export function navLabel(niche: Pick<Niche, "slug" | "name">): string {
  return nomeCurto(niche.slug, niche.name);
}

/** @deprecated use `gruposDeAssuntos`, que traz descrição, contagem e "em breve". */
export function groupNiches(niches: Niche[]): { label: string; niches: Niche[] }[] {
  const porSlug = new Map(niches.map((n) => [n.slug, n]));
  return agrupar(montarAssuntos(niches)).map((g) => ({
    label: g.nome,
    niches: g.assuntos.map((a) => porSlug.get(a.slug)).filter((n): n is Niche => Boolean(n)),
  }));
}

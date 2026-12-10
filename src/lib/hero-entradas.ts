import type { Assunto, GrupoComAssuntos } from "@/lib/taxonomy";

/** Um assunto como porta de entrada no hero da home: leva direto aos artigos dele. */
export interface EntradaHero {
  /** Rótulo curto do assunto (ex.: "Morar sozinho"). */
  titulo: string;
  /** Uma linha de chamada (descrição curta do assunto). */
  texto: string;
  /** Nome do grupo (ex.: "Casa"), para orientar quem chega. */
  grupo: string;
  /** Rota do assunto. */
  slug: string;
  /** Ainda sem artigo publicado. */
  emBreve: boolean;
  /** Quantos artigos o assunto tem hoje. */
  total: number;
}

/** Chamada do cartão: deixa claro o que a pessoa encontra ao clicar. */
export function chamadaEntrada(e: EntradaHero): string {
  if (e.emBreve) return "Conhecer o assunto";
  return e.total === 1 ? "Ler o artigo" : "Ler os artigos";
}

function paraEntrada(a: Assunto): EntradaHero {
  return {
    titulo: a.nomeCurto,
    texto: a.descricaoCurta,
    grupo: a.grupoNome,
    slug: a.slug,
    emBreve: a.emBreve,
    total: a.total,
  };
}

/**
 * Escolhe até três assuntos para o hero, priorizando variedade: um por grupo, na
 * ordem do menu, completando com os demais assuntos que já têm artigo. Sem nenhum
 * artigo publicado, mostra dois assuntos como prévia e deixa o terceiro espaço para
 * o cartão "Todos os assuntos".
 */
export function entradasDoHero(grupos: GrupoComAssuntos[], max = 3): EntradaHero[] {
  const escolhidos = new Set<string>();
  const lista: EntradaHero[] = [];

  const adicionar = (a: Assunto) => {
    if (escolhidos.has(a.id) || lista.length >= max) return;
    escolhidos.add(a.id);
    lista.push(paraEntrada(a));
  };

  // 1) Uma entrada por grupo, começando pelo assunto mais bem posicionado de cada um.
  for (const g of grupos) {
    const primeiro = g.assuntos.find((a) => a.total > 0);
    if (primeiro) adicionar(primeiro);
    if (lista.length >= max) break;
  }

  // 2) Sobrou espaço: completa com outros assuntos que já têm artigo.
  if (lista.length < max) {
    for (const g of grupos) {
      for (const a of g.assuntos) {
        if (a.total > 0) adicionar(a);
        if (lista.length >= max) break;
      }
      if (lista.length >= max) break;
    }
  }

  // 3) Blog sem artigo: dois assuntos como prévia (o restante da home convida a acompanhar).
  if (lista.length === 0) {
    for (const g of grupos) {
      for (const a of g.assuntos) {
        if (lista.length < 2) adicionar(a);
      }
    }
  }

  return lista;
}

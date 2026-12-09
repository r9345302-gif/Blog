import type { Niche } from "@/lib/types";

/**
 * Os oito assuntos do site, agrupados por afinidade. A ordem dos slugs dentro de
 * cada grupo é a ordem em que aparecem no menu, na home e no rodapé — não depende
 * de `sort_order` para não quebrar quando um nicho novo entra no meio.
 */
export const NICHE_GROUPS: { label: string; short: string; slugs: string[] }[] = [
  {
    label: "Casa",
    short: "Casa",
    slugs: ["financas-para-quem-mora-sozinho", "financas-para-casais", "financas-para-familias"],
  },
  {
    label: "Cabeça",
    short: "Cabeça",
    slugs: ["financas-para-neurodivergentes", "financas-para-introvertidos"],
  },
  {
    label: "Renda e situação",
    short: "Bolso",
    slugs: ["financas-para-autonomos", "sair-das-dividas", "primeiros-passos"],
  },
];

/** Nome curto para o cabeçalho: "Finanças para quem mora sozinho" vira "Morar sozinho". */
const NAV_LABELS: Record<string, string> = {
  "financas-para-quem-mora-sozinho": "Morar sozinho",
  "financas-para-neurodivergentes": "Neurodivergentes",
  "financas-para-casais": "Casais",
  "financas-para-familias": "Famílias",
  "financas-para-autonomos": "Autônomos e PJ",
  "sair-das-dividas": "Sair das dívidas",
  "primeiros-passos": "Primeiros passos",
  "financas-para-introvertidos": "Introvertidos",
};

export function navLabel(niche: Pick<Niche, "slug" | "name">): string {
  return (
    NAV_LABELS[niche.slug] ??
    niche.name
      .replace(/^Finanças (para )?/i, "")
      .replace(/^./, (c) => c.toUpperCase())
  );
}

/**
 * Agrupa os nichos ativos. Nichos que ainda não estão no mapa (criados depois)
 * caem em "Outros assuntos" em vez de desaparecer.
 */
export function groupNiches(niches: Niche[]): { label: string; short: string; niches: Niche[] }[] {
  const bySlug = new Map(niches.map((n) => [n.slug, n]));
  const grouped = new Set<string>();
  const out = NICHE_GROUPS.map((g) => {
    const list = g.slugs.map((s) => bySlug.get(s)).filter((n): n is Niche => Boolean(n));
    for (const n of list) grouped.add(n.slug);
    return { label: g.label, short: g.short, niches: list };
  }).filter((g) => g.niches.length);
  const rest = niches.filter((n) => !grouped.has(n.slug));
  if (rest.length) out.push({ label: "Outros assuntos", short: "Outros", niches: rest });
  return out;
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { formatDate, nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { blogConfig } from "@/data/blog.config";
import { loadSite, seoHead } from "@/lib/seo";

const POR_PAGINA = blogConfig.porPagina;

export const Route = createFileRoute("/arquivo")({
  validateSearch: z.object({
    assunto: z.string().optional().catch(undefined),
    pagina: z.number().int().min(1).catch(1),
  }),
  loader: async ({ context: { queryClient } }) => {
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
    ]);
    await Promise.all([
      queryClient.ensureQueryData(postsQuery({ limit: 1000 })),
      queryClient.ensureQueryData(nicheCountsQuery(niches)),
    ]);
    return { site };
  },
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Todos os artigos",
      description:
        "Arquivo completo do blog, com filtro por assunto e todos os textos publicados em ordem de data.",
      path: "/arquivo",
    }),
  component: Archive,
});

function Archive() {
  const { assunto, pagina } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: posts } = useSuspenseQuery(postsQuery({ limit: 1000 }));
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const grupos = gruposDeAssuntos(niches, totais);

  const filtrados = assunto ? posts.filter((p) => p.niche?.slug === assunto) : posts;
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const atual = Math.min(Math.max(1, pagina), paginas);
  const visiveis = filtrados.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);
  const assuntoAtual = grupos.flatMap((g) => g.assuntos).find((a) => a.slug === assunto);

  return (
    <div className="site-gutter mx-auto max-w-3xl py-12">
      <h1 className="text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">Todos os artigos</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {filtrados.length} {filtrados.length === 1 ? "artigo" : "artigos"}
        {assuntoAtual ? ` em ${assuntoAtual.nomeCurto}` : " publicados"}.
      </p>

      <nav aria-label="Filtrar por assunto" className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => navigate({ search: { assunto: undefined, pagina: 1 } })}
          aria-pressed={!assunto}
          className={`border px-3 py-1 text-xs font-semibold transition hover:border-primary hover:text-primary ${
            !assunto
              ? "border-primary bg-primary text-primary-foreground hover:text-primary-foreground"
              : ""
          }`}
        >
          Todos
        </button>
        {grupos
          .flatMap((g) => g.assuntos)
          .map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => navigate({ search: { assunto: a.slug, pagina: 1 } })}
              aria-pressed={assunto === a.slug}
              className={`border px-3 py-1 text-xs font-semibold transition hover:border-primary hover:text-primary ${
                assunto === a.slug
                  ? "border-primary bg-primary text-primary-foreground hover:text-primary-foreground"
                  : ""
              }`}
            >
              {a.nomeCurto}
            </button>
          ))}
      </nav>

      {visiveis.length === 0 ? (
        <p className="mt-10 text-muted-foreground">Nenhum artigo neste assunto ainda.</p>
      ) : (
        <ul className="mt-8 divide-y">
          {visiveis.map((p) => (
            <li key={p.id} className="flex items-baseline justify-between gap-4 py-3">
              <Link
                to="/post/$slug"
                params={{ slug: p.slug }}
                className="font-semibold hover:text-primary"
              >
                {p.title}
              </Link>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatDate(p.published_at)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {paginas > 1 && (
        <nav
          aria-label="Paginação do arquivo"
          className="mt-8 flex items-center justify-between gap-4 border-t border-border pt-4"
        >
          <button
            type="button"
            disabled={atual === 1}
            onClick={() => navigate({ search: { assunto, pagina: atual - 1 } })}
            className="text-sm font-bold text-primary disabled:text-muted-foreground disabled:opacity-50"
          >
            ← Anterior
          </button>
          <span className="text-xs text-muted-foreground" aria-current="page">
            Página {atual} de {paginas}
          </span>
          <button
            type="button"
            disabled={atual === paginas}
            onClick={() => navigate({ search: { assunto, pagina: atual + 1 } })}
            className="text-sm font-bold text-primary disabled:text-muted-foreground disabled:opacity-50"
          >
            Próxima →
          </button>
        </nav>
      )}
    </div>
  );
}

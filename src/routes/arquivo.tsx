import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useEffect, useState } from "react";
import { nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { blogConfig } from "@/data/blog.config";
import { Cover, NicheBadge } from "@/components/blog/Cover";
import { Meta } from "@/components/blog/PostCards";
import { loadSite, seoHead } from "@/lib/seo";

const POR_PAGINA = blogConfig.porPagina;

export const Route = createFileRoute("/arquivo")({
  validateSearch: z.object({
    assunto: z.string().optional().catch(undefined),
    pagina: z.number().int().min(1).optional().catch(undefined),
    salvos: z.boolean().optional().catch(undefined),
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
  const { assunto, pagina, salvos } = Route.useSearch();
  // /arquivo/ é pré-renderizado sem filtros; aplica os parâmetros da URL só depois
  // da hidratação para não divergir do HTML estático (React #418) em links diretos.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <ListaArquivo
      assunto={mounted ? assunto : undefined}
      pagina={mounted ? (pagina ?? 1) : 1}
      salvos={mounted ? !!salvos : false}
    />
  );
}

export function ListaArquivo({
  assunto,
  pagina,
  salvos = false,
}: {
  assunto?: string | undefined;
  pagina: number;
  salvos?: boolean;
}) {
  const [saved, setSaved] = useState<string[]>([]);
  const { data: posts } = useSuspenseQuery(postsQuery({ limit: 1000 }));
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const grupos = gruposDeAssuntos(niches, totais);

  useEffect(() => {
    if (!salvos) return;
    try {
      setSaved(
        posts
          .filter((p) => localStorage.getItem(`pauta:salvo:${p.slug}`) === "1")
          .map((p) => p.slug),
      );
    } catch {
      setSaved([]);
    }
  }, [posts, salvos]);
  const filtrados = salvos
    ? posts.filter((p) => saved.includes(p.slug))
    : assunto
      ? posts.filter((p) => p.niche?.slug === assunto)
      : posts;
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const atual = Math.min(Math.max(1, pagina), paginas);
  const visiveis = filtrados.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);
  const assuntoAtual = grupos.flatMap((g) => g.assuntos).find((a) => a.slug === assunto);
  const pageLink = (n: number, label: string) =>
    n < 1 || n > paginas ? (
      <span />
    ) : assunto || salvos || n === 1 ? (
      <Link
        className="py-3 font-bold text-primary"
        to="/arquivo"
        search={assunto || salvos ? { assunto, salvos, pagina: n } : {}}
      >
        {label}
      </Link>
    ) : (
      <Link
        className="py-3 font-bold text-primary"
        to="/arquivo/pagina/$numero"
        params={{ numero: String(n) }}
      >
        {label}
      </Link>
    );

  return (
    <div className="site-gutter mx-auto max-w-4xl py-12">
      <h1 className="text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">Todos os artigos</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {filtrados.length} {filtrados.length === 1 ? "artigo" : "artigos"}
        {assuntoAtual ? ` em ${assuntoAtual.nomeCurto}` : " publicados"}.
      </p>

      <nav aria-label="Filtrar por assunto" className="mt-6 flex flex-wrap gap-2">
        <Link
          to="/arquivo"
          search={{}}
          className={`border px-3 py-1 text-xs font-semibold transition hover:border-primary hover:text-primary ${
            !assunto && !salvos
              ? "border-primary bg-primary text-primary-foreground hover:text-primary-foreground"
              : ""
          }`}
        >
          Todos
        </Link>
        <Link
          to="/arquivo"
          search={{ salvos: true }}
          className={`border px-3 py-2 text-xs font-semibold ${salvos ? "bg-primary text-primary-foreground" : ""}`}
        >
          Salvos
        </Link>
        {grupos
          .flatMap((g) => g.assuntos)
          .map((a) => (
            <Link
              key={a.id}
              to="/arquivo"
              search={{ assunto: a.slug }}
              className={`border px-3 py-1 text-xs font-semibold transition hover:border-primary hover:text-primary ${
                assunto === a.slug
                  ? "border-primary bg-primary text-primary-foreground hover:text-primary-foreground"
                  : ""
              }`}
            >
              {a.nomeCurto}
            </Link>
          ))}
      </nav>

      {visiveis.length === 0 ? (
        <p className="mt-10 text-muted-foreground">
          {salvos
            ? "Nenhum artigo salvo neste navegador. Use o marcador na página do artigo."
            : "Nenhum artigo neste assunto ainda."}
        </p>
      ) : (
        <ul className="mt-8 space-y-4">
          {visiveis.map((p) => (
            <li key={p.id}>
              {/* O cartão inteiro é um único link: miniatura, selo, título,
                  resumo, tempo de leitura e seta — tudo clicável, com hover
                  visível. Antes era só uma linha de texto com o título
                  linkado e a data, sem apelo visual. */}
              <Link
                to="/post/$slug"
                params={{ slug: p.slug }}
                className="group grid gap-3 overflow-hidden rounded-[16px] border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg sm:grid-cols-[180px_1fr] sm:gap-5"
              >
                <div className="aspect-[2/1] overflow-hidden sm:aspect-auto sm:h-full sm:min-h-[148px]">
                  <Cover
                    post={p}
                    size="sm"
                    className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    box="(min-width: 640px) 180px, 100vw"
                  />
                </div>
                <div className="min-w-0 px-4 pb-4 sm:py-5 sm:pl-0 sm:pr-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <NicheBadge post={p} />
                  </div>
                  <h3 className="mt-2 text-[17px] font-extrabold leading-snug group-hover:text-primary sm:text-lg">
                    {p.title}
                  </h3>
                  {p.excerpt ? (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {p.excerpt}
                    </p>
                  ) : null}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <Meta post={p} />
                    <span
                      aria-hidden
                      className="text-sm font-bold text-primary transition-transform group-hover:translate-x-1"
                    >
                      Ler →
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {paginas > 1 && (
        <nav
          aria-label="Paginação do arquivo"
          className="mt-8 flex items-center justify-between gap-4 border-t border-border pt-4"
        >
          {pageLink(atual - 1, "← Anterior")}
          <span className="text-xs text-muted-foreground" aria-current="page">
            Página {atual} de {paginas}
          </span>
          {pageLink(atual + 1, "Próxima →")}
        </nav>
      )}
    </div>
  );
}

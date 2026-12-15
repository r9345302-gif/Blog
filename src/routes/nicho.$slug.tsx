import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  nicheCountsQuery,
  nichesQuery,
  postsQuery,
  settingsQuery,
  tagCountsQuery,
} from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import type { Post } from "@/lib/types";
import { SectionTitle, ListCard } from "@/components/blog/PostCards";
import { LoadMoreList } from "@/components/blog/LoadMoreList";
import { EmailSignup } from "@/components/blog/EmailSignup";
import { blogConfig } from "@/data/blog.config";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/nicho/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const [niches, site, settings] = await Promise.all([
      queryClient.ensureQueryData(nichesQuery()),
      loadSite(queryClient),
      queryClient.ensureQueryData(settingsQuery()),
    ]);
    const niche = niches.find((n) => n.slug === params.slug);
    if (!niche) throw notFound();
    const [totais] = await Promise.all([
      queryClient.ensureQueryData(nicheCountsQuery(niches)),
      queryClient.ensureQueryData(postsQuery({ nicheId: niche.id, limit: 12 })),
      queryClient.ensureQueryData(tagCountsQuery()),
      queryClient.ensureQueryData(postsQuery({ limit: 30 })),
    ]);
    const total = totais[niche.id] ?? 0;
    return {
      name: niche.name,
      description: niche.description,
      slug: params.slug,
      site,
      total,
      disclaimer: settings.sensitive_disclaimer?.trim() ?? "",
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return {
        meta: [{ title: "Assunto não encontrado" }, { name: "robots", content: "noindex" }],
      };
    return seoHead({
      site: loaderData.site,
      title: loaderData.name,
      description: loaderData.description || `Artigos sobre ${loaderData.name}.`,
      path: `/nicho/${loaderData.slug}`,
      // Assunto sem artigo não entra no Google; sai sozinho quando o primeiro for publicado.
      noindex: loaderData.total === 0,
    });
  },
  component: NichePage,
});

function NichePage() {
  const { slug } = Route.useParams();
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const niche = niches.find((n) => n.slug === slug);
  if (!niche) return null;

  const grupos = gruposDeAssuntos(niches, totais);
  const assunto = grupos.flatMap((g) => g.assuntos).find((a) => a.slug === slug);
  if (!assunto) return null;

  return <NicheContent assunto={assunto} grupos={grupos} />;
}

function NicheContent({
  assunto,
  grupos,
}: {
  assunto: ReturnType<typeof gruposDeAssuntos>[number]["assuntos"][number];
  grupos: ReturnType<typeof gruposDeAssuntos>;
}) {
  const { data: posts } = useSuspenseQuery(postsQuery({ nicheId: assunto.id, limit: 12 }));
  const { data: tagCounts } = useSuspenseQuery(tagCountsQuery());
  const { data: recentes } = useSuspenseQuery(postsQuery({ limit: 30 }));
  const { disclaimer } = Route.useLoaderData();

  // Só aparece o assunto-irmão e o grupo dele.
  const grupo = grupos.find((g) => g.slug === assunto.grupoSlug);
  const irmaos = (grupo?.assuntos ?? []).filter((a) => a.id !== assunto.id);
  const vizinhos = new Set(irmaos.map((a) => a.id));

  const tagsDoAssunto = tagCounts
    .filter((t) => t.assuntos.includes(assunto.slug) && t.total >= 2)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const proximos = recentes.filter((p) => p.niche_id && vizinhos.has(p.niche_id)).slice(0, 3);

  return (
    <div className="site-gutter mx-auto max-w-4xl py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-primary">Assunto</p>
      <h1 className="mt-2 text-[clamp(1.65rem,3.3vw,2.35rem)] font-black tracking-tight">
        {assunto.nome}
      </h1>

      {assunto.descricaoCurta && (
        <p className="mt-3 max-w-2xl text-lg leading-snug text-muted-foreground">
          {assunto.descricaoCurta}
        </p>
      )}

      <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {assunto.emBreve
          ? "Primeiros artigos a caminho"
          : `${assunto.total} ${assunto.total === 1 ? "artigo" : "artigos"}`}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {posts.length > 0 && (
          <section aria-label="Comece aqui" className="w-full rounded-xl border bg-card p-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary">
              Comece aqui
            </h2>
            <ol className="mt-2 list-decimal pl-5">
              {[...posts]
                .sort(
                  (a, b) =>
                    Number(b.featured) - Number(a.featured) ||
                    (a.published_at ?? "").localeCompare(b.published_at ?? ""),
                )
                .slice(0, 3)
                .map((p) => (
                  <li key={p.id}>
                    <Link
                      className="block py-2 font-semibold hover:underline"
                      to="/post/$slug"
                      params={{ slug: p.slug }}
                    >
                      {p.title}
                    </Link>
                  </li>
                ))}
            </ol>
          </section>
        )}
        <details className="group">
          <summary className="cursor-pointer text-sm font-semibold text-primary marker:content-none hover:underline">
            Saiba mais
          </summary>
          <div className="mt-3 max-w-2xl border-l-2 border-border pl-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {assunto.descricaoLonga}
            </p>
            {disclaimer && (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground/80">{disclaimer}</p>
            )}
          </div>
        </details>
      </div>

      {tagsDoAssunto.length > 0 && (
        <section aria-labelledby="niche-tags-title" className="mt-8">
          <h2 id="niche-tags-title" className="text-xs font-bold uppercase text-muted-foreground">
            Temas deste assunto · totais no site
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {tagsDoAssunto.map((t) => (
              <li key={t.slug}>
                <Link
                  to="/tag/$slug"
                  params={{ slug: t.slug }}
                  className="text-sm font-semibold hover:text-primary"
                >
                  {t.name} <span className="font-normal text-muted-foreground">{t.total}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {assunto.emBreve ? (
        <EmptyNiche assunto={assunto} proximos={proximos} />
      ) : (
        <div className="mt-12">
          <SectionTitle>Artigos</SectionTitle>
          <LoadMoreList
            key={assunto.id}
            initial={posts}
            pageSize={blogConfig.porPagina}
            filter={{ nicheId: assunto.id }}
          />
        </div>
      )}

      {irmaos.length > 0 && (
        <section aria-labelledby="other-niches-title" className="mt-16 border-t border-border pt-8">
          <h2
            id="other-niches-title"
            className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
          >
            Explore também
          </h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            {Object.entries(
              irmaos.reduce<Record<string, typeof irmaos>>((acc, a) => {
                (acc[a.grupoSlug] ||= []).push(a);
                return acc;
              }, {}),
            ).map(([slug, lista]) => (
              <div key={slug}>
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-primary">
                  {grupos.find((g) => g.slug === slug)?.nome ?? "Outros assuntos"}
                </h3>
                <ul className="mt-2">
                  {lista.map((a) => (
                    <li key={a.id}>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: a.slug }}
                        className="group flex items-baseline justify-between gap-3 border-b border-border/60 py-2 text-sm font-semibold hover:text-primary"
                      >
                        <span>
                          {a.nomeCurto}
                          {a.emBreve && (
                            <span className="ml-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              em breve
                            </span>
                          )}
                        </span>
                        <span
                          aria-hidden
                          className="text-muted-foreground group-hover:text-primary"
                        >
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Assunto ainda sem artigo: continua visível, avisa e convida (sem bloquear a leitura). */
function EmptyNiche({
  assunto,
  proximos,
}: {
  assunto: { nomeCurto: string; nome: string };
  proximos: Post[];
}) {
  return (
    <section aria-labelledby="empty-niche-title" className="mt-10 border-t border-border pt-8">
      <h2 id="empty-niche-title" className="text-xl font-bold">
        Estamos preparando os primeiros artigos sobre {assunto.nomeCurto}.
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Este assunto já está no índice, mas ainda não tem texto publicado. Deixe seu e-mail para ser
        avisado quando o primeiro sair — ou procure outro tema enquanto isso.
      </p>

      <div className="mt-5 max-w-xl">
        <EmailSignup variante="assunto" assunto={assunto.nomeCurto} />
      </div>

      {proximos.length > 0 && (
        <>
          <h3 className="mt-10 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Enquanto isso, leia
          </h3>
          <div className="mt-4 grid gap-8 md:grid-cols-3">
            {proximos.map((p) => (
              <div key={p.id} className="[&_article]:grid-cols-1">
                <ListCard
                  post={p}
                  box="(min-width: 1152px) 300px, (min-width: 768px) 33vw, 100vw"
                />
              </div>
            ))}
          </div>
        </>
      )}

      <Link
        to="/busca"
        search={{ q: "" }}
        className="mt-6 inline-block text-sm font-bold text-primary hover:underline"
      >
        Buscar em todos os assuntos →
      </Link>
    </section>
  );
}

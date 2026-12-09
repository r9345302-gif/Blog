import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nichesQuery, nicheTagStatsQuery, postsQuery } from "@/lib/api";
import { groupNiches, navLabel } from "@/lib/niche-groups";
import type { Niche } from "@/lib/types";
import { SectionTitle } from "@/components/blog/PostCards";
import { LoadMoreList } from "@/components/blog/LoadMoreList";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/nicho/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const [niches, site] = await Promise.all([queryClient.ensureQueryData(nichesQuery()), loadSite(queryClient)]);
    const niche = niches.find((n) => n.slug === params.slug);
    if (!niche) throw notFound();
    await Promise.all([
      queryClient.ensureQueryData(postsQuery({ nicheId: niche.id, limit: 12 })),
      queryClient.ensureQueryData(nicheTagStatsQuery(niche.id)),
    ]);
    return { name: niche.name, description: niche.description, slug: params.slug, site };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Assunto não encontrado" }, { name: "robots", content: "noindex" }] };
    return seoHead({
      site: loaderData.site,
      title: loaderData.name,
      description: loaderData.description || `Artigos sobre ${loaderData.name}.`,
      path: `/nicho/${loaderData.slug}`,
    });
  },
  component: NichePage,
});

function NichePage() {
  const { slug } = Route.useParams();
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const niche = niches.find((n) => n.slug === slug);
  if (!niche) return null;
  return <NicheContent niche={niche} />;
}

function NicheContent({ niche }: { niche: Niche }) {
  const { data: posts } = useSuspenseQuery(postsQuery({ nicheId: niche.id, limit: 12 }));
  const { data: popularTags } = useSuspenseQuery(nicheTagStatsQuery(niche.id));
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const others = niches.filter((n) => n.id !== niche.id);
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-primary">Assunto</p>
      <h1 className="mt-2 text-5xl font-black tracking-tight">{niche.name}</h1>
      {niche.description && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{niche.description}</p>}
      {popularTags.length > 0 && (
        <section aria-labelledby="niche-tags-title" className="mt-7">
          <h2 id="niche-tags-title" className="text-xs font-bold uppercase text-muted-foreground">Temas mais usados</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {popularTags.map(({ tag, postCount }) => (
              <li key={tag.id}>
                <Link to="/tag/$slug" params={{ slug: tag.slug }} className="text-sm font-semibold hover:text-primary">
                  #{tag.name} <span className="font-normal text-muted-foreground">{postCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-12">
        <SectionTitle>Artigos</SectionTitle>
        {posts.length === 0 ? (
          <div className="border border-border bg-card px-6 py-10 text-center">
            <p className="text-lg font-bold">Ainda não há artigos sobre este assunto.</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              O robô ainda está preparando os primeiros textos deste nicho. Enquanto isso, explore
              todos os artigos ou busque outro assunto.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/arquivo" className="inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                Ver todos os artigos
              </Link>
              <Link to="/busca" search={{ q: "" }} className="inline-flex items-center justify-center border border-input bg-background px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary">
                Buscar artigos
              </Link>
            </div>
          </div>
        ) : (
          <LoadMoreList key={niche.id} initial={posts} pageSize={12} filter={{ nicheId: niche.id }} />
        )}
      </div>
      {others.length > 0 && (
        <section aria-labelledby="other-niches-title" className="mt-16 border-t border-border pt-8">
          <h2 id="other-niches-title" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Explore também</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {groupNiches(others).map((g) => (
              <div key={g.label}>
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-primary">{g.label}</h3>
                <ul className="mt-2">
                  {g.niches.map((n) => (
                    <li key={n.id}>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: n.slug }}
                        className="group flex items-baseline justify-between gap-3 border-b border-border/60 py-2 text-sm font-semibold hover:text-primary"
                      >
                        <span>{navLabel(n)}</span>
                        <span aria-hidden className="text-muted-foreground group-hover:text-primary">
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

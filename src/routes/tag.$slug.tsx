import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { postsQuery, tagQuery, tagTotalQuery } from "@/lib/api";
import { SectionTitle } from "@/components/blog/PostCards";
import { LoadMoreList } from "@/components/blog/LoadMoreList";
import { loadSite, seoHead } from "@/lib/seo";
import { isThinTag } from "@/lib/seo-rules";

export const Route = createFileRoute("/tag/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const [tag, site, total] = await Promise.all([
      queryClient.ensureQueryData(tagQuery(params.slug)),
      loadSite(queryClient),
      queryClient.ensureQueryData(tagTotalQuery(params.slug)),
    ]);
    if (!tag) throw notFound();
    await queryClient.ensureQueryData(postsQuery({ tagSlug: params.slug, limit: 12 }));
    // A lista só traz posts publicados; com menos de 3 a tag é "fina" e não deve ir para o Google.
    return { name: tag.name, slug: params.slug, site, total, thin: isThinTag(total) };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Tag não encontrada" }, { name: "robots", content: "noindex" }] };
    return seoHead({
      site: loaderData.site,
      title: loaderData.name,
      description: `Todos os artigos marcados com ${loaderData.name}: ${loaderData.total} ${loaderData.total === 1 ? "texto" : "textos"} sobre o tema.`,
      path: `/tag/${loaderData.slug}`,
      // Tag é listagem duplicada de nicho/arquivo: fora do Google e do sitemap
      // (SEO 23/12/2026), mas navegável e seguindo links para os artigos.
      robots: "noindex,follow",
    });
  },
  component: TagPage,
});

function TagPage() {
  const { slug } = Route.useParams();
  const { data: tag } = useSuspenseQuery(tagQuery(slug));
  const { data: posts } = useSuspenseQuery(postsQuery({ tagSlug: slug, limit: 12 }));
  const { total } = Route.useLoaderData();
  return (
    <div className="site-gutter mx-auto max-w-7xl pt-[52px]">
      <p className="m-0 mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
        Tema
      </p>
      <h1 className="m-0 mb-4 text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em]">
        {tag?.name}
      </h1>
      <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {total} {total === 1 ? "artigo" : "artigos"} com este tema
      </p>
      <div className="mt-10">
        <SectionTitle>Artigos</SectionTitle>
        {total ? (
          <LoadMoreList key={slug} initial={posts} pageSize={12} filter={{ tagSlug: slug }} />
        ) : (
          <p>
            Este tema ainda não tem um guia específico.{" "}
            <Link className="font-bold underline" to="/assuntos">
              Explorar os oito assuntos
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

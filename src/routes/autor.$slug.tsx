import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { authorQuery, postsQuery } from "@/lib/api";
import { LoadMoreList } from "@/components/blog/LoadMoreList";
import { loadSite, seoHead } from "@/lib/seo";
import { authorSubtitle } from "@/lib/author-label";

export const Route = createFileRoute("/autor/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const [author, site] = await Promise.all([
      queryClient.ensureQueryData(authorQuery(params.slug)),
      loadSite(queryClient),
    ]);
    if (!author) throw notFound();
    const posts = await queryClient.ensureQueryData(postsQuery({ authorId: author.id, limit: 12 }));
    return { author, site, posts };
  },
  head: ({ loaderData: d }) => {
    if (!d)
      return { meta: [{ title: "Autor não encontrado" }, { name: "robots", content: "noindex" }] };
    const { author: a, site } = d;
    const url = site.origin ? `${site.origin}/autor/${a.slug}/` : "";
    return {
      ...seoHead({
        site,
        title: a.name,
        description: a.bio || `${a.name} — ${a.role_label || "perfil editorial"}.`,
        path: `/autor/${a.slug}`,
      }),
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": a.kind === "pessoa" ? "Person" : "Organization",
            name: a.name,
            description: a.bio,
            ...(url ? { url } : {}),
            ...(a.kind === "pessoa" && a.role_label ? { jobTitle: a.role_label } : {}),
            ...(a.avatar_url && /^https:\/\//i.test(a.avatar_url) ? { image: a.avatar_url } : {}),
            sameAs: Object.values(a.links ?? {}).filter((u) => /^https?:\/\//i.test(u)),
          }),
        },
      ],
    };
  },
  component: AuthorPage,
});

function AuthorPage() {
  const { author: a, posts } = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link to="/sobre" className="text-sm text-muted-foreground hover:text-primary">
        Sobre os autores
      </Link>
      <div className="mt-6 flex items-start gap-5">
        {a.avatar_url && /^https:\/\//i.test(a.avatar_url) && (
          <img
            src={a.avatar_url}
            alt={a.name}
            width={96}
            height={96}
            className="h-24 w-24 shrink-0 rounded-md object-cover"
          />
        )}
        <div className="min-w-0">
          <h1 className="break-words text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">{a.name}</h1>
          <p className="mt-2 text-muted-foreground">{authorSubtitle(a)}</p>
        </div>
      </div>
      {a.bio && <p className="mt-6 whitespace-pre-line leading-relaxed">{a.bio}</p>}
      {a.disclosure && (
        <p className="mt-4 whitespace-pre-line border-l-4 border-border pl-4 text-sm text-muted-foreground">
          {a.disclosure}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-4">
        {Object.entries(a.links ?? {})
          .filter(([, u]) => /^https?:\/\//i.test(u))
          .map(([label, url]) => (
            <a
              key={label}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline"
            >
              {label}
            </a>
          ))}
      </div>
      <section className="mt-12">
        <h2 className="mb-6 text-2xl font-black">Artigos</h2>
        <LoadMoreList key={a.id} initial={posts} pageSize={12} filter={{ authorId: a.id }} />
      </section>
    </div>
  );
}

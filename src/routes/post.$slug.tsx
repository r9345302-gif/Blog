import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Fragment, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { formatDate, postQuery, postsQuery, settingsQuery, authorQuery, postNavigationQuery } from "@/lib/api";
import { PostByline, AboutAuthor } from "@/components/blog/PostAuthor";
import { Cover, NicheBadge } from "@/components/blog/Cover";
import { InlineRelated } from "@/components/blog/InlineRelated";
import { SectionTitle, SideCard } from "@/components/blog/PostCards";
import { Comments } from "@/components/blog/Comments";
import { Rating } from "@/components/blog/Rating";
import { useTrackView } from "@/components/blog/useTrackView";
import { loadSite, seoHead } from "@/lib/seo";
import { withBase } from "@/lib/utils";
import { ARTICLE_ROBOTS, wasUpdated } from "@/lib/seo-rules";
import { relatedPosts } from "@/lib/related";

/** Links internos precisam do prefixo da subpasta; externos abrem em nova aba. Imagens do corpo carregam sob demanda. */
const markdownComponents: Components = {
  a: ({ href, children }) =>
    href && href.startsWith("/") && !href.startsWith("//") ? (
      <a href={withBase(href)}>{children}</a>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    ),
  // Imagem do corpo: mesma moldura suave da capa, com a legenda (que já traz o crédito) embaixo.
  img: ({ src, alt, title }) => (
    <span className="my-8 block rounded-2xl border border-border bg-muted/40 p-3 md:p-4">
      <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" className="w-full rounded-xl" />
      {title && <span className="mt-3 block px-1 text-xs leading-relaxed text-muted-foreground">{title}</span>}
    </span>
  ),
  // Citação vira destaque (o "TL;DR" do artigo): cartão claro com ícone, no lugar da barra lateral.
  blockquote: ({ children }) => (
    <aside className="my-8 rounded-2xl border border-border bg-muted/60 p-5 md:p-6">
      <div className="flex gap-3">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="mt-0.5 h-5 w-5 shrink-0 text-primary"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.5.4.8 1 .9 1.7l.1.5h5.2l.1-.5c.1-.7.4-1.3.9-1.7A6 6 0 0 0 12 3Z" />
        </svg>
        <div className="min-w-0 space-y-2">{children}</div>
      </div>
    </aside>
  ),
};

export const Route = createFileRoute("/post/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const post = await queryClient.ensureQueryData(postQuery(params.slug));
    if (!post) throw notFound();
    const site = await loadSite(queryClient);
    const tagSlug = post.tags?.[0]?.slug;
    const relatedQuery = tagSlug ? postsQuery({ tagSlug, limit: 12 }) : postsQuery({ limit: 12 });
    await Promise.all([
      queryClient.ensureQueryData(postsQuery({ nicheId: post.niche_id ?? undefined, limit: 12 })),
      queryClient.ensureQueryData(relatedQuery),
      queryClient.ensureQueryData(postNavigationQuery(post)),
    ]);
    const authorProfile = post.author_id && post.author ? await queryClient.ensureQueryData(authorQuery(post.author.slug)) : null;
    return {
      slug: post.slug,
      title: post.title,
      description: post.meta_description || post.excerpt,
      author: authorProfile?.name ?? post.author_name,
      authorProfile,
      published: post.published_at,
      modified: post.updated_at ?? post.published_at,
      image: post.cover_url || "",
      image2: post.cover_thumb_url || "",
      site,
      tags: (post.tags ?? []).map((t) => t.name),
      imageAlt: post.cover_alt?.trim() || post.title,
      nicheName: post.niche?.name ?? "",
      nicheSlug: post.niche?.slug ?? "",
      wordCount: post.word_count || post.content.split(/\s+/).filter(Boolean).length,
    };
  },
  head: ({ loaderData: d }) => {
    if (!d) return { meta: [{ title: "Artigo não encontrado" }, { name: "robots", content: "noindex" }] };
    const seo = seoHead({
      site: d.site,
      title: d.title,
      description: d.description,
      path: `/post/${d.slug}`,
      type: "article",
      image: d.image,
      robots: ARTICLE_ROBOTS,
      imageAlt: d.image ? d.imageAlt : undefined,
      articleSection: d.nicheName || undefined,
      articleTags: d.tags,
    });
    const origin = d.site.origin;
    const url = origin ? `${origin}/post/${d.slug}` : "";
    const updated = wasUpdated(d.published, d.modified);
    const abs = (u: string) => (/^https?:\/\//i.test(u) ? u : "");
    const image = abs(d.image);
    const logo = abs(d.site.ogImage);
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: d.title,
      description: d.description,
      author: {
        "@type": d.authorProfile && d.authorProfile.kind !== "pessoa" ? "Organization" : "Person", name: d.author,
        ...(d.authorProfile && origin ? { url: `${origin}/autor/${d.authorProfile.slug}` } : {}),
      },
      datePublished: d.published,
      ...(updated ? { dateModified: d.modified } : {}),
      ...(image ? { image: [image] } : {}),
      inLanguage: d.site.lang,
      keywords: d.tags.join(", "),
      ...(d.nicheName ? { articleSection: d.nicheName } : {}),
      ...(d.wordCount ? { wordCount: d.wordCount } : {}),
      publisher: {
        "@type": "Organization",
        name: d.site.name,
        ...(origin ? { url: `${origin}/` } : {}),
        ...(logo ? { logo: { "@type": "ImageObject", url: logo } } : {}),
      },
      ...(url ? { mainEntityOfPage: url } : {}),
    };
    const crumbs = [
      { name: "Início", item: origin ? `${origin}/` : "" },
      ...(d.nicheSlug ? [{ name: d.nicheName, item: origin ? `${origin}/nicho/${d.nicheSlug}` : "" }] : []),
      { name: d.title, item: url },
    ];
    const breadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, ...(c.item ? { item: c.item } : {}) })),
    };
    return {
      meta: [
        ...seo.meta,
        { name: "author", content: d.author },
        { property: "article:published_time", content: d.published ?? "" },
        ...(updated && d.modified ? [{ property: "article:modified_time", content: d.modified }] : []),
      ],
      links: [
        ...seo.links,
        // A capa é o LCP desta página: começar o download antes do resto evita os ~3 s de espera.
        ...(image
          ? [
              {
                rel: "preload",
                as: "image",
                href: image,
                ...(d.image2 ? { imageSrcSet: `${d.image2} 960w, ${image} 2048w`, imageSizes: "100vw" } : {}),
                fetchPriority: "high" as const,
              },
            ]
          : []),
      ],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(jsonLd) },
        { type: "application/ld+json", children: JSON.stringify(breadcrumbLd) },
      ],
    };
  },
  component: PostPage,
});

function PostPage() {
  const { authorProfile } = Route.useLoaderData();
  const { slug } = Route.useParams();
  const { data: post } = useSuspenseQuery(postQuery(slug));
  const { data: nicheCandidates } = useSuspenseQuery(postsQuery({ nicheId: post?.niche_id ?? undefined, limit: 12 }));
  const tagSlug = post?.tags?.[0]?.slug;
  const { data: taggedCandidates } = useSuspenseQuery(tagSlug ? postsQuery({ tagSlug, limit: 12 }) : postsQuery({ limit: 12 }));
  const { data: navigation } = useSuspenseQuery(postNavigationQuery({
    id: post?.id ?? "",
    niche_id: post?.niche_id ?? null,
    published_at: post?.published_at ?? null,
  }));
  const { data: settings } = useSuspenseQuery(settingsQuery());
  useTrackView(post?.id ?? "", `/post/${slug}`);
  if (!post) return null;
  const others = nicheCandidates.filter((candidate) => candidate.id !== post.id).slice(0, 5);
  const sidebarIds = new Set(others.map((candidate) => candidate.id));
  const relatedCandidates = [...nicheCandidates, ...taggedCandidates];
  const moreToRead = relatedPosts(post, relatedCandidates, { limit: relatedCandidates.length })
    .filter((candidate) => !sidebarIds.has(candidate.id))
    .slice(0, 3);
  const minutes = Math.max(1, Math.round((post.word_count || post.content.split(/\s+/).length) / 220));
  // O texto é dividido por seção (##) só para encaixar o bloco de imagens no meio. A divisão é
  // conservadora: nada de tabela/lista atravessa um H2 no que o robô escreve.
  const secoes = post.content.split(/(?=^## )/m);
  const totalSecoes = secoes.length - 1;
  const meioAt = totalSecoes >= 6 ? 4 : Math.max(1, Math.floor(totalSecoes / 2));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid gap-12 lg:grid-cols-[1fr_300px]">
        <article>
          {post.niche && (
            <nav aria-label="Trilha de navegação" className="mb-3 text-xs text-muted-foreground">
              <Link to="/" className="hover:text-primary">Início</Link>
              <span className="mx-1.5">›</span>
              <Link to="/nicho/$slug" params={{ slug: post.niche.slug }} className="hover:text-primary">{post.niche.name}</Link>
            </nav>
          )}
          <NicheBadge post={post} />
          <h1 className="mt-3 text-4xl font-black leading-[1.1] tracking-tight md:text-5xl">{post.title}</h1>
          {post.excerpt && <p className="mt-4 font-serif text-xl text-muted-foreground">{post.excerpt}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <PostByline post={post} />
            <span>·</span>
            <time dateTime={post.published_at ?? undefined}>{formatDate(post.published_at)}</time>
            {wasUpdated(post.published_at, post.updated_at) && (
              <>
                <span>·</span>
                <span>
                  Atualizado em <time dateTime={post.updated_at ?? undefined}>{formatDate(post.updated_at ?? null)}</time>
                </span>
              </>
            )}
            <span>·</span>
            <span>{minutes} min de leitura</span>
          </div>
          <figure className="mt-8 rounded-2xl border border-border bg-muted/40 p-3 md:p-4">
            <Cover post={post} size="lg" full className="aspect-[21/9] rounded-xl" />
            {post.cover_url && (settings.cover_caption?.trim() || post.cover_credit?.trim()) && (
              <figcaption className="mt-3 flex flex-wrap items-baseline gap-x-3 px-1 text-xs text-muted-foreground">
                {settings.cover_caption?.trim() && <span>{settings.cover_caption}</span>}
                {post.cover_credit?.trim() && <span>{post.cover_credit}</span>}
              </figcaption>
            )}
          </figure>
          <div className="prose-article mt-10">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
              {secoes[0] ?? post.content}
            </ReactMarkdown>
            {secoes.slice(1).map((trecho, i) => (
              <Fragment key={i}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {trecho}
                </ReactMarkdown>
                {i === meioAt - 1 && <InlineRelated posts={moreToRead} />}
              </Fragment>
            ))}
          </div>
          {!!post.tags?.length && (
            <div className="mt-10 flex flex-wrap gap-2">
              {post.tags.map((t) => (
                <Link key={t.id} to="/tag/$slug" params={{ slug: t.slug }} className="border px-3 py-1 text-xs font-semibold hover:border-primary hover:text-primary">
                  #{t.name}
                </Link>
              ))}
            </div>
          )}
          {authorProfile && <AboutAuthor author={authorProfile} />}
          {settings.ai_disclosure?.trim() && (
            <p className="mt-8 border-l-4 border-border pl-4 text-sm text-muted-foreground">{settings.ai_disclosure}</p>
          )}
          {moreToRead.length > 0 && (
            <section aria-labelledby="related-posts-title" className="mt-10 border-t border-border pt-7">
              <h2 id="related-posts-title" className="text-xl font-bold">Leia também</h2>
              <ul className="mt-4 space-y-4">
                {moreToRead.map((item) => (
                  <li key={item.id}>
                    <Link to="/post/$slug" params={{ slug: item.slug }} className="font-semibold hover:text-primary">{item.title}</Link>
                    {item.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.excerpt}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(navigation.previous || navigation.next) && (
            <nav aria-label="Navegação entre artigos" className="mt-8 grid gap-4 border-t border-border pt-6 sm:grid-cols-2">
              {navigation.previous ? (
                <Link to="/post/$slug" params={{ slug: navigation.previous.slug }} className="min-w-0 border-l-2 border-border px-4 py-2 hover:border-primary">
                  <span className="block text-xs text-muted-foreground">Artigo anterior</span>
                  <span className="mt-1 block font-semibold">{navigation.previous.title}</span>
                </Link>
              ) : <span />}
              {navigation.next && (
                <Link to="/post/$slug" params={{ slug: navigation.next.slug }} className="min-w-0 border-l-2 border-border px-4 py-2 hover:border-primary sm:text-right">
                  <span className="block text-xs text-muted-foreground">Próximo artigo</span>
                  <span className="mt-1 block font-semibold">{navigation.next.title}</span>
                </Link>
              )}
            </nav>
          )}
          <Rating postId={post.id} />
          <Comments postId={post.id} />
        </article>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <SectionTitle>Leia também</SectionTitle>
          {others.map((p) => (
            <SideCard key={p.id} post={p} />
          ))}
        </aside>
      </div>
    </div>
  );
}

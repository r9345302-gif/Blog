import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Bookmark, Check, Link2, Share2 } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  formatDate,
  postQuery,
  postsQuery,
  settingsQuery,
  authorQuery,
  postNavigationQuery,
} from "@/lib/api";
import { PostByline, AboutAuthor } from "@/components/blog/PostAuthor";
import { PostHero, PostCoverCredit, PostFacts } from "@/components/blog/PostHero";
import { ListCard } from "@/components/blog/PostCards";
import { Comments } from "@/components/blog/Comments";
import {
  BarraProgressoLeitura,
  CorpoDoArtigo,
  montarSumario,
  SumarioLateral,
} from "@/components/blog/ArticleBody";
import { EmailSignup } from "@/components/blog/EmailSignup";
import { revisaoPorSlug } from "@/lib/edicao";
import { useTrackView } from "@/components/blog/useTrackView";
import { loadSite, seoHead } from "@/lib/seo";
import { ARTICLE_ROBOTS, wasUpdated } from "@/lib/seo-rules";
import { relatedPosts } from "@/lib/related";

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
    const authorProfile =
      post.author_id && post.author
        ? await queryClient.ensureQueryData(authorQuery(post.author.slug))
        : null;
    return {
      slug: post.slug,
      title: post.title,
      description: post.meta_description || post.excerpt,
      author: authorProfile?.name ?? post.author_name,
      authorProfile,
      published: post.published_at,
      modified: post.updated_at ?? post.published_at,
      image:
        post.cover_url?.startsWith("/") && site.origin
          ? new URL(post.cover_url, site.origin).href
          : post.cover_url || "",
      image2: post.cover_thumb_url || "",
      site,
      tags: (post.tags ?? []).map((t) => t.name),
      imageAlt: post.cover_alt?.trim() || post.title,
      nicheName: post.niche?.name ?? "",
      nicheSlug: post.niche?.slug ?? "",
    };
  },
  head: ({ loaderData: d }) => {
    if (!d)
      return { meta: [{ title: "Artigo não encontrado" }, { name: "robots", content: "noindex" }] };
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
    const url = origin ? `${origin}/post/${d.slug}/` : "";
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
        "@type": d.authorProfile && d.authorProfile.kind !== "pessoa" ? "Organization" : "Person",
        name: d.author,
        ...(d.authorProfile && origin ? { url: `${origin}/autor/${d.authorProfile.slug}/` } : {}),
      },
      datePublished: d.published,
      ...(updated ? { dateModified: d.modified } : {}),
      ...(image ? { image: [image] } : {}),
      inLanguage: d.site.lang,
      keywords: d.tags.join(", "),
      ...(d.nicheName ? { articleSection: d.nicheName } : {}),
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
      ...(d.nicheSlug
        ? [{ name: d.nicheName, item: origin ? `${origin}/nicho/${d.nicheSlug}/` : "" }]
        : []),
      { name: d.title, item: url },
    ];
    const breadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        ...(c.item ? { item: c.item } : {}),
      })),
    };
    return {
      meta: [
        ...seo.meta,
        { name: "author", content: d.author },
        { property: "og:type", content: "article" },
        { property: "article:published_time", content: d.published ?? "" },
        ...(updated && d.modified
          ? [{ property: "article:modified_time", content: d.modified }]
          : []),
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
                ...(d.image2
                  ? { imageSrcSet: `${d.image2} 960w, ${image} 2048w`, imageSizes: "100vw" }
                  : {}),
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

/** Botões do MVP na linha de autoria: salvar (lista local), compartilhar
 * (Web Share do aparelho, com cópia do link como reserva) e copiar o link.
 * Tudo no navegador, sem backend — o "salvo" vive no localStorage. */
function ShareRow({ slug, title }: { slug: string; title: string }) {
  const [salvo, setSalvo] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    try {
      setSalvo(localStorage.getItem(`pauta:salvo:${slug}`) === "1");
    } catch {
      /* modo privado */
    }
  }, [slug]);
  const url = () => `${window.location.origin}${window.location.pathname.replace(/\/$/, "")}/`;
  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(url());
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setNotice("Para copiar, selecione o endereço na barra do navegador.");
    }
  }
  async function compartilhar() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: url() });
        return;
      } catch {
        return; // usuário cancelou o menu do aparelho
      }
    }
    copiarLink();
  }
  function salvar() {
    const novo = !salvo;
    try {
      if (novo) localStorage.setItem(`pauta:salvo:${slug}`, "1");
      else localStorage.removeItem(`pauta:salvo:${slug}`);
      setSalvo(novo);
      setNotice(novo ? "Salvo neste navegador. Veja em Artigos → Salvos." : "Removido dos salvos.");
    } catch {
      setNotice("Este navegador não permitiu salvar o artigo.");
    }
  }
  const btn =
    "flex h-[38px] w-[38px] items-center justify-center rounded-full border border-border bg-card text-sm text-muted-foreground transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2 sm:ml-auto [&_button]:size-11 [&_svg]:size-4">
      <button
        type="button"
        onClick={salvar}
        aria-label={salvo ? "Remover dos salvos" : "Salvar artigo"}
        title={salvo ? "Remover dos salvos" : "Salvar artigo"}
        aria-pressed={salvo}
        className={`${btn} ${salvo ? "border-primary text-primary" : ""}`}
      >
        <Bookmark aria-hidden fill={salvo ? "currentColor" : "none"} />
      </button>
      <button
        type="button"
        onClick={compartilhar}
        aria-label="Compartilhar artigo"
        title="Compartilhar artigo"
        className={btn}
      >
        <Share2 aria-hidden />
      </button>
      <button
        type="button"
        onClick={copiarLink}
        aria-label="Copiar link do artigo"
        title="Copiar link do artigo"
        className={btn}
      >
        {copiado ? <Check aria-hidden /> : <Link2 aria-hidden />}
      </button>
      <span className="text-xs empty:hidden" role="status" aria-live="polite">
        {copiado ? "Link copiado" : notice}
      </span>
    </div>
  );
}

function PostPage() {
  const { authorProfile } = Route.useLoaderData();
  const { slug } = Route.useParams();
  const { data: post } = useSuspenseQuery(postQuery(slug));
  const { data: nicheCandidates } = useSuspenseQuery(
    postsQuery({ nicheId: post?.niche_id ?? undefined, limit: 12 }),
  );
  const tagSlug = post?.tags?.[0]?.slug;
  const { data: taggedCandidates } = useSuspenseQuery(
    tagSlug ? postsQuery({ tagSlug, limit: 12 }) : postsQuery({ limit: 12 }),
  );
  const { data: navigation } = useSuspenseQuery(
    postNavigationQuery({
      id: post?.id ?? "",
      niche_id: post?.niche_id ?? null,
      published_at: post?.published_at ?? null,
    }),
  );
  const { data: settings } = useSuspenseQuery(settingsQuery());
  useTrackView(post?.id ?? "", `/post/${slug}`);

  const sumario = useMemo(() => montarSumario(post?.content ?? ""), [post?.content]);
  const revisao = revisaoPorSlug(slug);

  if (!post) return null;

  const relatedCandidates = [...nicheCandidates, ...taggedCandidates];
  const porId = new Map(relatedCandidates.map((candidate) => [candidate.id, candidate]));
  // Sem excluir os posts do assunto: a sidebar não exibe lista de posts, então
  // a exclusão antiga só esvaziava o "Leia também" (com 7 posts no ar, quase
  // nunca sobrava nada). O ranking de relatedPosts já prioriza mesmo assunto/tag.
  const moreToRead = relatedPosts(post, relatedCandidates, { limit: relatedCandidates.length })
    .map((candidate) => porId.get(candidate.id))
    .filter((candidate): candidate is (typeof relatedCandidates)[number] => !!candidate)
    .slice(0, 3);
  const minutes = Math.max(
    1,
    Math.round((post.word_count || post.content.split(/\s+/).length) / 220),
  );
  const capa = [settings.cover_caption?.trim(), post.cover_credit?.trim()]
    .filter(Boolean)
    .join(" — ");

  return (
    <>
      <BarraProgressoLeitura />
      <PostHero post={post} />
      <PostCoverCredit>{capa}</PostCoverCredit>

      <div className="site-gutter mx-auto max-w-6xl pb-10 pt-4">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="min-w-0 [overflow-wrap:anywhere]">
            {/* Linha de autoria do MVP: avatar do autor, autor, tempo de leitura
                e datas — sem contagem de palavras — e os botões de salvar,
                compartilhar e copiar link à direita. */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm text-muted-foreground">
              <span
                aria-hidden
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-[15px] font-black text-primary-foreground"
              >
                {((post.author?.name ?? post.author_name).trim().charAt(0) || "P").toUpperCase()}
              </span>
              <span>Por</span>
              <PostByline post={post} />
              <span aria-hidden>·</span>
              <span>{minutes} min de leitura</span>
              {post.published_at && (
                <>
                  <span aria-hidden>·</span>
                  <span>
                    Publicado em{" "}
                    <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>
                  </span>
                </>
              )}
              {wasUpdated(post.published_at, post.updated_at) && (
                <>
                  <span aria-hidden>·</span>
                  <span>
                    Atualizado em{" "}
                    <time dateTime={post.updated_at ?? undefined}>
                      {formatDate(post.updated_at ?? null)}
                    </time>
                  </span>
                </>
              )}
              <ShareRow key={post.slug} slug={post.slug} title={post.title} />
            </div>

            {/* Faixa de números: no desktop já aqui, em uma linha; no celular entra depois do 1º parágrafo. */}
            <div className="hidden md:block">
              <PostFacts facts={post.hero_facts} />
            </div>

            <CorpoDoArtigo
              markdown={post.content}
              sumario={sumario}
              aposPrimeiro={
                <div className="md:hidden">
                  <PostFacts facts={post.hero_facts} />
                </div>
              }
            />

            {revisao && (
              <Link
                className="mt-8 inline-flex rounded-full bg-ink px-5 py-3 font-bold text-ink-foreground"
                to="/ferramentas"
                hash={revisao[4]}
              >
                {revisao[4] === "modelos" ? "Ver modelos de mensagem" : "Simular com meus valores"}{" "}
                →
              </Link>
            )}
            {!!post.tags?.length && (
              <div className="mt-10 flex flex-wrap gap-2">
                {post.tags.slice(0, 4).map((t) => (
                  <Link
                    key={t.id}
                    to="/tag/$slug"
                    params={{ slug: t.slug }}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-border px-4 py-2 text-[13px] font-bold hover:border-primary hover:text-primary"
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            )}

            {authorProfile && <AboutAuthor author={authorProfile} />}
            {settings.ai_disclosure?.trim() && (
              <p className="mt-8 border-l-4 border-border pl-4 text-sm text-muted-foreground">
                {settings.ai_disclosure}
              </p>
            )}

            {moreToRead.length > 0 && (
              <section
                aria-labelledby="related-posts-title"
                className="mt-10 border-t border-border pt-7"
              >
                <h2
                  id="related-posts-title"
                  className="text-[clamp(1.5rem,2.6vw,2rem)] font-black tracking-tight"
                >
                  Leia <span className="font-serif font-medium italic text-primary">também</span>
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {moreToRead.map((item) => (
                    <ListCard key={item.id} post={item} />
                  ))}
                </div>
              </section>
            )}

            {(navigation.previous || navigation.next) && (
              <nav
                aria-label="Navegação entre artigos"
                className="mt-8 grid gap-4 border-t border-border pt-6 sm:grid-cols-2"
              >
                {navigation.previous ? (
                  <Link
                    to="/post/$slug"
                    params={{ slug: navigation.previous.slug }}
                    className="min-w-0 rounded-[18px] border border-border bg-card p-5 shadow-sm transition hover:border-primary"
                  >
                    <span className="block text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
                      ← Artigo anterior
                    </span>
                    <span className="mt-1.5 block text-[15.5px] font-semibold leading-snug">
                      {navigation.previous.title}
                    </span>
                  </Link>
                ) : (
                  <span />
                )}
                {navigation.next && (
                  <Link
                    to="/post/$slug"
                    params={{ slug: navigation.next.slug }}
                    className="min-w-0 rounded-[18px] border border-border bg-card p-5 shadow-sm transition hover:border-primary sm:text-right"
                  >
                    <span className="block text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
                      Próximo artigo →
                    </span>
                    <span className="mt-1.5 block text-[15.5px] font-semibold leading-snug">
                      {navigation.next.title}
                    </span>
                  </Link>
                )}
              </nav>
            )}

            <Comments postId={post.id} />
          </article>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
            <SumarioLateral itens={sumario} />
            <EmailSignup variante="artigo" assunto={post.niche?.name} />
          </aside>
        </div>
      </div>
    </>
  );
}

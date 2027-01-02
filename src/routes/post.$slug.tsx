import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Bookmark, Check, Link2, Share2 } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  formatDate,
  postQuery,
  postsQuery,
  settingsQuery,
  authorQuery,
  postNavigationQuery,
} from "@/lib/api";
import { PostByline, AboutAuthor, AboutAuthorPadrao } from "@/components/blog/PostAuthor";
import { PostHero, PostCoverCredit, PostFacts } from "@/components/blog/PostHero";
import { ListCard, SectionTitle, minutosDeLeitura } from "@/components/blog/PostCards";
import {
  ContinueLendo,
  RotuloComSeta,
  btnPrimary,
  btnPrimaryCard,
} from "@/components/blog/Reading";
import { nomeCurto } from "@/lib/taxonomy";
import { alternarSalvo, useSalvo } from "@/lib/salvos";
import {
  BarraProgressoLeitura,
  CorpoDoArtigo,
  montarSumario,
  SumarioLateral,
  SumarioRecolhivel,
} from "@/components/blog/ArticleBody";
import { revisaoPorSlug } from "@/lib/edicao";
import { useTrackView } from "@/components/blog/useTrackView";
import { InlineRelated } from "@/components/blog/InlineRelated";
import { loadSite, seoHead } from "@/lib/seo";
import { ARTICLE_ROBOTS } from "@/lib/seo-rules";
import { relatedPosts } from "@/lib/related";

export const Route = createFileRoute("/post/$slug")({
  loader: async ({ context: { queryClient }, params }) => {
    const post = await queryClient.ensureQueryData(postQuery(params.slug));
    if (!post) throw notFound();
    const site = await loadSite(queryClient);
    const tagSlug = post.tags?.[0]?.slug;
    const relatedQuery = tagSlug ? postsQuery({ tagSlug, limit: 8 }) : postsQuery({ limit: 8 });
    // Só os candidatos que o ranking usa (mesmo nicho + mesma tag + recentes):
    // carregar 60 posts aqui inchava o HTML pré-renderizado com metadados de
    // artigos que nunca aparecem na página.
    const nicheQuery = post.niche_id
      ? postsQuery({ nicheId: post.niche_id, limit: 8 })
      : postsQuery({ limit: 8 });
    await Promise.all([
      queryClient.ensureQueryData(nicheQuery),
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
      site,
      tags: (post.tags ?? []).map((t) => t.name),
      imageAlt: post.cover_alt?.trim() || post.title,
      nicheName: post.niche ? nomeCurto(post.niche.slug, post.niche.name) : "",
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
    // Sem dateModified: mesmo com o patch 013, a manutenção em lote
    // (links-alvo, meta, correções) toca updated_at em dezenas de artigos
    // no mesmo dia — frescor em massa é sinal desonesto (SEO 26/12/2026).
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
      ...(image ? { image: [image] } : {}),
      inLanguage: d.site.lang,
      ...(d.tags.length ? { keywords: d.tags.join(", ") } : {}),
      ...(d.nicheName ? { articleSection: d.nicheName } : {}),
      ...(origin ? { isPartOf: { "@id": `${origin}/#website` } } : {}),
      publisher: {
        "@type": "Organization",
        ...(origin ? { "@id": `${origin}/#organization` } : {}),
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
        { property: "article:published_time", content: d.published ?? "" },
      ],
      // Sem preload manual da capa: o React já emite o preload a partir do
      // <img fetchPriority="high"> do hero, com o mesmo srcset. O preload
      // manual duplicava a tag (e com descritor de largura diferente).
      links: [...seo.links],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(jsonLd) },
        { type: "application/ld+json", children: JSON.stringify(breadcrumbLd) },
      ],
    };
  },
  component: PostPage,
});

/**
 * Botões do MVP na linha de autoria, com rótulos visíveis: Salvar (lista
 * local, sincronizada com header/home/Comece por aqui), Compartilhar (Web
 * Share, com cópia como reserva) e Copiar link com a URL pública real.
 * Se a cópia automática falhar, mostra o endereço para cópia manual.
 */
function ShareRow({
  slug,
  title,
  urlPublica,
  sobreCapa = false,
}: {
  slug: string;
  title: string;
  urlPublica: string;
  sobreCapa?: boolean;
}) {
  const [salvo] = useSalvo(slug);
  const [copiado, setCopiado] = useState(false);
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  const url = () => urlPublica;

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(url());
      setManual("");
      setNotice(`Link do artigo no blog real copiado: ${url()}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setManual(url());
      setNotice(
        "Não consegui copiar automaticamente. Copie o endereço manualmente abaixo — nada foi copiado ainda.",
      );
    }
  }
  async function compartilhar() {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `${title} — Pauta`, url: url() });
        setNotice("Obrigado por compartilhar!");
        return;
      } catch {
        setNotice("Compartilhamento cancelado — nada foi enviado.");
        return;
      }
    }
    setNotice(
      `Este navegador não tem compartilhamento direto, então copiei o link do artigo no blog real: ${url()}`,
    );
    copiarLink();
  }
  function salvar() {
    const novo = alternarSalvo(slug);
    if (novo === null) {
      setNotice(
        "Artigo marcado como salvo nesta sessão, mas este navegador não permitiu guardar para recarregar.",
      );
      return;
    }
    setNotice(
      novo ? "Salvo neste navegador. Veja em Comece por aqui → Salvos." : "Removido dos salvos.",
    );
  }
  const btn = sobreCapa
    ? "inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-white/70 bg-black/40 px-[18px] py-2.5 text-[15px] font-bold text-white backdrop-blur-sm transition hover:border-white hover:bg-black/60"
    : "inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-foreground bg-transparent px-[18px] py-2.5 text-[15px] font-bold text-foreground transition hover:border-primary hover:text-orange-text";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onClick={salvar}
        aria-pressed={salvo}
        className={`${btn} ${
          salvo
            ? sobreCapa
              ? "border-transparent bg-primary-btn text-white hover:bg-primary-btn-hover"
              : "border-primary bg-callout text-callout-foreground hover:text-callout-foreground"
            : ""
        }`}
      >
        <Bookmark
          className="h-[17px] w-[17px]"
          aria-hidden
          fill={salvo ? "currentColor" : "none"}
        />
        {salvo ? "Salvo" : "Salvar"}
      </button>
      <button type="button" onClick={compartilhar} className={btn}>
        <Share2 className="h-[17px] w-[17px]" aria-hidden />
        Compartilhar
      </button>
      <button type="button" onClick={copiarLink} className={btn}>
        {copiado ? (
          <Check className="h-[17px] w-[17px]" aria-hidden />
        ) : (
          <Link2 className="h-[17px] w-[17px]" aria-hidden />
        )}
        {copiado ? "Link copiado" : "Copiar link"}
      </button>
      <span
        className={`w-full text-[13.5px] font-semibold empty:hidden ${
          sobreCapa ? "text-[#f3e7d7]" : "text-muted-foreground"
        }`}
        role="status"
        aria-live="polite"
      >
        {copiado ? "Link copiado." : notice}
      </span>
      {manual && (
        <div className="w-full rounded-[18px] border border-border bg-surface-2 p-4 text-foreground">
          <label htmlFor="copia-manual" className="mb-1.5 block font-bold">
            Copie o endereço manualmente
          </label>
          <input
            id="copia-manual"
            readOnly
            value={manual}
            onFocus={(e) => e.target.select()}
            className="h-11 w-full rounded-[12px] border-[1.5px] border-foreground bg-card px-3.5 text-base text-foreground"
          />
          <p className="m-0 mt-2 text-[13.5px] leading-[1.55] text-muted-foreground">
            A cópia automática não funcionou neste navegador. Selecione o endereço acima e copie com
            o teclado ou com um toque longo.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Comentários só entram (código + consulta ao Supabase) quando a seção se
 * aproxima da tela: é conteúdo do fim da página e não pode competir com a
 * capa, as fontes e o texto no carregamento inicial. O placeholder mantém
 * título e âncora no HTML pré-renderizado, sem salto de layout.
 */
const CommentsLazy = lazy(() =>
  import("@/components/blog/Comments").then((m) => ({ default: m.Comments })),
);

function CommentsDeferred({ postId }: { postId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [perto, setPerto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setPerto(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setPerto(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const placeholder = (
    <section
      id="comentarios"
      aria-labelledby="comentarios-titulo"
      className="mt-16 scroll-mt-24 border-t-2 border-foreground pt-7 shadow-[0_-7px_0_-6px_var(--color-foreground)]"
    >
      <h2 id="comentarios-titulo" className="m-0 text-[28px] font-extrabold">
        Comentários
      </h2>
      <p className="m-0 mt-2.5 max-w-[640px] leading-[1.6] text-muted-foreground">
        Você não precisa de conta para ler. Para comentar, deixe seu nome e a sua experiência —
        pode ajudar quem está lendo agora.
      </p>
    </section>
  );
  return (
    <div ref={ref}>
      {perto ? (
        <Suspense fallback={placeholder}>
          <CommentsLazy postId={postId} />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
}

function PostPage() {
  const { authorProfile, site } = Route.useLoaderData();
  const { slug } = Route.useParams();
  const { data: post } = useSuspenseQuery(postQuery(slug));
  const { data: nicheCandidates } = useSuspenseQuery(
    post?.niche_id ? postsQuery({ nicheId: post.niche_id, limit: 8 }) : postsQuery({ limit: 8 }),
  );
  const tagSlug = post?.tags?.[0]?.slug;
  const { data: taggedCandidates } = useSuspenseQuery(
    tagSlug ? postsQuery({ tagSlug, limit: 8 }) : postsQuery({ limit: 8 }),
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
  const moreToRead = relatedPosts(post, relatedCandidates, { limit: relatedCandidates.length })
    .map((candidate) => porId.get(candidate.id))
    .filter((candidate): candidate is (typeof relatedCandidates)[number] => !!candidate)
    .slice(0, 3);
  const minutes = minutosDeLeitura(post);
  const capa = [settings.cover_caption?.trim(), post.cover_credit?.trim()]
    .filter(Boolean)
    .join(" — ");
  const proximoGuia = navigation.next ?? moreToRead[0];
  const trilha = [post, ...(proximoGuia ? [proximoGuia] : []), ...moreToRead]
    .filter((item, i, lista) => lista.findIndex((x) => x.id === item.id) === i)
    .slice(0, 4);
  const nomeAutor = post.author?.name ?? post.author_name;
  const sobreCapa = !!post.cover_url;
  const aviso =
    "Conteúdo educacional: este artigo ajuda você a organizar as próprias finanças, mas não substitui orientação financeira individual. Antes de decisões importantes — dívidas, investimentos, contratos — considere conversar com um profissional habilitado. Produzido com apoio de IA e revisão editorial.";

  return (
    <>
      <BarraProgressoLeitura />
      {/* Capa como fundo do bloco inicial, de canto a canto; a linha de
          autoria (avatar, nome, datas, tempo e Salvar/Compartilhar/Copiar
          link, entre filetes) vai dentro do hero, sobre a imagem. */}
      <PostHero post={post}>
        <div
          className={`mt-7 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-3 border-y py-4 text-center ${
            sobreCapa ? "border-white/35" : "border-border"
          }`}
        >
          <span
            aria-hidden
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-primary-btn text-[17px] font-black text-white"
          >
            {(nomeAutor.trim().charAt(0) || "P").toUpperCase()}
          </span>
          <div className="min-w-0">
            <PostByline post={post} sobreCapa={sobreCapa} />
            <p
              className={`m-0 text-[14px] font-semibold ${
                sobreCapa ? "text-[#f3e7d7]" : "text-muted-foreground"
              }`}
            >
              {post.published_at && (
                <>
                  Publicado em{" "}
                  <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>
                </>
              )}
              {" · "}
              {minutes} min de leitura
            </p>
          </div>
          <ShareRow
            key={post.slug}
            slug={post.slug}
            title={post.title}
            sobreCapa={sobreCapa}
            urlPublica={`${site.origin || "https://pautablog.com.br"}/post/${post.slug}/`}
          />
        </div>
      </PostHero>

      <div className="site-gutter mx-auto max-w-7xl">
        <PostCoverCredit>{capa}</PostCoverCredit>
      </div>

      <div className="site-gutter mx-auto max-w-7xl">
        {/* Colunas da referência aprovada (02/01/2027): texto de 680px à
            esquerda, lateral larga de 340px à direita, vão de 56px. Abaixo
            de 1190px a lateral não cabe sem apertar o texto: uma coluna. */}
        <div className="mx-auto mt-11 grid max-w-[680px] gap-10 min-[1190px]:max-w-none min-[1190px]:grid-cols-[minmax(0,680px)_340px] min-[1190px]:justify-center min-[1190px]:gap-14">
          {/* Lateral à direita, sem rolagem interna: durante o artigo o
              sumário de tópicos acompanha a leitura (sticky no topo, pilha
              mais alta que a tela); só no trecho final o sticky libera e a
              sidebar desce junto com a página, revelando os cartões de
              baixo, e para no fim do artigo — antes do "Leia também", que
              fica em largura total, sem sidebar. max-[1189px]:hidden em vez
              de hidden + variante: nenhuma regra base pode vencer a
              responsiva e sumir com a lateral (defeito de 29/12). */}
          <aside className="flex min-w-0 flex-col gap-[18px] max-[1189px]:hidden min-[1190px]:order-2 min-[1190px]:sticky min-[1190px]:top-7 min-[1190px]:self-start">
            <SumarioLateral itens={sumario} />
            <div className="rounded-[18px] bg-dark-card p-[24px] text-dark-card-ink">
              <h2 className="m-0 mb-2 text-[20px] font-extrabold">Depois deste guia</h2>
              <p className="m-0 mb-4 text-[14.5px] leading-[1.55] text-dark-card-muted">
                {post.niche
                  ? `Continue em ${nomeCurto(post.niche.slug, post.niche.name)}, sem precisar procurar o próximo passo.`
                  : "Continue na mesma frente, sem precisar procurar."}
              </p>
              {proximoGuia && (
                <Link
                  to="/post/$slug"
                  params={{ slug: proximoGuia.slug }}
                  className={`${btnPrimaryCard} w-full min-w-0 justify-start px-4 text-left text-[15px]`}
                >
                  <span className="min-w-0">
                    Ler: {proximoGuia.title}{" "}
                    <span className="whitespace-nowrap">
                      (
                      {minutosDeLeitura(
                        proximoGuia as { word_count?: number | null; content?: string },
                      )}{" "}
                      min) →
                    </span>
                  </span>
                </Link>
              )}
              {post.niche && (
                <Link
                  to="/nicho/$slug"
                  params={{ slug: post.niche.slug }}
                  className="mt-2 inline-flex min-h-[44px] items-center px-1 py-2.5 font-extrabold text-orange-text hover:underline"
                >
                  <RotuloComSeta
                    texto={`Ver a trilha de ${nomeCurto(post.niche.slug, post.niche.name)}`}
                  />
                </Link>
              )}
            </div>
            {post.niche && trilha.length > 1 && (
              <div className="rounded-[18px] border border-border bg-card p-[22px]">
                <h2 className="m-0 mb-3 border-b-2 border-primary pb-3 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
                  Trilha {nomeCurto(post.niche.slug, post.niche.name)}
                </h2>
                <ul className="m-0 list-none p-0">
                  {trilha.map((item) => (
                    <li key={item.id} className="border-t border-border first:border-t-0">
                      {item.id === post.id ? (
                        <span
                          aria-current="page"
                          className="flex min-h-[44px] items-center gap-1.5 px-0.5 py-2 text-[15px] font-bold leading-[1.4] text-foreground"
                        >
                          <span aria-hidden className="font-black text-orange-text">
                            ✓
                          </span>
                          {item.title}
                        </span>
                      ) : (
                        <Link
                          to="/post/$slug"
                          params={{ slug: item.slug }}
                          className="flex min-h-[44px] items-center px-0.5 py-2 text-[15px] font-semibold leading-[1.4] text-muted-foreground no-underline transition hover:text-orange-text"
                        >
                          {item.title}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/comecar"
                  hash="salvos"
                  className="mt-3 flex min-h-[48px] items-center justify-center rounded-[14px] border border-border px-4 py-2.5 text-center text-[15px] font-extrabold text-foreground no-underline transition hover:border-primary hover:text-orange-text"
                >
                  Meus salvos
                </Link>
              </div>
            )}
          </aside>

          <article className="min-w-0 [overflow-wrap:anywhere] min-[1190px]:order-1">
            <PostFacts facts={post.hero_facts} />
            <SumarioRecolhivel itens={sumario} />
            <CorpoDoArtigo
              markdown={post.content}
              sumario={sumario}
              aposMeio={
                moreToRead.length > 0 ? (
                  <InlineRelated posts={moreToRead} titulo="Continue neste assunto" />
                ) : undefined
              }
            />

            {revisao && (
              <Link className={`${btnPrimary} mt-9`} to="/ferramentas" hash={revisao[4]}>
                <RotuloComSeta
                  texto={
                    revisao[4] === "modelos"
                      ? "Ver modelos de mensagem"
                      : "Simular com meus valores"
                  }
                />
              </Link>
            )}

            {!!post.tags?.length && (
              <div className="mt-10 flex flex-wrap gap-2">
                {post.tags.map((t) => (
                  <Link
                    key={t.id}
                    to="/tag/$slug"
                    params={{ slug: t.slug }}
                    className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border border-border bg-card px-4 py-[9px] text-[14px] font-bold text-foreground hover:border-primary hover:text-orange-text"
                  >
                    {t.name}
                  </Link>
                ))}
              </div>
            )}

            {authorProfile ? <AboutAuthor author={authorProfile} /> : <AboutAuthorPadrao />}

            <ContinueLendo
              assuntoNome={post.niche ? nomeCurto(post.niche.slug, post.niche.name) : undefined}
              assuntoSlug={post.niche?.slug}
              proximo={proximoGuia}
            />

            <p className="mt-9 border-t border-border pt-5 text-[13.5px] leading-[1.6] text-muted-foreground">
              {aviso}
            </p>
          </article>
        </div>

        {moreToRead.length > 0 && (
          <section aria-labelledby="related-posts-title" className="mt-[76px] max-md:mt-14">
            <SectionTitle nota="Três leituras fortes, não dez fracas">
              <span id="related-posts-title">Leia também</span>
            </SectionTitle>
            <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
              {moreToRead.map((item) => (
                <ListCard key={item.id} post={item} />
              ))}
            </div>
          </section>
        )}

        {(navigation.previous || navigation.next) && (
          <nav
            aria-label="Navegação entre artigos"
            className="mt-[76px] grid gap-5 max-md:mt-14 md:grid-cols-2"
          >
            {navigation.previous ? (
              <Link
                to="/post/$slug"
                params={{ slug: navigation.previous.slug }}
                className="min-w-0 rounded-[18px] border border-border bg-card p-[24px_26px] no-underline transition hover:-translate-y-1 hover:border-primary hover:shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
              >
                <span className="block text-[12px] font-extrabold uppercase tracking-[0.12em] text-orange-text">
                  ← Artigo anterior
                </span>
                <span className="mt-2 block text-[19px] font-extrabold leading-[1.35] text-foreground">
                  {navigation.previous.title}
                </span>
              </Link>
            ) : (
              <span className="max-md:hidden" />
            )}
            {navigation.next && (
              <Link
                to="/post/$slug"
                params={{ slug: navigation.next.slug }}
                className="min-w-0 rounded-[18px] border border-border bg-card p-[24px_26px] text-right no-underline transition hover:-translate-y-1 hover:border-primary hover:shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
              >
                <span className="block text-[12px] font-extrabold uppercase tracking-[0.12em] text-orange-text">
                  <RotuloComSeta texto="Próximo artigo" />
                </span>
                <span className="mt-2 block text-[19px] font-extrabold leading-[1.35] text-foreground">
                  {navigation.next.title}
                </span>
              </Link>
            )}
          </nav>
        )}

        <div className="mx-auto max-w-[820px]">
          <CommentsDeferred postId={post.id} />
        </div>
      </div>
    </>
  );
}

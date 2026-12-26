import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  nicheCountsQuery,
  nichesQuery,
  postsQuery,
  settingsQuery,
  tagCountsQuery,
} from "@/lib/api";
import { gruposDeAssuntos, nomeCurto } from "@/lib/taxonomy";
import { ASSUNTOS_POR_SLUG } from "@/data/assuntos";
import type { Post } from "@/lib/types";
import { SectionTitle, ListCard, Meta } from "@/components/blog/PostCards";
import { CartaoAssunto, btnGhost } from "@/components/blog/Reading";
import { Cover } from "@/components/blog/Cover";
import { fetchPosts } from "@/lib/api";
import { useState } from "react";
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
    const [totais, postsDoTema] = await Promise.all([
      queryClient.ensureQueryData(nicheCountsQuery(niches)),
      queryClient.ensureQueryData(postsQuery({ nicheId: niche.id, limit: 1000 })),
      queryClient.ensureQueryData(tagCountsQuery()),
      queryClient.ensureQueryData(postsQuery({ limit: 30 })),
    ]);
    const total = totais[niche.id] ?? 0;
    const dados = ASSUNTOS_POR_SLUG.get(niche.slug);
    return {
      name: nomeCurto(niche.slug, niche.name),
      // Busca (26/12/2026): o hub ranqueia pela expressão que a pessoa
      // digita, não só pelo nome criativo; o h1 continua o nome do tema.
      seoTitle: dados?.titulo_seo ?? nomeCurto(niche.slug, niche.name),
      description: dados?.descricao_seo ?? dados?.descricao_curta ?? niche.description,
      slug: params.slug,
      site,
      total,
      // Trilha do schema: destaque primeiro, depois do mais antigo ao novo.
      itens: [...postsDoTema]
        .sort(
          (a, b) =>
            Number(b.featured) - Number(a.featured) ||
            (a.published_at ?? "").localeCompare(b.published_at ?? ""),
        )
        .slice(0, 12)
        .map((post) => ({ slug: post.slug, title: post.title })),
      disclaimer: settings.sensitive_disclaimer?.trim() ?? "",
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return {
        meta: [{ title: "Assunto não encontrado" }, { name: "robots", content: "noindex" }],
      };
    const seo = seoHead({
      site: loaderData.site,
      title: loaderData.seoTitle,
      description: loaderData.description || `Artigos sobre ${loaderData.name}.`,
      path: `/nicho/${loaderData.slug}`,
      // Assunto sem artigo não entra no Google; sai sozinho quando o primeiro for publicado.
      noindex: loaderData.total === 0,
    });
    const origin = loaderData.site.origin;
    if (!origin) return seo;
    const url = `${origin}/nicho/${loaderData.slug}/`;
    const ld = (o: object) => ({
      type: "application/ld+json",
      children: JSON.stringify({ "@context": "https://schema.org", ...o }),
    });
    return {
      ...seo,
      scripts: [
        ld({
          "@type": "CollectionPage",
          "@id": url,
          name: loaderData.seoTitle,
          description: loaderData.description,
          url,
          inLanguage: loaderData.site.lang,
          isPartOf: { "@id": `${origin}/#website` },
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: loaderData.total,
            itemListElement: loaderData.itens.map((item, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: item.title,
              url: `${origin}/post/${item.slug}/`,
            })),
          },
        }),
        ld({
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Início", item: `${origin}/` },
            { "@type": "ListItem", position: 2, name: "Assuntos", item: `${origin}/assuntos/` },
            { "@type": "ListItem", position: 3, name: loaderData.name, item: url },
          ],
        }),
      ],
    };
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
  const { data: posts } = useSuspenseQuery(postsQuery({ nicheId: assunto.id, limit: 1000 }));
  const { data: tagCounts } = useSuspenseQuery(tagCountsQuery());
  const { data: recentes } = useSuspenseQuery(postsQuery({ limit: 30 }));
  const { disclaimer } = Route.useLoaderData();
  const [extras, setExtras] = useState<Post[]>([]);
  const [carregando, setCarregando] = useState(false);

  const grupo = grupos.find((g) => g.slug === assunto.grupoSlug);
  const irmaos = (grupo?.assuntos ?? []).filter((a) => a.id !== assunto.id);
  const vizinhos = new Set(irmaos.map((a) => a.id));
  const outros = grupos
    .filter((g) => g.slug !== assunto.grupoSlug)
    .flatMap((g) => g.assuntos.map((a) => ({ assunto: a, grupoNome: g.nome })))
    .sort((a, b) => b.assunto.total - a.assunto.total)
    .slice(0, 4);

  const tagsDoAssunto = tagCounts
    .filter((t) => t.assuntos.includes(assunto.slug) && t.total >= 2)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const proximos = recentes.filter((p) => p.niche_id && vizinhos.has(p.niche_id)).slice(0, 3);

  // Trilha: destaque primeiro, depois do mais antigo ao mais recente.
  const trilha = [...posts].sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      (a.published_at ?? "").localeCompare(b.published_at ?? ""),
  );
  const passoPorId = new Map(trilha.map((p, i) => [p.id, i + 1]));
  const capa = trilha[0];

  async function carregarMais() {
    setCarregando(true);
    try {
      const next = await fetchPosts({
        nicheId: assunto.id,
        limit: 12,
        offset: posts.length + extras.length,
      });
      const ids = new Set([...posts, ...extras].map((p) => p.id));
      setExtras((atual) => [...atual, ...next.filter((p) => !ids.has(p.id))]);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <nav
        aria-label="Migalhas"
        className="flex flex-wrap items-center gap-2 pt-9 text-[14.5px] font-semibold text-muted-foreground"
      >
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center px-1 py-2.5 hover:text-orange-text"
        >
          Início
        </Link>
        <span aria-hidden className="text-orange-text">
          /
        </span>
        <Link
          to="/assuntos"
          className="inline-flex min-h-[44px] items-center px-1 py-2.5 hover:text-orange-text"
        >
          Assuntos
        </Link>
        <span aria-hidden className="text-orange-text">
          /
        </span>
        <span aria-current="page" className="px-1 py-2.5 text-foreground">
          {assunto.nomeCurto}
        </span>
      </nav>

      <div className="max-w-[860px] pt-3">
        <p className="m-0 mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
          {grupo?.nome ?? "Assunto"}
        </p>
        <h1 className="m-0 mb-4 text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em] [text-wrap:balance]">
          {assunto.nomeCurto}
        </h1>
        {assunto.descricaoCurta && (
          <p className="m-0 font-serif text-[21px] leading-[1.55] text-muted-foreground">
            {assunto.descricaoCurta}
          </p>
        )}
        {/* Pilar do tema (SEO 23/12/2026): intro editorial visível, não
            escondida atrás de "Saiba mais" — é o texto que concentra o
            assunto e distribui para a trilha curada abaixo. */}
        <div className="mt-5 max-w-[720px] space-y-4">
          {assunto.descricaoLonga.split(/\n{2,}/).map((paragrafo) => (
            <p key={paragrafo.slice(0, 40)} className="m-0 text-[16px] leading-[1.7] text-muted-foreground">
              {paragrafo}
            </p>
          ))}
          {disclaimer && (
            <p className="m-0 text-[13.5px] leading-[1.6] text-muted-foreground">{disclaimer}</p>
          )}
        </div>
      </div>

      {capa && (
        <figure className="m-0 mt-9 overflow-hidden rounded-[24px] border border-border">
          <Cover
            post={capa}
            size="lg"
            className="h-[clamp(240px,34vw,380px)] w-full"
            box="(max-width: 1280px) 100vw, 1168px"
          />
        </figure>
      )}

      {assunto.emBreve ? (
        <EmptyNiche assunto={assunto} proximos={proximos} />
      ) : (
        <>
          <section aria-labelledby="trilha-titulo" className="mt-[76px] max-md:mt-14">
            <SectionTitle>
              <span id="trilha-titulo">Leia nesta ordem</span>
            </SectionTitle>
            <p className="m-0 mb-6 max-w-[720px] leading-[1.6] text-muted-foreground">
              A trilha deste assunto, do primeiro passo ao último. Comece pelo passo 1 e avance no
              seu ritmo — cada guia leva de 5 a 7 minutos.
            </p>
            <ol className="m-0 list-none p-0">
              {trilha.map((post, i) => (
                <li key={post.id}>
                  <Link
                    to="/post/$slug"
                    params={{ slug: post.slug }}
                    className="group flex min-h-[64px] items-center gap-5 border-t border-border px-0.5 py-4 no-underline last:border-b"
                  >
                    <span className="text-[28px] font-black leading-none text-orange-text">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[19px] font-extrabold leading-[1.35] text-foreground group-hover:text-orange-text">
                        {post.title}
                      </span>
                      <span className="mt-1 block">
                        <Meta post={post} />
                      </span>
                    </span>
                    <span aria-hidden className="shrink-0 font-extrabold text-orange-text">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="artigos-assunto-titulo" className="mt-[76px] max-md:mt-14">
            <SectionTitle>
              <span id="artigos-assunto-titulo">Artigos deste assunto</span>
            </SectionTitle>
            <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
              {[...posts, ...extras].map((post) => (
                <ListCard key={post.id} post={post} passo={passoPorId.get(post.id)} />
              ))}
            </div>
            {posts.length + extras.length < assunto.total && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={carregarMais}
                  disabled={carregando}
                  className={btnGhost}
                >
                  {carregando ? "Carregando…" : "Carregar mais artigos"}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {tagsDoAssunto.length > 0 && (
        <section aria-labelledby="niche-tags-title" className="mt-[76px] max-md:mt-14">
          <h2
            id="niche-tags-title"
            className="m-0 mb-3 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text"
          >
            Temas deste assunto
          </h2>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {tagsDoAssunto.map((t) => (
              <li key={t.slug}>
                <Link
                  to="/tag/$slug"
                  params={{ slug: t.slug }}
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border-[1.5px] border-foreground px-[18px] py-2.5 text-[14.5px] font-bold text-foreground hover:border-primary hover:text-orange-text"
                >
                  {t.name}{" "}
                  <span className="ml-1.5 font-semibold text-muted-foreground">{t.total}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {outros.length > 0 && (
        <section aria-labelledby="outros-assuntos-titulo" className="mt-[76px] max-md:mt-14">
          <SectionTitle
            link={
              <Link
                to="/assuntos"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1 py-2.5 font-extrabold text-orange-text hover:underline"
              >
                Ver todos →
              </Link>
            }
          >
            <span id="outros-assuntos-titulo">Outros assuntos</span>
          </SectionTitle>
          <div className="grid gap-[18px] md:grid-cols-2 lg:grid-cols-4">
            {outros.map(({ assunto: a, grupoNome }) => (
              <CartaoAssunto
                key={a.id}
                grupoNome={grupoNome}
                nomeCurto={a.nomeCurto}
                descricao={a.descricaoCurta}
                total={a.total}
                slug={a.slug}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Assunto ainda sem artigo: avisa e aponta para a leitura vizinha, sem e-mail. */
function EmptyNiche({
  assunto,
  proximos,
}: {
  assunto: { nomeCurto: string; nome: string };
  proximos: Post[];
}) {
  return (
    <section aria-labelledby="empty-niche-title" className="mt-[76px] max-md:mt-14">
      <div className="rounded-[18px] border-[1.5px] border-dashed border-border bg-card px-7 py-[52px] text-center">
        <h2 id="empty-niche-title" className="m-0 mb-2.5 text-[24px] font-extrabold">
          Estamos preparando os primeiros artigos sobre {assunto.nomeCurto}.
        </h2>
        <p className="mx-auto m-0 mb-6 max-w-[480px] leading-[1.6] text-muted-foreground">
          Este assunto já está no índice, mas ainda não tem texto publicado. Enquanto isso, leia os
          guias da mesma frente.
        </p>
        <Link to="/assuntos" className={btnGhost}>
          Ver todos os assuntos
        </Link>
      </div>

      {proximos.length > 0 && (
        <>
          <h3 className="mb-5 mt-[76px] text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text max-md:mt-14">
            Enquanto isso, leia
          </h3>
          <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
            {proximos.map((p) => (
              <ListCard key={p.id} post={p} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

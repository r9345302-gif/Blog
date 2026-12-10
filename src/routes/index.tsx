import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nicheCountsQuery, nichesQuery, postsQuery, settingsQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { FeaturedTile, ListCard, SectionTitle } from "@/components/blog/PostCards";
import { HomeHero } from "@/components/blog/HomeHero";
import { EmailSignup } from "@/components/blog/EmailSignup";
import { blogConfig } from "@/data/blog.config";
import type { Niche, Post } from "@/lib/types";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
      queryClient.ensureQueryData(postsQuery({ limit: 30 })),
    ]);
    await queryClient.ensureQueryData(nicheCountsQuery(niches));
    return { site };
  },
  head: ({ loaderData }) => {
    const site = loaderData?.site;
    const seo = seoHead({
      site,
      title: site ? `${site.name} — ${site.tagline}` : "Início",
      description: site?.about || site?.tagline || "",
      path: "/",
      bareTitle: true,
    });
    if (!site?.name) return seo;
    const url = site.origin ? `${site.origin}/` : undefined;
    const logo = /^https?:\/\//i.test(site.ogImage) ? site.ogImage : undefined;
    const ld = (o: object) => ({
      type: "application/ld+json",
      children: JSON.stringify({ "@context": "https://schema.org", ...o }),
    });
    return {
      ...seo,
      scripts: [
        ld({ "@type": "WebSite", name: site.name, ...(url ? { url } : {}), inLanguage: site.lang }),
        ld({
          "@type": "Organization",
          name: site.name,
          ...(url ? { url } : {}),
          ...(logo ? { logo } : {}),
        }),
      ],
    };
  },
  component: Home,
});

function Home() {
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const { data: posts } = useSuspenseQuery(postsQuery({ limit: 30 }));
  const grupos = gruposDeAssuntos(niches, totais);

  const heroPosts = posts.slice(0, posts.length === 1 ? 1 : posts.length === 2 ? 2 : 3);
  const usados = new Set(heroPosts.map((p) => p.id));
  const restantes = posts.filter((p) => !usados.has(p.id));

  return (
    <>
      <HomeHero
        pitch={blogConfig.pitch}
        grupos={grupos.map((g) => g.nome)}
        numeros={[
          {
            valor: `${niches.length} assuntos`,
            texto: "cada conversa no seu lugar, do aluguel à saída das dívidas.",
          },
          {
            valor: "1.500+ palavras",
            texto:
              "mínimo por artigo, com tabela, links e fontes. Nada de texto raso para preencher espaço.",
          },
          {
            valor: "0 cadastro",
            texto: "leitura livre: sem login, sem paywall e sem empurrar produto no meio do texto.",
          },
        ]}
      />

      {/* Faixa de posicionamento + inscrição (sem pop-up, logo abaixo do hero). */}
      <section aria-labelledby="pitch-home" className="border-b bg-secondary/60">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:grid-cols-[1fr_360px] md:items-center">
          <div>
            <h2 id="pitch-home" className="max-w-2xl font-serif text-lg leading-snug md:text-xl">
              {blogConfig.pitchLongo}
            </h2>
            <Link
              to="/sobre"
              className="mt-2 inline-block text-sm font-semibold text-primary hover:underline"
            >
              Como o {settings.site_name} escolhe e escreve os assuntos →
            </Link>
          </div>
          <EmailSignup variante="faixa" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4">
        {posts.length === 0 ? (
          <EmptyHome />
        ) : (
          <>
            <Featured posts={heroPosts} />

            {restantes.length > 0 && <Latest posts={restantes.slice(0, 6)} />}

            <NicheRows
              grupos={grupos}
              posts={posts}
              mostrados={new Set([...heroPosts, ...restantes.slice(0, 6)].map((p) => p.id))}
            />

            <AllSubjects grupos={grupos} />
          </>
        )}
      </div>
    </>
  );
}

/** Home sem nenhum artigo: explica o que vem e já convida a acompanhar. */
function EmptyHome() {
  return (
    <section className="py-16">
      <h2 className="text-3xl font-black tracking-tight">Os primeiros artigos estão a caminho</h2>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Ainda não há nada publicado por aqui. Assine o RSS ou deixe seu e-mail para saber quando o
        primeiro artigo sair.
      </p>
      <div className="mt-6 max-w-xl">
        <EmailSignup variante="faixa" />
      </div>
    </section>
  );
}

/**
 * Hero editorial adaptável: com 1 artigo ele ocupa a largura toda; com 2, duas colunas
 * de mesma altura; com 3+, um grande à esquerda e dois empilhados à direita. Nunca sobra
 * buraco branco embaixo do cartão menor.
 */
function Featured({ posts }: { posts: Post[] }) {
  const [a, b, c] = posts;

  if (!a) return null;

  if (!b) {
    return (
      <section aria-label="Destaque" className="mt-6">
        <div className="h-[340px] md:h-[480px]">
          <FeaturedTile post={a} large />
        </div>
      </section>
    );
  }

  if (!c) {
    return (
      <section aria-label="Destaques" className="mt-6 grid gap-1 md:h-[420px] md:grid-cols-2">
        <FeaturedTile post={a} large />
        <FeaturedTile post={b} />
      </section>
    );
  }

  return (
    <section
      aria-label="Destaques"
      className="mt-6 grid gap-1 md:h-[480px] md:grid-cols-2 md:grid-rows-2"
    >
      <div className="md:row-span-2">
        <FeaturedTile post={a} large />
      </div>
      <FeaturedTile post={b} />
      <FeaturedTile post={c} />
    </section>
  );
}

function Latest({ posts }: { posts: Post[] }) {
  return (
    <section className="mt-14">
      <SectionTitle>Últimas publicações</SectionTitle>
      <div className="grid gap-9 md:grid-cols-2 md:gap-x-12">
        {posts.map((p) => (
          <div key={p.id} className="[&_article]:grid-cols-1">
            <ListCard post={p} box="(min-width: 1152px) 520px, (min-width: 768px) 45vw, 100vw" />
          </div>
        ))}
      </div>
      <Link
        to="/arquivo"
        className="mt-8 inline-block text-xs font-bold uppercase tracking-wider text-primary hover:underline"
      >
        Ver todos os artigos →
      </Link>
    </section>
  );
}

function NicheRows({
  grupos,
  posts,
  mostrados,
}: {
  grupos: ReturnType<typeof gruposDeAssuntos>;
  posts: Post[];
  mostrados: Set<string>;
}) {
  // Até quatro blocos, por atividade recente — só com artigos que ainda não apareceram
  // no hero nem na lista acima.
  const blocos = grupos
    .map((g) => {
      const doGrupo = g.assuntos.filter((a) => a.total > 0);
      const recentes = posts.filter(
        (p) => doGrupo.some((a) => a.id === p.niche_id) && !mostrados.has(p.id),
      );
      const ultima = Math.max(
        0,
        ...posts
          .filter((p) => doGrupo.some((a) => a.id === p.niche_id))
          .map((p) => Date.parse(p.published_at ?? "") || 0),
      );
      return { grupo: g, recentes, ultima };
    })
    .filter((b) => b.recentes.length > 0)
    .sort((x, y) => y.ultima - x.ultima)
    .slice(0, 4);

  return (
    <>
      {blocos.map(({ grupo, recentes }) => (
        <section key={grupo.slug} className="mt-16">
          <SectionTitle>{grupo.nome}</SectionTitle>
          <div className="grid gap-8 md:grid-cols-3">
            {recentes.slice(0, 3).map((p) => (
              <div key={p.id} className="[&_article]:grid-cols-1">
                <ListCard
                  post={p}
                  box="(min-width: 1152px) 352px, (min-width: 768px) 33vw, 100vw"
                />
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

/** Índice completo dos assuntos, agrupado e com contagem — inclusive os que ainda não têm artigo. */
function AllSubjects({ grupos }: { grupos: ReturnType<typeof gruposDeAssuntos> }) {
  return (
    <section aria-labelledby="all-subjects-title" className="mt-16 border-t border-border pt-8">
      <h2
        id="all-subjects-title"
        className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
      >
        Todos os assuntos
      </h2>
      <div className="mt-4 grid gap-8 md:grid-cols-3">
        {grupos.map((g) => (
          <div key={g.slug}>
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-primary">
              {g.nome}
            </h3>
            <ul className="mt-2">
              {g.assuntos.map((a) => (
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
                      className="shrink-0 text-xs font-normal text-muted-foreground group-hover:text-primary"
                    >
                      {a.total > 0 ? a.total : "—"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Link
        to="/assuntos"
        className="mt-6 inline-block text-xs font-bold uppercase tracking-wider text-primary hover:underline"
      >
        Ver a página de assuntos →
      </Link>
    </section>
  );
}

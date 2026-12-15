import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { FeaturedTile, ListCard, RowCard } from "@/components/blog/PostCards";
import { EmailSignup } from "@/components/blog/EmailSignup";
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
      description:
        "Guias e calculadoras de finanças pessoais para organizar o salário, dividir despesas, sair das dívidas e planejar a vida com renda variável.",
      path: "/",
      bareTitle: true,
    });
    if (!site?.name) {
      // Nos primeiros bytes do SSR o loader da home ainda não resolveu: em vez de mandar um
      // título genérico e uma descrição vazia, deixa os padrões do site (root) valerem e garante
      // só o canonical, que é o que o Google mais precisa na home.
      const origin = ((import.meta.env["VITE_SITE_URL"] as string | undefined) || "").replace(
        /\/$/,
        "",
      );
      return origin ? { links: [{ rel: "canonical", href: `${origin}/` }] } : {};
    }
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
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const { data: posts } = useSuspenseQuery(postsQuery({ limit: 30 }));
  const grupos = gruposDeAssuntos(niches, totais);

  const heroPosts = posts.slice(0, posts.length === 1 ? 1 : posts.length === 2 ? 2 : 3);
  const usados = new Set(heroPosts.map((p) => p.id));
  const restantes = posts.filter((p) => !usados.has(p.id));

  return (
    <>
      <section className="bg-ink text-ink-foreground">
        <div className="site-gutter mx-auto max-w-7xl py-7 md:py-10">
          <p className="text-xs font-bold uppercase tracking-widest text-primary-bright">
            Finanças pessoais · Casa, mente e bolso
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight md:text-5xl">
            O que você precisa resolver <em className="font-serif text-primary-bright">hoje?</em>
          </h1>
          <div className="mt-5 flex flex-wrap gap-2 text-sm font-bold">
            {(
              [
                ["primeiros-passos", "Organizar meu salário"],
                ["sair-das-dividas", "Sair das dívidas"],
                ["financas-para-autonomos", "Separar casa e empresa"],
              ] as const
            )
              .filter(([slug]) => niches.some((n) => n.slug === slug))
              .map(([slug, label]) => (
                <Link
                  key={slug}
                  to="/nicho/$slug"
                  params={{ slug }}
                  className="rounded-full border border-ink-muted px-4 py-3 hover:bg-ink-foreground hover:text-ink"
                >
                  {label}
                </Link>
              ))}
            <Link
              to="/ferramentas"
              className="rounded-full bg-primary-bright px-4 py-3 text-ink hover:underline"
            >
              Calculadoras e modelos →
            </Link>
          </div>
        </div>
      </section>

      <div className="site-gutter mx-auto max-w-7xl">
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
        Assine o RSS para saber quando o primeiro artigo sair.
      </p>
      <div className="mt-6 max-w-xl">
        <EmailSignup variante="faixa" />
      </div>
    </section>
  );
}

/**
 * Título de seção no estilo do MVP: Archivo 900, última palavra em itálico
 * Newsreader laranja, com link opcional à direita.
 */
function HomeSectionTitle({ title, link }: { title: string; link?: ReactNode }) {
  const palavras = title.split(" ");
  const ultima = palavras.pop();
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
      <h2 className="text-[clamp(1.75rem,3.2vw,2.25rem)] font-black tracking-tight">
        {palavras.join(" ")} <em className="font-serif italic text-primary">{ultima}</em>
      </h2>
      {link}
    </div>
  );
}
function Featured({ posts }: { posts: Post[] }) {
  const [a, b, c] = posts;

  if (!a) return null;

  // Título no estilo do MVP ("Em destaque") + link "Ver todos →".
  const titulo = (
    <HomeSectionTitle
      title="Em destaque"
      link={
        <Link to="/arquivo" className="text-sm font-bold text-primary hover:underline">
          Ver todos →
        </Link>
      }
    />
  );

  if (!b) {
    return (
      <section aria-label="Em destaque" className="mt-6">
        {titulo}
        <div className="h-[340px] md:h-[480px]">
          <FeaturedTile post={a} large />
        </div>
      </section>
    );
  }

  if (!c) {
    return (
      <section aria-label="Em destaque" className="mt-6">
        {titulo}
        <div className="grid gap-4 md:h-[420px] md:grid-cols-[1.5fr_1fr]">
          <FeaturedTile post={a} large />
          <FeaturedTile post={b} />
        </div>
      </section>
    );
  }

  // Grade do MVP: 1.5fr/1fr, um grande à esquerda e dois empilhados à direita.
  // Linhas com altura explícita (252px + 252px + gap = 520px no total) e sem
  // altura fixa no container: antes o container tinha h-[520px] mas cada
  // cartão tinha min-h de 300px, então as linhas precisavam de 616px e
  // transbordavam, invadindo a seção seguinte.
  return (
    <section aria-label="Em destaque" className="mt-6">
      {titulo}
      <div className="grid gap-4 md:grid-cols-[1.5fr_1fr] md:grid-rows-[252px_252px]">
        <div className="md:row-span-2">
          <FeaturedTile post={a} large />
        </div>
        <FeaturedTile post={b} />
        <FeaturedTile post={c} />
      </div>
    </section>
  );
}

function Latest({ posts }: { posts: Post[] }) {
  // MVP: 4 linhas horizontais e botão "Carregar mais artigos" para o restante.
  const [mostrarTudo, setMostrarTudo] = useState(false);
  const visiveis = mostrarTudo ? posts : posts.slice(0, 4);

  return (
    <section className="mt-14">
      <HomeSectionTitle
        title="Últimas publicações"
        link={
          <Link to="/arquivo" className="text-sm font-bold text-primary hover:underline">
            Arquivo completo →
          </Link>
        }
      />
      <div className="grid gap-x-11 gap-y-1.5 md:grid-cols-2">
        {visiveis.map((p) => (
          <RowCard key={p.id} post={p} />
        ))}
      </div>
      {!mostrarTudo && posts.length > 4 && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setMostrarTudo(true)}
            className="rounded-full border border-border bg-card px-5 py-2.5 text-sm font-bold shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            Carregar mais artigos
          </button>
        </div>
      )}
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
      // Assunto mais representativo do grupo (maior contagem) — o link do título,
      // como "Morar sozinho →" no "Direto da Casa" do MVP.
      const topo = [...doGrupo].sort((x, y) => y.total - x.total)[0];
      return { grupo: g, recentes, ultima, topo };
    })
    .filter((b) => b.recentes.length > 0)
    .sort((x, y) => y.ultima - x.ultima)
    .slice(0, 4);

  return (
    <>
      {blocos.map(({ grupo, recentes, topo }) => (
        <section key={grupo.slug} className="mt-16">
          <HomeSectionTitle
            title={`Direto da ${grupo.nome}`}
            link={
              topo ? (
                <Link
                  to="/nicho/$slug"
                  params={{ slug: topo.slug }}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  {topo.nomeCurto} →
                </Link>
              ) : undefined
            }
          />
          <div className="grid gap-[18px] md:grid-cols-3">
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
    <section aria-labelledby="all-subjects-title" className="mt-14 border-t-2 border-ink pt-[26px]">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="all-subjects-title"
          className="text-[clamp(1.75rem,3.2vw,2.25rem)] font-black tracking-tight"
        >
          Todos os <em className="font-serif italic text-primary">assuntos</em>
        </h2>
        <Link to="/assuntos" className="text-sm font-bold text-primary hover:underline">
          Página de assuntos →
        </Link>
      </div>
      <div className="mt-4 grid gap-[34px] md:grid-cols-3">
        {grupos.map((g) => (
          <div key={g.slug}>
            <h3 className="text-xs font-bold uppercase tracking-widest text-primary">{g.nome}</h3>
            <ul className="mt-2">
              {g.assuntos.map((a) => (
                <li key={a.id}>
                  <Link
                    to="/nicho/$slug"
                    params={{ slug: a.slug }}
                    className="group flex items-baseline justify-between gap-3 border-b border-border/60 py-2 text-[15px] font-bold hover:text-primary"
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
    </section>
  );
}

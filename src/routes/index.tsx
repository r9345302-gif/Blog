import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nichesQuery, postsQuery, settingsQuery } from "@/lib/api";
import { groupNiches, navLabel } from "@/lib/niche-groups";
import { FeaturedTile, ListCard, SectionTitle, SideCard } from "@/components/blog/PostCards";
import { LoadMoreList } from "@/components/blog/LoadMoreList";
import type { Niche, Post } from "@/lib/types";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const [site] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
      queryClient.ensureQueryData(postsQuery({ limit: 30 })),
    ]);
    return { site };
  },
  head: ({ loaderData }) => {
    const site = loaderData?.site;
    const seo = seoHead({
      site,
      title: site ? `${site.name} — ${site.tagline}` : "Início",
      description: site?.about.slice(0, 160) || site?.tagline || "",
      path: "/",
      bareTitle: true,
    });
    if (!site?.name) return seo;
    const url = site.origin ? `${site.origin}/` : undefined;
    const logo = /^https?:\/\//i.test(site.ogImage) ? site.ogImage : undefined;
    const ld = (o: object) => ({ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", ...o }) });
    return {
      ...seo,
      scripts: [
        ld({ "@type": "WebSite", name: site.name, ...(url ? { url } : {}), inLanguage: site.lang }),
        ld({ "@type": "Organization", name: site.name, ...(url ? { url } : {}), ...(logo ? { logo } : {}) }),
      ],
    };
  },
  component: Home,
});

function Home() {
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: posts } = useSuspenseQuery(postsQuery({ limit: 30 }));

  // A home não tem manchete visível própria: o h1 (nome e proposta do site) fica para
  // leitores de tela e buscadores, sem mexer no desenho. As seções seguem como h2.
  const h1 = `${settings.site_name}${settings.site_tagline ? ` — ${settings.site_tagline}` : ""}`;

  if (!posts.length) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-24">
        <h1 className="sr-only">{h1}</h1>
        <p className="text-center text-muted-foreground">Os primeiros artigos estão a caminho.</p>
      </div>
    );
  }

  const featured = [...posts.filter((p) => p.featured), ...posts.filter((p) => !p.featured)].slice(0, 4);
  const featuredIds = new Set(featured.map((p) => p.id));
  const rest = posts.filter((p) => !featuredIds.has(p.id));

  return (
    <div className="mx-auto max-w-6xl px-4">
      <h1 className="sr-only">{h1}</h1>
      {settings.home_layout
        .filter((b) => b.enabled)
        .map((block, i) => {
          if (block.type === "featured") return <Featured key={i} posts={featured} />;
          if (block.type === "latest")
            return rest.length ? (
              <Latest key={i} title={block.title ?? "Últimas publicações"} sidebarTitle={block.sidebar_title ?? "Mais recentes"} posts={rest} />
            ) : (
              // Sem artigos fora do destaque, não repete os mesmos posts: mostra
              // só um convite para explorar os assuntos.
              <LatestEmpty key={i} title={block.title ?? "Últimas publicações"} />
            );
          if (block.type === "niches") return <NicheRows key={i} niches={niches} posts={posts} />;
          return null;
        })}
    </div>
  );
}

function Featured({ posts }: { posts: Post[] }) {
  const [a, b, c, d] = posts;
  return (
    <section className="mt-6 grid gap-1 md:h-[460px] md:grid-cols-2 md:grid-rows-2">
      {a && <div className="md:row-span-2"><FeaturedTile post={a} large /></div>}
      {b && <FeaturedTile post={b} />}
      <div className="grid grid-cols-2 gap-1">
        {c && <FeaturedTile post={c} />}
        {d && <FeaturedTile post={d} />}
      </div>
    </section>
  );
}

function LatestEmpty({ title }: { title: string }) {
  return (
    <section className="mt-14">
      <SectionTitle>{title}</SectionTitle>
      <p className="max-w-xl text-muted-foreground">
        Você já viu os destaques acima — por enquanto, não há outros artigos para listar aqui.
      </p>
      <p className="mt-4">
        <Link to="/arquivo" className="inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Ver todos os artigos
        </Link>
      </p>
    </section>
  );
}

function Latest({ title, sidebarTitle, posts }: { title: string; sidebarTitle: string; posts: Post[] }) {
  const side = posts.slice(0, 5);
  return (
    <section className="mt-14 grid gap-12 lg:grid-cols-[1fr_300px]">
      <div>
        <SectionTitle>{title}</SectionTitle>
        <LoadMoreList initial={posts.slice(0, 10)} pageSize={10} />
      </div>
      <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
        <SectionTitle>{sidebarTitle}</SectionTitle>
        {side[0] && (
          <div className="mb-6">
            <FeaturedTile post={side[0]} />
          </div>
        )}
        {side.slice(1).map((p) => (
          <SideCard key={p.id} post={p} />
        ))}
      </aside>
    </section>
  );
}

function NicheRows({ niches, posts }: { niches: Niche[]; posts: Post[] }) {
  // Oito assuntos não cabem como oito blocos na home: mostra até quatro que já têm artigo
  // e fecha com o índice completo, agrupado.
  const withPosts = niches.filter((n) => posts.some((p) => p.niche_id === n.id)).slice(0, 4);
  return (
    <>
      {withPosts.map((n) => {
        const list = posts.filter((p) => p.niche_id === n.id).slice(0, 3);
        return (
          <section key={n.id} className="mt-16">
            <div className="flex items-end justify-between">
              <SectionTitle>{n.name}</SectionTitle>
              <Link to="/nicho/$slug" params={{ slug: n.slug }} className="mb-5 text-xs font-bold uppercase text-primary">
                Ver tudo →
              </Link>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {list.map((p) => (
                <div key={p.id} className="[&_article]:grid-cols-1">
                  {/* Empilhado, o cartão ocupa a coluna inteira (até 352 px dentro do max-w-6xl),
                      não os 220 px do formato horizontal. Sem isso o navegador pega a capa de 240 px. */}
                  <ListCard post={p} box="(min-width: 1152px) 352px, (min-width: 768px) 33vw, 100vw" />
                </div>
              ))}
            </div>
          </section>
        );
      })}
      <AllSubjects niches={niches} />
    </>
  );
}

/** Índice dos oito assuntos, na ordem dos grupos — inclusive os que ainda não têm artigo. */
function AllSubjects({ niches }: { niches: Niche[] }) {
  return (
    <section aria-labelledby="all-subjects-title" className="mt-16 border-t border-border pt-8">
      <h2 id="all-subjects-title" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
        Todos os assuntos
      </h2>
      <div className="mt-4 grid gap-8 md:grid-cols-3">
        {groupNiches(niches).map((g) => (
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
  );
}

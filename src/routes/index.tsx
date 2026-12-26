import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { FeaturedTile, ListCard, SectionTitle } from "@/components/blog/PostCards";
import { HomeHero } from "@/components/blog/HomeHero";
import {
  CartaoAssunto,
  ColunaDireto,
  FaixaSalvos,
  GUIA_DESTAQUE_SLUG,
  INDICACOES,
  PerguntasRapidas,
  QuizPrimeiroGuia,
  guiaDestaque,
} from "@/components/blog/Reading";

// A home mostra no máximo ~19 artigos (guia + 3 + 3 + até 12 das colunas).
// Carregar 60 serializava ~120 KB de metadados no HTML; 30 recentes bastam,
// e o guia/indicações do quiz vêm por slug para nunca caírem fora da lista
// conforme o blog cresce.
const SLUGS_FIXOS = [GUIA_DESTAQUE_SLUG, ...INDICACOES.map((i) => i.slug)];
import type { Post } from "@/lib/types";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
      queryClient.ensureQueryData(postsQuery({ limit: 30 })),
      queryClient.ensureQueryData(postsQuery({ slugs: SLUGS_FIXOS, limit: SLUGS_FIXOS.length })),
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
        ld({
          "@type": "WebSite",
          ...(url ? { "@id": `${url}#website`, url } : {}),
          name: site.name,
          alternateName: `${site.name} Blog`,
          inLanguage: site.lang,
          ...(url
            ? {
                publisher: { "@id": `${url}#organization` },
              }
            : {}),
        }),
        ld({
          "@type": "Organization",
          ...(url ? { "@id": `${url}#organization`, url } : {}),
          name: site.name,
          alternateName: `${site.name} Blog`,
          ...(logo ? { logo: { "@type": "ImageObject", url: logo } } : {}),
        }),
      ],
    };
  },
  component: Home,
});

function Home() {
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const { data: recentes } = useSuspenseQuery(postsQuery({ limit: 30 }));
  const { data: fixos } = useSuspenseQuery(
    postsQuery({ slugs: SLUGS_FIXOS, limit: SLUGS_FIXOS.length }),
  );
  const posts = [...recentes, ...fixos.filter((f) => !recentes.some((r) => r.id === f.id))];
  const grupos = gruposDeAssuntos(niches, totais);
  const totalGuias = Object.values(totais).reduce((soma, n) => soma + n, 0) || posts.length;

  if (posts.length === 0) {
    return (
      <div className="site-gutter mx-auto max-w-7xl py-16">
        <h1 className="text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em]">
          Os primeiros artigos estão a caminho
        </h1>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Em breve, guias práticos para organizar dinheiro, casa e cabeça — sem jargão.
        </p>
      </div>
    );
  }

  // Pool sem repetição, como no MVP: o guia do hero sai de todas as seções,
  // Em destaque pega os próximos 3, Últimas os próximos 3 e Direto o resto.
  const guia = guiaDestaque(posts) ?? posts[0]!;
  const pool = posts.filter((p) => p.id !== guia.id);
  const destaque = pool.slice(0, 3);
  const ultimas = pool.slice(3, 6);
  const direto = pool.slice(6);

  return (
    <>
      <HomeHero guia={guia} grupos={grupos} totalGuias={totalGuias} totalAssuntos={niches.length} />

      <div className="site-gutter mx-auto max-w-7xl">
        {destaque.length > 0 && (
          <section
            aria-labelledby="destaque-titulo"
            className="secao-abaixo mt-[76px] max-md:mt-14"
          >
            <SectionTitle nota="Os guias para ler primeiro">
              <span id="destaque-titulo">Em destaque</span>
            </SectionTitle>
            <div className="grid gap-5 min-[901px]:grid-cols-[1.55fr_1fr] min-[901px]:grid-rows-[280px_280px] max-[900px]:grid-rows-[360px_260px_260px]">
              {destaque.map((post, i) => (
                <div key={post.id} className={i === 0 ? "min-[901px]:row-span-2" : undefined}>
                  <FeaturedTile post={post} large={i === 0} />
                </div>
              ))}
            </div>
          </section>
        )}

        <FaixaSalvos />

        <section
          id="quiz"
          aria-label="Não sabe por onde começar?"
          className="secao-abaixo mt-[76px] scroll-mt-8 max-md:mt-14"
        >
          <QuizPrimeiroGuia posts={posts} />
        </section>

        {ultimas.length > 0 && (
          <section aria-labelledby="ultimas-titulo" className="secao-abaixo mt-[76px] max-md:mt-14">
            <SectionTitle
              link={
                <Link
                  to="/arquivo"
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1 py-2.5 font-extrabold text-orange-text hover:underline"
                >
                  Ver todos os artigos →
                </Link>
              }
            >
              <span id="ultimas-titulo">Últimas publicações</span>
            </SectionTitle>
            <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
              {ultimas.map((post) => (
                <ListCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="direto-titulo" className="secao-abaixo mt-[76px] max-md:mt-14">
          <SectionTitle nota="Cada assunto no seu lugar">
            <span id="direto-titulo">Direto da Casa, da Mente e do Bolso</span>
          </SectionTitle>
          <div className="grid gap-[22px] lg:grid-cols-3">
            {grupos.map((grupo) => (
              <ColunaDireto
                key={grupo.slug}
                grupo={grupo}
                modo="artigos"
                artigos={direto
                  .filter((p) => grupo.assuntos.some((a) => a.id === p.niche_id))
                  .slice(0, 4)}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="assuntos-titulo" className="secao-abaixo mt-[76px] max-md:mt-14">
          <SectionTitle
            link={
              <Link
                to="/assuntos"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1 py-2.5 font-extrabold text-orange-text hover:underline"
              >
                Ver a página de assuntos →
              </Link>
            }
          >
            <span id="assuntos-titulo">Todos os assuntos</span>
          </SectionTitle>
          <div className="grid gap-[18px] md:grid-cols-2 lg:grid-cols-4">
            {grupos.flatMap((grupo) =>
              grupo.assuntos.map((a) => (
                <CartaoAssunto
                  key={a.id}
                  grupoNome={grupo.nome}
                  nomeCurto={a.nomeCurto}
                  descricao={a.descricaoCurta}
                  total={a.total}
                  slug={a.slug}
                />
              )),
            )}
          </div>
        </section>

        <section aria-labelledby="faq-titulo" className="secao-abaixo mt-[76px] max-md:mt-14">
          <SectionTitle nota="Antes de começar a ler">
            <span id="faq-titulo">Perguntas rápidas</span>
          </SectionTitle>
          <PerguntasRapidas />
        </section>
      </div>
    </>
  );
}

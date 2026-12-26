import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { ListCard, SectionTitle } from "@/components/blog/PostCards";
import {
  ColunaDireto,
  INDICACOES,
  ListaSalvos,
  btnGhostCard,
  btnPrimaryCard,
  minutosDeLeitura,
  resolverIndicacao,
} from "@/components/blog/Reading";
import { loadSite, seoHead } from "@/lib/seo";

/**
 * "Comece por aqui" do MVP de leitura: primeiro guia por momento, trilhas
 * por frente, salvos para ler depois e últimas publicações. Sem cadastro
 * e sem captura de e-mail — cada bloco aponta para o próximo artigo.
 */
export const Route = createFileRoute("/comecar")({
  loader: async ({ context: { queryClient } }) => {
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
      queryClient.ensureQueryData(postsQuery({ limit: 60 })),
    ]);
    await queryClient.ensureQueryData(nicheCountsQuery(niches));
    return { site };
  },
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Comece por aqui: o primeiro guia para o seu momento",
      description:
        "Sem cadastro e sem precisar ler o blog inteiro: escolha o seu momento, siga a trilha de uma frente ou volte aos guias que você salvou para ler depois.",
      path: "/comecar",
    }),
  component: ComecarPage,
});

function ComecarPage() {
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const { data: posts } = useSuspenseQuery(postsQuery({ limit: 60 }));
  const grupos = gruposDeAssuntos(niches, totais);

  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <div className="max-w-[860px] pt-[52px]">
        <p className="m-0 mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
          Comece por aqui
        </p>
        <h1 className="m-0 mb-4 text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em] [text-wrap:balance]">
          Por onde começar a ler
        </h1>
        <p className="m-0 font-serif text-[21px] leading-[1.55] text-muted-foreground">
          Sem cadastro e sem precisar ler o blog inteiro: escolha o seu momento, siga a trilha de
          uma frente ou volte aos guias que você salvou para ler depois.
        </p>
      </div>

      <section aria-labelledby="momento-titulo" className="mt-[76px] max-md:mt-14">
        <SectionTitle nota="Um passo de cada vez">
          <span id="momento-titulo">Primeiro guia por momento</span>
        </SectionTitle>
        <div className="mt-2 flex flex-col">
          {INDICACOES.map((ind) => {
            const artigo = resolverIndicacao(posts, ind);
            if (!artigo) return null;
            return (
              <div
                key={ind.slug}
                className="grid items-center gap-x-8 gap-y-3.5 border-t border-border px-0.5 py-[22px] last:border-b min-[901px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
              >
                <div className="min-w-0">
                  <h3 className="m-0 text-[20px] font-extrabold leading-[1.35]">{ind.rotulo}</h3>
                  <p className="m-0 mt-1.5 text-[15px] leading-[1.55] text-muted-foreground">
                    {ind.porque}
                  </p>
                </div>
                <div className="flex min-w-0 flex-wrap gap-2.5">
                  <Link
                    to="/post/$slug"
                    params={{ slug: artigo.slug }}
                    className={`${btnPrimaryCard} min-w-0 justify-start px-5 text-left text-base`}
                  >
                    <span className="min-w-0">
                      Ler: {artigo.title}{" "}
                      <span className="whitespace-nowrap">({minutosDeLeitura(artigo)} min) →</span>
                    </span>
                  </Link>
                  <Link
                    to="/nicho/$slug"
                    params={{ slug: ind.assuntoSlug }}
                    className={`${btnGhostCard} min-w-0 justify-start px-5 text-left text-base`}
                  >
                    <span className="min-w-0">Trilha do assunto</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="trilhas-titulo" className="mt-[76px] max-md:mt-14">
        <SectionTitle
          link={
            <Link
              to="/assuntos"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1 py-2.5 font-extrabold text-orange-text hover:underline"
            >
              Ver todos os assuntos →
            </Link>
          }
        >
          <span id="trilhas-titulo">Trilhas por frente</span>
        </SectionTitle>
        <div className="grid gap-[22px] lg:grid-cols-3">
          {grupos.map((grupo) => (
            <ColunaDireto key={grupo.slug} grupo={grupo} modo="trilhas" artigos={[]} />
          ))}
        </div>
      </section>

      <section
        id="salvos"
        aria-labelledby="salvos-titulo"
        className="mt-[76px] scroll-mt-8 max-md:mt-14"
      >
        <SectionTitle nota="Neste navegador, neste aparelho">
          <span id="salvos-titulo">Salvos para ler depois</span>
        </SectionTitle>
        <ListaSalvos posts={posts} />
      </section>

      <section aria-labelledby="comecar-ultimas-titulo" className="mt-[76px] max-md:mt-14">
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
          <span id="comecar-ultimas-titulo">Últimas publicações</span>
        </SectionTitle>
        <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
          {posts.slice(0, 3).map((post) => (
            <ListCard key={post.id} post={post} />
          ))}
        </div>
      </section>
    </div>
  );
}

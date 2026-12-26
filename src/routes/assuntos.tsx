import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nicheCountsQuery, nichesQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { loadSite, seoHead } from "@/lib/seo";
import { CartaoAssunto, numeroGrupo } from "@/components/blog/Reading";

export const Route = createFileRoute("/assuntos")({
  loader: async ({ context: { queryClient } }) => {
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
    ]);
    await queryClient.ensureQueryData(nicheCountsQuery(niches));
    return { site };
  },
  head: ({ loaderData }) => {
    const name = loaderData?.site?.name ?? "Blog";
    const seo = seoHead({
      site: loaderData?.site,
      title: "Assuntos: dinheiro, casa e mente por tema",
      description: `Todos os assuntos do ${name}, do aluguel à saída das dívidas: escolha o que mais parece com a sua vida e comece por ali.`,
      path: "/assuntos",
    });
    const origin = loaderData?.site?.origin;
    if (!origin) return seo;
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "@id": `${origin}/assuntos/`,
            name: "Assuntos: dinheiro, casa e mente por tema",
            url: `${origin}/assuntos/`,
            inLanguage: loaderData.site.lang,
            isPartOf: { "@id": `${origin}/#website` },
          }),
        },
      ],
    };
  },
  component: AssuntosPage,
});

function AssuntosPage() {
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const grupos = gruposDeAssuntos(niches, totais);

  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <div className="max-w-[860px] pt-[52px]">
        <p className="m-0 mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
          Casa · Mente · Bolso
        </p>
        <h1 className="m-0 mb-4 text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em]">
          Assuntos
        </h1>
        <p className="m-0 font-serif text-[21px] leading-[1.55] text-muted-foreground">
          Oito nichos, três frentes. Escolha o assunto que combina com o seu momento — cada um tem
          guias curtos, na ordem em que você precisa deles.
        </p>
      </div>

      {grupos.map((g) => (
        <section
          key={g.slug}
          id={`grupo-${g.slug}`}
          aria-labelledby={`grupo-titulo-${g.slug}`}
          className="mt-[76px] scroll-mt-8 max-md:mt-14"
        >
          <div className="mb-7 border-b-2 border-foreground pb-3.5">
            <h2
              id={`grupo-titulo-${g.slug}`}
              className="m-0 text-[28px] font-extrabold leading-[1.2] tracking-[-0.01em]"
            >
              {numeroGrupo(g.slug) && (
                <span className="mr-2.5 text-orange-text">{numeroGrupo(g.slug)}</span>
              )}
              {g.nome}
            </h2>
            <p className="m-0 mt-1.5 text-[15.5px] text-muted-foreground">{g.descricao}</p>
          </div>
          <div className="grid gap-[18px] md:grid-cols-2 lg:grid-cols-3">
            {g.assuntos.map((a) => (
              <CartaoAssunto
                key={a.id}
                grupoNome={g.nome}
                nomeCurto={a.nomeCurto}
                descricao={a.descricaoCurta}
                total={a.total}
                slug={a.slug}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

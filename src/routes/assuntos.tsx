import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { nicheCountsQuery, nichesQuery } from "@/lib/api";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { loadSite, seoHead } from "@/lib/seo";
import { EmailSignup } from "@/components/blog/EmailSignup";
import { blogConfig } from "@/data/blog.config";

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
    return seoHead({
      site: loaderData?.site,
      title: "Assuntos",
      description: `Todos os assuntos do ${name}, do aluguel à saída das dívidas: escolha o que mais parece com a sua vida e comece por ali.`,
      path: "/assuntos",
    });
  },
  component: AssuntosPage,
});

function AssuntosPage() {
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const grupos = gruposDeAssuntos(niches, totais);

  return (
    <div className="site-gutter mx-auto max-w-6xl py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-primary">Índice</p>
      <h1 className="mt-2 text-[clamp(1.65rem,3.3vw,2.35rem)] font-black tracking-tight">
        Assuntos
      </h1>
      <p className="mt-3 max-w-2xl text-lg leading-snug text-muted-foreground">
        Cada assunto trata de uma vida possível — não de um manual genérico. Escolha o que mais
        parece com a sua e comece por ali.
      </p>

      {grupos.map((g) => (
        <section key={g.slug} aria-labelledby={`grupo-${g.slug}`} className="mt-12">
          <div className="border-b-2 border-ink pb-2">
            <h2
              id={`grupo-${g.slug}`}
              className="inline-block bg-ink px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ink-foreground"
            >
              {g.nome}
            </h2>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{g.descricao}</p>

          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.assuntos.map((a) => (
              <li
                key={a.id}
                className="flex flex-col rounded-[18px] border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-bold leading-snug">
                    <Link
                      to="/nicho/$slug"
                      params={{ slug: a.slug }}
                      className="hover:text-primary"
                    >
                      {a.nomeCurto}
                    </Link>
                  </h3>
                  <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {a.emBreve ? "em breve" : `${a.total} ${a.total === 1 ? "artigo" : "artigos"}`}
                  </span>
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {a.descricaoCurta}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold uppercase tracking-wider">
                  <Link
                    to="/nicho/$slug"
                    params={{ slug: a.slug }}
                    className="text-primary hover:underline"
                  >
                    {a.emBreve ? "Conhecer o assunto →" : "Ler os artigos →"}
                  </Link>
                  <Link
                    to="/assuntos"
                    hash="receber"
                    className="text-muted-foreground hover:text-primary"
                  >
                    Receber novidades
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section
        id="receber"
        aria-labelledby="receber-titulo"
        className="mt-16 scroll-mt-24 border-t border-border pt-10"
      >
        <h2 id="receber-titulo" className="text-2xl font-black tracking-tight">
          {blogConfig.email.microcopy.home}
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Um e-mail quando sair artigo novo. Sem spam e com cancelamento em um clique.
        </p>
        <div className="mt-5 max-w-xl">
          <EmailSignup variante="faixa" />
        </div>
      </section>
    </div>
  );
}

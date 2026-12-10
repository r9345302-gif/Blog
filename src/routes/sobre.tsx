import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { settingsQuery, authorsQuery } from "@/lib/api";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/sobre")({
  loader: async ({ context: { queryClient } }) => {
    const [site] = await Promise.all([loadSite(queryClient), queryClient.ensureQueryData(authorsQuery())]);
    return { site };
  },
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Sobre nós",
      description: loaderData?.site ? `Conheça a proposta e a equipe por trás de ${loaderData.site.name}.` : "Conheça a proposta e a equipe do site.",
      path: "/sobre",
    }),
  component: About,
});

/** Cada bloco é um parágrafo; linhas começando com "## " viram subtítulo. */
function AboutText({ text }: { text: string }) {
  return (
    <div className="space-y-5">
      {text
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block, i) =>
          block.startsWith("## ") ? (
            <h2 key={i} className="pt-4 text-2xl font-black leading-tight">
              {block.slice(3).trim()}
            </h2>
          ) : (
            <p key={i} className="whitespace-pre-line">
              {block}
            </p>
          ),
        )}
    </div>
  );
}

function About() {
  const { data } = useSuspenseQuery(settingsQuery());
  const { data: authors } = useSuspenseQuery(authorsQuery());
  return (
    <div className="sobre-page site-gutter mx-auto max-w-2xl py-16">
      <p className="text-xs font-bold uppercase tracking-widest text-primary">Sobre</p>
      <h1 className="mt-2 font-black">Sobre nós</h1>
      <div className="sobre-texto mt-6 font-serif">
        <AboutText text={data.about} />
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          to="/nicho/$slug"
          params={{ slug: "primeiros-passos" }}
          className="inline-flex items-center justify-center bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
        >
          Começar pelos primeiros passos
        </Link>
        <Link
          to="/arquivo"
          className="inline-flex items-center justify-center border border-border px-5 py-2.5 text-sm font-bold hover:border-primary hover:text-primary"
        >
          Ver todos os artigos
        </Link>
      </div>
      {authors.length > 0 && <section className="mt-12 border-t pt-8">
        <h2 className="text-2xl font-black">Sobre os autores</h2>
        <ul className="mt-4 space-y-4">{authors.map((a) => <li key={a.id}>
          <Link to="/autor/$slug" params={{ slug: a.slug }} className="font-semibold hover:text-primary">{a.name}</Link>
          <p className="text-sm text-muted-foreground">{a.role_label || (a.kind === "pessoa" ? "Pessoa" : a.kind === "assistente_ia" ? "Assistente de IA" : "Equipe editorial")}</p>
        </li>)}</ul>
      </section>}
      {data.editorial_policy?.trim() && (
        <section className="mt-12 border-t pt-8">
          <h2 className="text-2xl font-black">Como produzimos o conteúdo</h2>
          <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{data.editorial_policy}</p>
        </section>
      )}
    </div>
  );
}

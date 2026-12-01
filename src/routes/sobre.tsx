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

function About() {
  const { data } = useSuspenseQuery(settingsQuery());
  const { data: authors } = useSuspenseQuery(authorsQuery());
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-5xl font-black">Sobre nós</h1>
      <div className="mt-6 space-y-5 font-serif text-xl leading-relaxed">
        {data.about.split(/\n\s*\n/).map((par, i) => (
          <p key={i} className="whitespace-pre-line">
            {par.trim()}
          </p>
        ))}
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

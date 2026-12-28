import { createFileRoute, notFound } from "@tanstack/react-router";
import { nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { blogConfig } from "@/data/blog.config";
import { loadSite, seoHead } from "@/lib/seo";
import { ListaArquivo } from "./arquivo";

export const Route = createFileRoute("/arquivo_/pagina/$numero")({
  loader: async ({ params, context: { queryClient } }) => {
    const pagina = Number(params.numero);
    // Pré-carrega as mesmas consultas da lista: sem isso o SSR desta rota abre um
    // limite de Suspense e o HTML estático fica com <main> vazio até o JavaScript rodar.
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
    ]);
    // P0 (28/12): só a fatia desta página no HTML; total vem da contagem.
    const [posts, totais] = await Promise.all([
      queryClient.ensureQueryData(
        postsQuery({ limit: blogConfig.porPagina, offset: (pagina - 1) * blogConfig.porPagina }),
      ),
      queryClient.ensureQueryData(nicheCountsQuery(niches)),
    ]);
    const total = Object.values(totais).reduce((a, b) => a + b, 0);
    if (
      !Number.isSafeInteger(pagina) ||
      pagina < 2 ||
      String(pagina) !== params.numero ||
      (pagina - 1) * blogConfig.porPagina >= total ||
      posts.length === 0
    )
      throw notFound();
    return { pagina, site };
  },
  head: ({ loaderData: d }) =>
    d
      ? seoHead({
          site: d.site,
          title: `Todos os artigos: página ${d.pagina}`,
          description: `Continue explorando os guias de finanças pessoais, em ordem de publicação. Página ${d.pagina}.`,
          path: `/arquivo/pagina/${d.pagina}`,
          // Listagem duplicada fora do sitemap (SEO 23/12): navegável e
          // com follow para os artigos, sem competir com /arquivo/.
          noindex: true,
          robots: "noindex,follow",
        })
      : {},
  component: Pagina,
});
function Pagina() {
  const { pagina } = Route.useLoaderData();
  return <ListaArquivo pagina={pagina} />;
}

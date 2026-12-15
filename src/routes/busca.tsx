import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { postsQuery } from "@/lib/api";
import { PostList } from "@/components/blog/PostCards";
import { EmailSignup } from "@/components/blog/EmailSignup";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/busca")({
  validateSearch: z.object({ q: z.string().catch("") }),
  loader: async ({ context: { queryClient } }) => ({ site: await loadSite(queryClient) }),
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Buscar artigos",
      description: "Encontre artigos por palavra-chave em todos os assuntos do blog.",
      path: "/busca",
      noindex: true,
    }),
  component: SearchPage,
});

function SearchPage() {
  const { q: searchQ } = Route.useSearch();
  // A página é pré-renderizada em /busca/ sem parâmetros; ao abrir /busca/?q=... o
  // HTML hidrata primeiro no estado vazio e só depois aplica a consulta da URL.
  // Ler o parâmetro direto no primeiro render divergia do HTML e causava o erro #418.
  const [q, setQ] = useState("");
  const [value, setValue] = useState("");
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setQ(searchQ);
    setValue(searchQ);
    setMounted(true);
  }, [searchQ]);
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    ...postsQuery({ search: q, limit: 30 }),
    enabled: mounted && q.trim().length > 1,
  });
  const resultados = data ?? [];

  return (
    <div className="site-gutter mx-auto max-w-4xl py-12">
      <h1 className="text-[clamp(1.65rem,3.3vw,2.35rem)] font-black">Buscar</h1>
      <form
        role="search"
        className="mt-6 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ to: "/busca", search: { q: value } });
        }}
      >
        <label htmlFor="busca-pagina" className="sr-only">
          Buscar artigos por palavra-chave
        </label>
        <input
          id="busca-pagina"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-12 flex-1 border border-input bg-card px-4 text-lg outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Digite um assunto…"
          autoFocus
          autoComplete="off"
        />
        <button className="h-12 bg-primary px-6 font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
          Buscar
        </button>
      </form>

      <p role="status" aria-live="polite" className="mt-6 text-sm text-muted-foreground">
        {q.trim().length < 2
          ? "Digite pelo menos duas letras."
          : isLoading
            ? "Buscando…"
            : resultados.length === 0
              ? `Nenhum artigo encontrado para "${q}".`
              : `${resultados.length} ${resultados.length === 1 ? "artigo encontrado" : "artigos encontrados"}.`}
      </p>

      <div className="mt-6">
        {q.trim().length >= 2 && !isLoading && resultados.length > 0 && (
          <PostList posts={resultados} />
        )}

        {q.trim().length >= 2 && !isLoading && resultados.length === 0 && (
          <div className="mt-4 space-y-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Tente outra palavra ou explore os assuntos do blog:
              </p>
              <Link
                to="/assuntos"
                className="mt-2 inline-block text-sm font-bold text-primary hover:underline"
              >
                Ver todos os assuntos →
              </Link>
            </div>
            <EmailSignup variante="cartao" titulo="Avisamos quando sair artigo novo" />
          </div>
        )}
      </div>
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { postsQuery } from "@/lib/api";
import { PostList } from "@/components/blog/PostCards";
import { btnPrimary } from "@/components/blog/Reading";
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

  const chip =
    "inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border-[1.5px] border-foreground bg-transparent px-[18px] py-2.5 text-[14.5px] font-bold text-foreground transition hover:border-primary hover:text-orange-text";

  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <div className="max-w-[860px] pt-[52px]">
        <p className="m-0 mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
          Arquivo
        </p>
        <h1 className="m-0 mb-4 text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em]">
          Buscar no Pauta
        </h1>
        <p className="m-0 font-serif text-[21px] leading-[1.55] text-muted-foreground">
          Busque por palavra em todos os artigos publicados — ou comece por uma destas:
        </p>
      </div>

      <form
        role="search"
        className="mt-9 max-w-[580px]"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ to: "/busca", search: { q: value } });
        }}
      >
        <label htmlFor="busca-pagina" className="mb-2 block font-bold">
          Buscar artigos
        </label>
        <div className="flex items-center gap-2">
          <input
            id="busca-pagina"
            type="search"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-foreground bg-card px-4 text-base text-foreground outline-none placeholder:text-muted-foreground"
            placeholder="Ex.: dívidas, primeiro salário, TDAH…"
            autoFocus
            autoComplete="off"
          />
          <button className="h-11 shrink-0 rounded-full bg-primary-btn px-5 font-bold text-white transition hover:bg-primary-btn-hover">
            Buscar
          </button>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {["dívidas", "reserva", "TDAH", "primeiro salário"].map((termo) => (
          <button
            key={termo}
            type="button"
            className={chip}
            onClick={() => navigate({ to: "/busca", search: { q: termo } })}
          >
            {termo}
          </button>
        ))}
      </div>

      <p
        role="status"
        aria-live="polite"
        className="mb-5 mt-[26px] text-[15.5px] font-bold text-muted-foreground"
      >
        {q.trim().length < 2
          ? "Digite pelo menos duas letras."
          : isLoading
            ? "Buscando…"
            : resultados.length === 0
              ? `Nenhum artigo encontrado para “${q}”.`
              : `${resultados.length} ${resultados.length === 1 ? "artigo encontrado" : "artigos encontrados"}.`}
      </p>

      {q.trim().length >= 2 && !isLoading && resultados.length > 0 && (
        <PostList posts={resultados} />
      )}

      {q.trim().length >= 2 && !isLoading && resultados.length === 0 && (
        <div className="rounded-[18px] border-[1.5px] border-dashed border-border bg-card px-7 py-[52px] text-center">
          <h2 className="m-0 mb-2.5 text-[24px] font-extrabold">Nada por aqui — ainda</h2>
          <p className="mx-auto m-0 mb-6 max-w-[440px] leading-[1.6] text-muted-foreground">
            Nenhum artigo combina com essa busca. Tente uma palavra mais curta ou limpe os filtros
            para ver tudo o que já foi publicado.
          </p>
          <Link to="/arquivo" search={{}} className={btnPrimary}>
            Limpar busca e filtros
          </Link>
        </div>
      )}
    </div>
  );
}

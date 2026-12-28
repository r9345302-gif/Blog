import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useEffect, useMemo, useState } from "react";
import { nicheCountsQuery, nichesQuery, postsQuery } from "@/lib/api";
import { gruposDeAssuntos, nomeCurto } from "@/lib/taxonomy";
import { blogConfig } from "@/data/blog.config";
import { ListCard, minutosDeLeitura } from "@/components/blog/PostCards";
import { btnGhost, btnPrimary } from "@/components/blog/Reading";
import { useSalvos } from "@/lib/salvos";
import { loadSite, seoHead } from "@/lib/seo";

const POR_PAGINA = blogConfig.porPagina;

const buscaSchema = z.object({
  q: z.string().optional().catch(undefined),
  assunto: z.string().optional().catch(undefined),
  pagina: z.number().int().min(1).optional().catch(undefined),
  salvos: z.boolean().optional().catch(undefined),
  ordem: z.enum(["recentes", "antigos", "curta"]).optional().catch(undefined),
});

export const Route = createFileRoute("/arquivo")({
  validateSearch: buscaSchema,
  loader: async ({ context: { queryClient } }) => {
    const [site, niches] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(nichesQuery()),
    ]);
    await Promise.all([
      // Mesma chave do componente (offset explícito): sem isso o SSR suspende
      // e o HTML estático fica com <main> vazio (verify-build reprova).
      queryClient.ensureQueryData(postsQuery({ limit: POR_PAGINA, offset: 0 })),
      queryClient.ensureQueryData(nicheCountsQuery(niches)),
    ]);
    return { site };
  },
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData?.site,
      title: "Todos os artigos de finanças pessoais",
      description:
        "Todos os guias de finanças pessoais do Pauta, do mais recente ao mais antigo: busque por palavra ou filtre pelo assunto e escolha pelo tempo de leitura.",
      path: "/arquivo",
    }),
  component: Archive,
});

function Archive() {
  const search = Route.useSearch();
  // /arquivo/ é pré-renderizado sem filtros; aplica os parâmetros da URL só
  // depois da hidratação para não divergir do HTML estático (React #418).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <ListaArquivo
      q={mounted ? search.q : undefined}
      assunto={mounted ? search.assunto : undefined}
      pagina={mounted ? (search.pagina ?? 1) : 1}
      salvos={mounted ? !!search.salvos : false}
      ordem={mounted ? search.ordem : undefined}
    />
  );
}

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const SUGESTOES = ["dívidas", "reserva", "TDAH", "casamento"];

export function ListaArquivo({
  q,
  assunto,
  pagina,
  salvos = false,
  ordem,
}: {
  q?: string | undefined;
  assunto?: string | undefined;
  pagina: number;
  salvos?: boolean;
  ordem?: "recentes" | "antigos" | "curta" | undefined;
}) {
  // P0 (28/12): o HTML pré-renderizado carrega só a página visível (12 cartões).
  // A lista inteira (busca/filtro/ordenação) baixa sob demanda no navegador,
  // ao focar a busca ou aplicar filtro — antes eram 62 cartões serializados
  // no HTML do arquivo, a página mais pesada do site.
  const { data: primeiraPagina } = useSuspenseQuery(
    postsQuery({ limit: POR_PAGINA, offset: (pagina - 1) * POR_PAGINA }),
  );
  const comFiltroInicial = Boolean(q || assunto || salvos || ordem);
  const [querTudo, setQuerTudo] = useState(comFiltroInicial);
  useEffect(() => {
    if (comFiltroInicial) setQuerTudo(true);
  }, [comFiltroInicial]);
  const { data: todos } = useQuery({ ...postsQuery({ limit: 1000 }), enabled: querTudo });
  const posts = todos ?? primeiraPagina;
  const { data: niches } = useSuspenseQuery(nichesQuery());
  const { data: totais } = useSuspenseQuery(nicheCountsQuery(niches));
  const grupos = gruposDeAssuntos(niches, totais);
  const slugsSalvos = useSalvos();
  const navigate = useNavigate();
  const [textoBusca, setTextoBusca] = useState(q ?? "");
  useEffect(() => setTextoBusca(q ?? ""), [q]);
  // Busca ao digitar (MVP), refletida na URL sem empilhar histórico.
  useEffect(() => {
    if (textoBusca.trim() === (q ?? "")) return;
    const t = setTimeout(() => {
      navigate({
        to: "/arquivo",
        search: { q: textoBusca.trim() || undefined, assunto, salvos: salvos || undefined, ordem },
        replace: true,
      });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textoBusca]);

  const filtrados = useMemo(() => {
    let lista = posts;
    if (salvos) lista = lista.filter((p) => slugsSalvos.includes(p.slug));
    if (assunto) lista = lista.filter((p) => p.niche?.slug === assunto);
    const termos = normalizar(q ?? "")
      .split(/\s+/)
      .filter(Boolean);
    if (termos.length > 0) {
      lista = lista.filter((p) => {
        const alvo = normalizar(
          [
            p.title,
            p.excerpt,
            p.niche ? nomeCurto(p.niche.slug, p.niche.name) : "",
            p.niche?.name ?? "",
            ...(p.tags ?? []).map((t) => t.name),
          ].join(" "),
        );
        return termos.every((termo) => alvo.includes(termo));
      });
    }
    const ordenados = [...lista];
    if (ordem === "antigos") {
      ordenados.sort((a, b) => (a.published_at ?? "").localeCompare(b.published_at ?? ""));
    } else if (ordem === "curta") {
      ordenados.sort((a, b) => minutosDeLeitura(a) - minutosDeLeitura(b));
    } else {
      ordenados.sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
    }
    return ordenados;
  }, [posts, salvos, slugsSalvos, assunto, q, ordem]);

  const comFiltro = Boolean(q || assunto || salvos || ordem);
  const totalSemFiltro = Object.values(totais).reduce((a, b) => a + b, 0);
  const carregandoTudo = comFiltro && !todos;
  const totalExibido = comFiltro ? filtrados.length : totalSemFiltro || filtrados.length;
  const paginas = Math.max(1, Math.ceil(totalExibido / POR_PAGINA));
  const atual = Math.min(Math.max(1, pagina), paginas);
  const visiveis = comFiltro
    ? filtrados.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA)
    : primeiraPagina;
  const assuntoAtual = grupos.flatMap((g) => g.assuntos).find((a) => a.slug === assunto);

  const chipClasse = (ativo: boolean) =>
    `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border-[1.5px] px-[18px] py-2.5 text-[14.5px] font-bold transition ${
      ativo
        ? "border-primary-btn bg-primary-btn text-white"
        : "border-foreground bg-transparent text-foreground hover:border-primary hover:text-orange-text"
    }`;

  const pageLink = (n: number, label: string) =>
    n < 1 || n > paginas ? (
      <span />
    ) : comFiltro || n === 1 ? (
      <Link
        className={`${btnGhost} min-h-[44px] px-5 py-2.5 text-[15px]`}
        to="/arquivo"
        search={{ q, assunto, salvos: salvos || undefined, ordem, pagina: n > 1 ? n : undefined }}
      >
        {label}
      </Link>
    ) : (
      <Link
        className={`${btnGhost} min-h-[44px] px-5 py-2.5 text-[15px]`}
        to="/arquivo/pagina/$numero"
        params={{ numero: String(n) }}
      >
        {label}
      </Link>
    );

  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <div className="max-w-[860px] pt-[52px]">
        <p className="m-0 mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
          Arquivo
        </p>
        <h1 className="m-0 mb-4 text-[38px] font-extrabold leading-[1.15] tracking-[-0.02em] [text-wrap:balance]">
          Todos os artigos
        </h1>
        <p className="m-0 font-serif text-[21px] leading-[1.55] text-muted-foreground">
          Busque por palavra ou filtre pelo assunto — do mais recente ao mais antigo. Cada cartão
          mostra tempo de leitura e data, para você escolher sabendo quanto tempo vai levar.
        </p>
      </div>

      <div className="mt-9 flex flex-col gap-5">
        <form
          role="search"
          className="max-w-[580px]"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({
              to: "/arquivo",
              search: {
                q: textoBusca.trim() || undefined,
                assunto,
                salvos: salvos || undefined,
                ordem,
              },
            });
          }}
        >
          <label htmlFor="busca-arquivo" className="mb-2 block font-bold">
            Buscar artigos
          </label>
          <div className="flex items-center gap-2">
            <input
              id="busca-arquivo"
              type="search"
              value={textoBusca}
              onFocus={() => setQuerTudo(true)}
              onChange={(e) => setTextoBusca(e.target.value)}
              placeholder="Ex.: dívidas, primeiro salário, TDAH…"
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-foreground bg-card px-4 text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              className="h-11 shrink-0 rounded-full bg-primary-btn px-5 font-bold text-white transition hover:bg-primary-btn-hover"
            >
              Buscar
            </button>
          </div>
        </form>

        <nav aria-label="Filtrar por assunto" className="flex flex-wrap gap-2">
          <Link
            to="/arquivo"
            search={{ q, ordem }}
            aria-pressed={!assunto && !salvos}
            className={chipClasse(!assunto && !salvos)}
          >
            Todos
          </Link>
          <Link
            to="/arquivo"
            search={{ q, ordem, salvos: true }}
            aria-pressed={salvos}
            className={chipClasse(salvos)}
          >
            Salvos
            {slugsSalvos.length > 0 && (
              <span className="ml-1.5 rounded-full bg-white/25 px-2 py-[2px] text-[12.5px] font-extrabold">
                {slugsSalvos.length}
              </span>
            )}
          </Link>
          {grupos
            .flatMap((g) => g.assuntos)
            .map((a) => (
              <Link
                key={a.id}
                to="/arquivo"
                search={{ q, ordem, assunto: a.slug }}
                aria-pressed={assunto === a.slug}
                className={chipClasse(assunto === a.slug)}
              >
                {a.nomeCurto}
              </Link>
            ))}
        </nav>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="ordenar-arquivo" className="text-[15px] font-bold">
            Ordenar por
          </label>
          <select
            id="ordenar-arquivo"
            value={ordem ?? "recentes"}
            onChange={(e) =>
              navigate({
                to: "/arquivo",
                search: {
                  q,
                  assunto,
                  salvos: salvos || undefined,
                  ordem: e.target.value as "recentes" | "antigos" | "curta",
                },
              })
            }
            className="min-h-[44px] rounded-full border-[1.5px] border-foreground bg-card px-4 py-2 text-[15px] font-semibold text-foreground"
          >
            <option value="recentes">Mais recentes</option>
            <option value="antigos">Mais antigos</option>
            <option value="curta">Leitura mais curta</option>
          </select>
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className="mb-5 mt-[26px] text-[15.5px] font-bold text-muted-foreground"
      >
        {totalExibido} {totalExibido === 1 ? "artigo" : "artigos"}
        {assuntoAtual ? ` em ${assuntoAtual.nomeCurto}` : ""}
        {q ? ` para “${q}”` : ""}
        {salvos ? " salvos neste navegador" : ""}.
      </p>

      {carregandoTudo ? (
        <p role="status" className="py-10 text-center font-semibold text-muted-foreground">
          Carregando todos os artigos para filtrar…
        </p>
      ) : visiveis.length === 0 ? (
        <div className="rounded-[18px] border-[1.5px] border-dashed border-border bg-card px-7 py-[52px] text-center">
          <h2 className="m-0 mb-2.5 text-[24px] font-extrabold">Nada por aqui — ainda</h2>
          <p className="mx-auto m-0 mb-6 max-w-[440px] leading-[1.6] text-muted-foreground">
            {salvos
              ? "Você ainda não salvou nenhum guia neste navegador. Abra um guia e toque em Salvar junto ao autor."
              : "Nenhum artigo combina com essa busca. Tente uma palavra mais curta ou limpe os filtros para ver tudo o que já foi publicado."}
          </p>
          <div className="mb-6 flex flex-wrap justify-center gap-2">
            {SUGESTOES.map((termo) => (
              <Link key={termo} to="/arquivo" search={{ q: termo }} className={chipClasse(false)}>
                {termo}
              </Link>
            ))}
          </div>
          <Link to="/arquivo" search={{}} className={btnPrimary}>
            Limpar busca e filtros
          </Link>
        </div>
      ) : (
        <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
          {visiveis.map((p) => (
            <ListCard key={p.id} post={p} />
          ))}
        </div>
      )}

      {paginas > 1 && (
        <nav
          aria-label="Paginação do arquivo"
          className="mt-10 flex items-center justify-between gap-4 border-t border-border pt-5"
        >
          {pageLink(atual - 1, "← Anterior")}
          <span className="text-sm font-semibold text-muted-foreground" aria-current="page">
            Página {atual} de {paginas}
          </span>
          {pageLink(atual + 1, "Próxima\u00A0→")}
        </nav>
      )}
    </div>
  );
}

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Post } from "@/lib/types";
import { nomeCurto } from "@/lib/taxonomy";

/**
 * Cabeçalho do artigo: a capa é o fundo do bloco inicial, de canto a canto
 * da tela (sem margem lateral e sem cantos arredondados), com migalhas,
 * selo, manchete, resumo e a linha de autoria (children) por cima, dentro
 * da coluna de 820px, tudo centralizado (sidebar/colunas, 02/01/2027). O véu escuro é forte o bastante para o texto claro
 * passar contraste AA sobre qualquer capa — foto clara do Pexels ou
 * ilustração laranja: no ponto mais claro do véu (canto direito, meio da
 * altura) a opacidade combinada ainda é ~69%, então mesmo sobre imagem
 * branca o fundo efetivo fica escuro o bastante para o branco passar de
 * 7:1 e o creme dos textos secundários passar de 4,5:1. Sem capa, o bloco mantém o
 * fundo do tema, sem buraco visual.
 */
export function PostHero({ post, children }: { post: Post; children?: ReactNode }) {
  const sobreCapa = !!post.cover_url;
  return (
    <section
      className={
        sobreCapa
          ? "relative isolate flex min-h-[clamp(480px,68svh,620px)] items-end overflow-hidden bg-[#140b06] text-white"
          : "relative"
      }
    >
      {sobreCapa && (
        <>
          <img
            src={post.cover_url ?? undefined}
            srcSet={
              post.cover_thumb_url
                ? `${post.cover_thumb_url} 960w, ${post.cover_url} 1600w`
                : undefined
            }
            sizes="(max-width: 640px) 480px, 100vw"
            alt={post.cover_alt?.trim() || post.title}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(10,6,3,0.72)_0%,rgba(10,6,3,0.64)_55%,rgba(10,6,3,0.56)_100%),linear-gradient(to_top,rgba(10,6,3,0.68)_0%,rgba(10,6,3,0.30)_55%,rgba(10,6,3,0.42)_100%)]"
          />
        </>
      )}
      <div className="site-gutter relative mx-auto w-full max-w-7xl">
        <div className={`mx-auto max-w-[820px] ${sobreCapa ? "pb-10 pt-16" : "pt-11"}`}>
          <nav
            aria-label="Migalhas"
            className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[14.5px] font-semibold ${
              sobreCapa ? "text-[#f3e7d7]" : "text-muted-foreground"
            }`}
          >
            <Link
              to="/"
              className={`inline-flex min-h-[44px] items-center px-1 py-2.5 ${
                sobreCapa ? "hover:text-white hover:underline" : "hover:text-orange-text"
              }`}
            >
              Início
            </Link>
            {post.niche && (
              <>
                <span aria-hidden className={sobreCapa ? "text-orange-text" : "text-orange-text"}>
                  /
                </span>
                <Link
                  to="/nicho/$slug"
                  params={{ slug: post.niche.slug }}
                  className={`inline-flex min-h-[44px] items-center px-1 py-2.5 ${
                    sobreCapa ? "hover:text-white hover:underline" : "hover:text-orange-text"
                  }`}
                >
                  {nomeCurto(post.niche.slug, post.niche.name)}
                </Link>
              </>
            )}
            <span aria-hidden className={sobreCapa ? "text-orange-text" : "text-orange-text"}>
              /
            </span>
            <span
              aria-current="page"
              className={`px-1 py-2.5 ${sobreCapa ? "text-white" : "text-foreground"}`}
            >
              {post.title}
            </span>
          </nav>

          {post.niche && (
            <div className="text-center">
            <Link
              to="/nicho/$slug"
              params={{ slug: post.niche.slug }}
              className="mt-2 inline-flex min-h-[44px] items-center rounded-md bg-primary-btn px-2.5 py-[5px] text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-white hover:bg-primary-btn-hover"
            >
              {nomeCurto(post.niche.slug, post.niche.name)}
            </Link>
            </div>
          )}
          <h1
            id="post-hero"
            className="mx-auto mb-4 mt-3 max-w-[820px] text-center text-[36px] font-extrabold leading-[1.18] tracking-[-0.015em] [overflow-wrap:anywhere] [text-wrap:balance] max-[760px]:text-[30px]"
          >
            {post.title}
          </h1>
          {post.excerpt && (
            <p
              className={`mx-auto max-w-[760px] text-center font-serif text-[21px] leading-[1.55] ${
                sobreCapa ? "text-[#f7ead9]" : "text-muted-foreground"
              }`}
            >
              {post.excerpt}
            </p>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}

/** Crédito/legenda da capa, logo abaixo do hero, fora da imagem. */
export function PostCoverCredit({ children }: { children?: string }) {
  if (!children?.trim()) return null;
  return (
    <p className="mx-auto max-w-[820px] pt-2 text-right text-[12px] leading-snug text-muted-foreground">
      {children}
    </p>
  );
}

/**
 * "O tema em números" do MVP: caixa surface-2 com título laranja e três
 * números grandes. Só com fatos reais do artigo; sem fatos, não inventa.
 */
export function PostFacts({ facts }: { facts?: Post["hero_facts"] }) {
  const lista = (facts ?? []).filter((f) => f && f.value?.trim() && f.label?.trim()).slice(0, 3);
  if (!lista.length) return null;
  return (
    <section
      aria-label="O tema em números"
      className="my-8 rounded-[18px] border border-border bg-surface-2 p-[24px_26px] [overflow-wrap:normal]"
    >
      <h2 className="m-0 mb-4 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
        O tema em números
      </h2>
      <dl
        className={`m-0 grid gap-5 ${lista.length === 3 ? "sm:grid-cols-3" : lista.length === 2 ? "sm:grid-cols-2" : ""}`}
      >
        {lista.map((f) => (
          <div key={`${f.value}-${f.label}`}>
            <dt className="text-[34px] font-black leading-none tracking-[-0.02em]">{f.value}</dt>
            <dd className="m-0 mt-1.5 text-[14px] leading-[1.5] text-muted-foreground">
              {f.label}
              {f.source?.trim() && (
                <>
                  {" "}
                  <span className="whitespace-nowrap">({f.source})</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

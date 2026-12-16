import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";
import type { GrupoComAssuntos } from "@/lib/taxonomy";
import { nomeCurto } from "@/lib/taxonomy";
import { blogConfig } from "@/data/blog.config";
import { withBase } from "@/lib/utils";
import { Cover } from "./Cover";
import { Meta } from "./PostCards";
import { ProvaLeitura, btnGhost, btnPrimary, numeroGrupo, subGrupo } from "./Reading";

/**
 * Parte inicial do MVP de leitura: capa de jornal que vende a leitura.
 * Texto à esquerda, cartão do guia em destaque à direita, ilustração
 * full-bleed com degradê na base e "Comece por aqui" sobreposto a ela.
 * Sem captura de e-mail e sem crédito visível sobre a imagem.
 */
export function HomeHero({
  guia,
  grupos,
  totalGuias,
  totalAssuntos,
}: {
  guia: Post;
  grupos: GrupoComAssuntos[];
  totalGuias: number;
  totalAssuntos: number;
}) {
  return (
    <>
      <section
        aria-labelledby="home-hero"
        className="site-gutter mx-auto max-w-7xl pt-[54px] max-[760px]:pt-7"
      >
        <div className="grid items-center gap-[52px] min-[901px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] max-[900px]:gap-9">
          <div>
            <p className="m-0 mb-[18px] text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
              {blogConfig.pitch}
            </p>
            <h1
              id="home-hero"
              className="m-0 mb-5 text-[48px] font-extrabold leading-[1.1] tracking-[-0.02em] [text-wrap:balance] max-[760px]:text-[32px]"
            >
              O que ler hoje para organizar dinheiro, casa e cabeça — sem jargão.
            </h1>
            <p className="m-0 mb-[30px] max-w-[600px] font-serif text-[21.5px] leading-[1.55] text-muted-foreground max-[760px]:text-[19px]">
              Guias curtos e práticos para quem mora sozinho, casais, famílias, autônomos e
              neurodivergentes. Comece pelo guia em destaque, siga uma trilha por assunto ou salve
              para ler depois — sem cadastro, direto na leitura.
            </p>
            <div className="flex flex-wrap items-center gap-3 max-[760px]:[&>*]:flex-1">
              <Link to="/post/$slug" params={{ slug: guia.slug }} className={btnPrimary}>
                Ler o guia em destaque&nbsp;→
              </Link>
              <Link to="/assuntos" className={btnGhost}>
                Explorar os assuntos
              </Link>
            </div>
            <div className="mt-2.5">
              <a
                href="#quiz"
                className="inline-flex min-h-[44px] items-center px-1.5 py-3 text-base font-bold text-foreground underline underline-offset-4 hover:text-orange-text"
              >
                Não sabe por onde começar? Responda em um toque ↓
              </a>
            </div>
            <ProvaLeitura totalGuias={totalGuias} totalAssuntos={totalAssuntos} />
          </div>

          <Link
            to="/post/$slug"
            params={{ slug: guia.slug }}
            className="group flex flex-col overflow-hidden rounded-[24px] border border-border bg-card text-foreground no-underline shadow-[0_18px_40px_rgba(60,35,10,0.14)] transition hover:-translate-y-1 hover:border-primary"
          >
            <span className="block aspect-[16/9] shrink-0 overflow-hidden">
              <Cover
                post={guia}
                size="lg"
                className="h-full w-full"
                box="(max-width: 900px) 100vw, 520px"
              />
            </span>
            <span className="flex flex-col gap-2.5 p-[24px_26px_26px]">
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-orange-text">
                Guia em destaque
                {guia.niche ? ` · ${nomeCurto(guia.niche.slug, guia.niche.name)}` : ""}
              </span>
              <span className="text-[25px] font-extrabold leading-[1.25] tracking-[-0.01em] group-hover:text-orange-text">
                {guia.title}
              </span>
              {guia.excerpt && (
                <span className="line-clamp-3 text-[15.5px] leading-[1.55] text-muted-foreground">
                  {guia.excerpt}
                </span>
              )}
              <span className="mt-1 flex items-center justify-between gap-3">
                <Meta post={guia} />
                <span className="whitespace-nowrap font-extrabold text-orange-text">
                  Ler agora →
                </span>
              </span>
            </span>
          </Link>
        </div>
      </section>

      {/* Ilustração full-bleed, de um canto ao outro, degradê na base e
          "Comece por aqui" sobreposto — o charme é esse corte em camadas. */}
      <figure className="relative m-0 mt-[52px] max-[760px]:mt-9">
        <img
          src={withBase("hero-home.webp")}
          alt="Ilustração de um casal em casa à noite organizando contas e um caderno à mesa, com janela aberta para a cidade iluminada"
          width={1920}
          height={1280}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-[clamp(340px,50vw,560px)] w-full object-cover [object-position:center_62%] max-[760px]:h-[clamp(300px,86vw,420px)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-[linear-gradient(to_bottom,rgba(10,6,3,0),rgba(10,6,3,0.93))]"
        />
      </figure>

      <section
        aria-labelledby="comece-por-aqui"
        className="site-gutter relative z-[2] mx-auto -mt-[84px] max-w-7xl max-[760px]:-mt-16"
      >
        <h2
          id="comece-por-aqui"
          className="m-0 mb-4 text-[15px] font-extrabold uppercase tracking-[0.16em] text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.65)]"
        >
          Comece por aqui
        </h2>
        <div className="grid gap-5 min-[901px]:grid-cols-3">
          {grupos.map((g) => {
            const total = g.assuntos.reduce((soma, a) => soma + a.total, 0);
            return (
              <div
                key={g.slug}
                className="flex flex-col rounded-[18px] border border-white/[0.08] bg-dark-card p-[26px_26px_22px] text-dark-card-ink shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
              >
                <h3 className="m-0 mb-1.5 text-[24px] font-extrabold tracking-[-0.01em]">
                  {numeroGrupo(g.slug) && (
                    <span className="mr-2 text-[#ffa26b]">{numeroGrupo(g.slug)}</span>
                  )}
                  {g.nome}
                </h3>
                <p className="m-0 mb-4 text-[15.5px] leading-normal text-dark-card-muted">
                  {subGrupo(g.slug, g.descricao)}
                </p>
                <ul className="m-0 flex list-none flex-col p-0">
                  {g.assuntos.map((a) => (
                    <li key={a.id}>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: a.slug }}
                        className="flex min-h-[48px] w-full items-center justify-between gap-2.5 border-t border-white/[0.14] px-0.5 py-[13px] text-left text-base font-bold text-dark-card-ink no-underline hover:text-[#ffa26b]"
                      >
                        <span>{a.nomeCurto}</span>
                        <span className="shrink-0 text-[#ffa26b]" aria-hidden>
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-4">
                  <Link
                    to="/assuntos"
                    hash={`grupo-${g.slug}`}
                    className="inline-flex min-h-[44px] items-center px-0.5 py-2.5 text-left text-[14.5px] font-extrabold text-[#ffa26b] no-underline hover:underline"
                  >
                    Explorar {g.nome} · {total === 1 ? "1 artigo" : `${total} artigos`}&nbsp;→
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

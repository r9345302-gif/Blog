import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { chamadaEntrada, type EntradaHero } from "@/lib/hero-entradas";
import { blogConfig } from "@/data/blog.config";
import { withBase } from "@/lib/utils";

/**
 * Head da home no formato editorial (MVP aprovado): hero dividido — texto à
 * esquerda, foto à direita — sobre fundo escuro com canto inferior arredondado
 * (28px), H1 com no máximo 44px (menor que o "pauta." de 64px) e, na base,
 * "Comece por aqui" com os cartões de entrada.
 *
 * Imagem: a ilustração do hero da home do MVP — um casal em casa, à noite,
 * organizando as contas à mesa (public/hero-home.webp, "Capa: ilustração
 * editorial do Pauta"). Enquanto o arquivo ainda não estiver no repositório
 * remoto (o push pelo conector só aceita texto — ver o commit), o <img> cai
 * para a foto anterior do Pexels (Askar Abayev, mesa posta ao anoitecer)
 * em vez de mostrar imagem quebrada; com o arquivo no ar, a ilustração
 * aparece e o fallback nunca dispara.
 */
const HERO_HOME = withBase("hero-home.webp");
const PEXELS_FALLBACK = "https://images.pexels.com/photos/5638815/pexels-photo-5638815.jpeg?auto=compress&cs=tinysrgb&w=1600";

export function HomeHero({
  pitch,
  grupos,
  entradas,
}: {
  /** H1 da home (config). */
  pitch: string;
  /** Nomes dos grupos, do arquivo de dados (ex.: ["Casa", "Mente", "Bolso"]). */
  grupos: string[];
  /** Portas de entrada para os assuntos (até três). */
  entradas: EntradaHero[];
}) {
  // Com três assuntos o cartão "Todos os assuntos" não entra (o link acima já leva lá).
  const comTodos = entradas.length < 3;
  const colunas = Math.min(3, entradas.length + (comTodos ? 1 : 0));
  const [antes, depois] = pitch.includes("cada assunto")
    ? pitch.split("cada assunto")
    : [pitch, ""];
  // Ilustração do MVP; se o arquivo ainda não estiver no repositório remoto,
  // cai para a foto anterior do Pexels em vez de mostrar imagem quebrada.
  const [fotoSrc, setFotoSrc] = useState(HERO_HOME);
  const fotoAlt =
    fotoSrc === HERO_HOME
      ? "Ilustração de um casal em casa, à noite, organizando as contas à mesa"
      : "Mesa posta em casa ao anoitecer — foto de Askar Abayev no Pexels";

  return (
    <section
      aria-labelledby="home-hero"
      className="w-full overflow-hidden rounded-b-[28px] bg-ink text-ink-foreground"
    >
      <div className="site-gutter mx-auto max-w-6xl pb-10 pt-12 md:pt-14">
        <div className="grid items-center gap-10 md:min-h-[480px] md:grid-cols-[1.05fr_0.95fr]">
          <div>
            {grupos.length > 0 && (
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-primary-bright">
                {grupos.join(" · ")}
              </p>
            )}
            <h1
              id="home-hero"
              className="mt-3 text-[clamp(1.9rem,3.8vw,2.75rem)] font-black leading-[1.05] tracking-tight"
            >
              {antes}
              {depois !== "" && (
                <>
                  <span className="text-primary-bright">cada assunto</span>
                  {depois}
                </>
              )}
            </h1>
            <p className="mt-4 max-w-[34rem] font-serif text-[clamp(1.05rem,1.6vw,1.25rem)] leading-[1.55] text-ink-foreground/85">
              {blogConfig.pitchLongo}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/assuntos"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Ver os assuntos
              </Link>
              <Link
                to="/arquivo"
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-ink-foreground/40 px-5 text-sm font-bold text-ink-foreground transition hover:border-primary hover:text-primary-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Últimos artigos
              </Link>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[18px]">
            <img
              src={fotoSrc}
              onError={() => {
                if (fotoSrc !== PEXELS_FALLBACK) setFotoSrc(PEXELS_FALLBACK);
              }}
              alt={fotoAlt}
              width={1920}
              height={1280}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-ink/40 via-transparent to-transparent" />
            <p className="absolute bottom-3 left-4 text-[11px] text-ink-foreground/80">
              {fotoSrc === HERO_HOME ? "Capa: ilustração editorial do Pauta" : "Foto: Askar Abayev / Pexels"}
            </p>
          </div>
        </div>

        {entradas.length > 0 && (
          <div className="mt-10 border-t border-ink-foreground/30 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-[11.5px] font-extrabold uppercase tracking-[0.2em] text-ink-muted">
                Comece por aqui
              </h2>
              {!comTodos && (
                <Link
                  to="/assuntos"
                  className="text-xs font-bold text-primary-bright underline decoration-2 underline-offset-4 hover:text-ink-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Todos os assuntos →
                </Link>
              )}
            </div>

            <ul
              className={`mt-3 grid gap-3 ${
                colunas === 3 ? "sm:grid-cols-3" : colunas === 2 ? "sm:grid-cols-2" : ""
              }`}
            >
              {entradas.map((e) => (
                <li key={e.slug}>
                  <Link
                    to="/nicho/$slug"
                    params={{ slug: e.slug }}
                    className="group flex h-full flex-col rounded-[18px] border border-ink-foreground/10 bg-ink-foreground/5 p-[18px] transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="flex flex-wrap items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-primary-bright">
                      {e.grupo}
                      {e.emBreve && (
                        <span className="border border-ink-foreground/50 px-1 py-0.5 text-[9px] tracking-[0.14em] text-ink-foreground/85">
                          em breve
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 font-serif text-[19px] font-semibold leading-snug group-hover:text-primary-bright">
                      {e.titulo}
                    </span>
                    <span className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-ink-muted">
                      {e.texto}
                    </span>
                    <span className="mt-3 text-xs font-bold text-primary-bright">
                      {chamadaEntrada(e)} →
                    </span>
                  </Link>
                </li>
              ))}

              {comTodos && (
                <li>
                  <Link
                    to="/assuntos"
                    className="group flex h-full flex-col justify-between rounded-[18px] border border-dashed border-ink-foreground/50 bg-ink-foreground/5 p-[18px] transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-ink-muted">
                      O blog inteiro
                    </span>
                    <span className="mt-1.5 font-serif text-[19px] font-semibold leading-snug group-hover:text-primary-bright">
                      Todos os assuntos
                    </span>
                    <span className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-ink-muted">
                      Do aluguel à saída das dívidas: veja tudo o que já está no ar e o que vem por
                      aí.
                    </span>
                    <span className="mt-3 text-xs font-bold text-primary-bright">Explorar →</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

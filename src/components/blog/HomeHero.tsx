import { Link } from "@tanstack/react-router";
import { chamadaEntrada, type EntradaHero } from "@/lib/hero-entradas";

/**
 * Head da home no formato editorial: ocupa a largura toda, H1 curto, uma frase de
 * posicionamento e, na base, portas de entrada para os assuntos do blog.
 *
 * O que aparece aqui vem de `src/data/blog.config.ts` (pitch) e do banco (nomes dos
 * grupos, assuntos e contagem de artigos): nada de "finanças" ou "Casa · Cabeça ·
 * Renda" fixo.
 *
 * Foto de fundo (Pexels, licença livre): jantar em casa ao anoitecer, de Askar Abayev
 * (https://www.pexels.com/photo/5638815/). Sem texto legível na imagem.
 */
const FOTO = {
  id: 5638815,
  autor: "Askar Abayev",
};

const fundo = (w: number) =>
  `https://images.pexels.com/photos/${FOTO.id}/pexels-photo-${FOTO.id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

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

  return (
    <section
      aria-labelledby="home-hero"
      className="relative isolate w-full overflow-hidden bg-ink text-ink-foreground"
    >
      <img
        src={fundo(2000)}
        srcSet={`${fundo(1200)} 1200w, ${fundo(1600)} 1600w, ${fundo(2000)} 2000w, ${fundo(2400)} 2400w`}
        sizes="100vw"
        alt={`Mesa posta em casa ao anoitecer — foto de ${FOTO.autor} no Pexels`}
        width={2000}
        height={1333}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 -z-10 h-full w-full object-cover"
      />
      {/* Escurece a esquerda (onde fica o texto) e a base (onde ficam os assuntos), sem apagar a cena. */}
      <div className="absolute inset-0 -z-10 bg-ink/35" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/60 to-ink/10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />

      <div className="mx-auto flex min-h-[440px] max-w-6xl flex-col justify-between px-4 pb-8 pt-10 md:min-h-[62vh] md:pb-10 md:pt-14">
        <div className="max-w-3xl">
          {grupos.length > 0 && (
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary-bright">
              {grupos.join(" · ")}
            </p>
          )}
          <h1
            id="home-hero"
            className="mt-3 text-4xl font-black leading-[1.03] tracking-tight sm:text-5xl md:text-[3.1rem]"
          >
            {pitch}
          </h1>
          <Link
            to="/assuntos"
            className="mt-5 inline-block text-sm font-bold text-ink-foreground underline decoration-primary decoration-2 underline-offset-4 hover:text-primary-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            Ver os assuntos →
          </Link>
        </div>

        {entradas.length > 0 && (
          <div className="mt-10 border-t border-ink-foreground/30 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.22em] text-ink-foreground/80">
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
              className={`mt-3 grid gap-2 ${
                colunas === 3 ? "sm:grid-cols-3" : colunas === 2 ? "sm:grid-cols-2" : ""
              }`}
            >
              {entradas.map((e) => (
                <li key={e.slug}>
                  <Link
                    to="/nicho/$slug"
                    params={{ slug: e.slug }}
                    className="group flex h-full flex-col border border-ink-foreground/35 bg-ink/85 p-4 transition-colors hover:border-primary hover:bg-ink/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-foreground/75">
                      {e.grupo}
                      {e.emBreve && (
                        <span className="border border-ink-foreground/50 px-1 py-0.5 text-[9px] tracking-[0.14em] text-ink-foreground/85">
                          em breve
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 font-serif text-lg font-semibold leading-snug group-hover:text-primary-bright">
                      {e.titulo}
                    </span>
                    <span className="mt-1 line-clamp-2 text-sm leading-snug text-ink-foreground/85">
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
                    className="group flex h-full flex-col justify-between border border-dashed border-ink-foreground/50 bg-ink/85 p-4 transition-colors hover:border-primary hover:bg-ink/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-foreground/75">
                      O blog inteiro
                    </span>
                    <span className="mt-1.5 font-serif text-lg font-semibold leading-snug group-hover:text-primary-bright">
                      Todos os assuntos
                    </span>
                    <span className="mt-1 line-clamp-2 text-sm leading-snug text-ink-foreground/85">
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

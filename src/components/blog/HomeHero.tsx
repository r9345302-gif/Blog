import { Link } from "@tanstack/react-router";

/**
 * Head da home no formato editorial: ocupa a largura toda, H1 curto, uma frase de
 * posicionamento e três números na base.
 *
 * O que aparece aqui vem de `src/data/blog.config.ts` (pitch) e do banco (nomes dos
 * grupos, contagem de assuntos): nada de "finanças" ou "Casa · Cabeça · Renda" fixo.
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
  numeros,
}: {
  /** H1 da home (config). */
  pitch: string;
  /** Nomes dos grupos, do arquivo de dados (ex.: ["Casa", "Mente", "Bolso"]). */
  grupos: string[];
  /** Números do topo: valor + explicação. */
  numeros: { valor: string; texto: string }[];
}) {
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
      {/* Escurece a esquerda (onde fica o texto) e a base (onde ficam os números), sem apagar a cena. */}
      <div className="absolute inset-0 -z-10 bg-ink/35" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/60 to-ink/10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />

      <div className="mx-auto flex min-h-[440px] max-w-6xl flex-col justify-between px-4 pb-8 pt-10 md:min-h-[62vh] md:pb-10 md:pt-14">
        <div className="max-w-3xl">
          {grupos.length > 0 && (
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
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
            className="mt-5 inline-block text-sm font-bold text-ink-foreground underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
          >
            Ver os assuntos →
          </Link>
        </div>

        <dl className="mt-10 grid gap-5 border-t border-ink-foreground/30 pt-5 sm:grid-cols-3 sm:gap-8">
          {numeros.map((n) => (
            <div key={n.valor}>
              <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{n.valor}</dt>
              <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/80">
                {n.texto}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

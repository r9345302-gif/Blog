import { Link } from "@tanstack/react-router";

/**
 * Head da home no formato editorial: ocupa a largura toda, olho curto, manchete grande
 * e três números com legenda na base.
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

/** Números do próprio projeto: todos conferem com o que o site entrega hoje. */
const NUMEROS = [
  { valor: "8 assuntos", texto: "de quem mora sozinho a quem está saindo das dívidas — cada conversa no seu lugar." },
  { valor: "1.500+ palavras", texto: "mínimo por artigo, com tabela, links e fontes. Nada de texto raso para preencher espaço." },
  { valor: "0 cadastro", texto: "leitura livre: sem login, sem paywall e sem empurrar produto no meio do texto." },
];

export function HomeHero({ tagline }: { tagline?: string }) {
  return (
    <section aria-labelledby="home-hero" className="relative isolate w-full overflow-hidden bg-ink text-ink-foreground">
      <img
        src={fundo(2000)}
        srcSet={`${fundo(1200)} 1200w, ${fundo(1600)} 1600w, ${fundo(2000)} 2000w, ${fundo(2400)} 2400w`}
        sizes="100vw"
        alt=""
        width={2000}
        height={1333}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 -z-10 h-full w-full object-cover"
      />
      {/* Escurece a esquerda (onde fica o texto) e a base (onde ficam os números), sem apagar a cena. */}
      <div className="absolute inset-0 -z-10 bg-ink/55" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/75 to-transparent" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/90 via-transparent to-transparent" />

      <div className="mx-auto flex min-h-[560px] max-w-6xl flex-col justify-between px-4 pb-9 pt-14 md:min-h-[68vh] md:pb-11 md:pt-20">
        <div className="max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary">Casa · Cabeça · Renda</p>
          <h1
            id="home-hero"
            className="mt-4 max-w-3xl text-4xl font-black leading-[1.02] tracking-tight sm:text-5xl md:text-[3.75rem]"
          >
            {tagline || "Dinheiro, casa e cabeça: cada assunto no seu lugar"}
          </h1>
          <p className="mt-5 max-w-xl font-serif text-lg leading-snug text-ink-foreground/85 md:text-xl">
            Finanças pessoais sem jargão: aluguel, dívida, família e cabeça tratados como partes do mesmo problema — o seu.
          </p>
          <Link
            to="/arquivo"
            className="mt-6 inline-block text-sm font-bold text-ink-foreground underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
          >
            Ver todos os artigos →
          </Link>
        </div>

        <dl className="mt-12 grid gap-6 border-t border-ink-foreground/25 pt-6 sm:grid-cols-3 sm:gap-8 md:mt-16">
          {NUMEROS.map((n) => (
            <div key={n.valor}>
              <dt className="text-2xl font-black tracking-tight md:text-3xl">{n.valor}</dt>
              <dd className="mt-1.5 max-w-xs text-sm leading-snug text-ink-foreground/75">{n.texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

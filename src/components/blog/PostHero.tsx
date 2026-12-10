import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";

/**
 * Head interna do artigo: capa como fundo, chip do assunto, manchete e resumo.
 *
 * Altura contida (no máximo ~60vh no desktop e ~45vh no celular) para o primeiro
 * parágrafo aparecer sem rolar. Os números do tema saem da imagem e viram uma faixa
 * abaixo da linha de autoria — texto sobre foto clara é o que mais derrubava contraste.
 *
 * O crédito da foto fica numa linha discreta logo abaixo da faixa (não sobre a imagem).
 */
export function PostHero({ post }: { post: Post }) {
  return (
    <section
      aria-labelledby="post-hero"
      className="relative isolate w-full overflow-hidden bg-ink text-ink-foreground"
    >
      {post.cover_url && (
        <img
          src={post.cover_url}
          srcSet={
            post.cover_thumb_url
              ? `${post.cover_thumb_url} 960w, ${post.cover_url} 1600w`
              : undefined
          }
          sizes="100vw"
          alt={post.cover_alt?.trim() || ""}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
      )}
      {/* Overlay reforçado: garante AA do título/resumo mesmo em foto clara (geladeira, parede branca). */}
      <div className="absolute inset-0 -z-10 bg-ink/45" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/80 to-ink/25" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/90 via-ink/25 to-ink/10" />

      <div className="mx-auto flex max-w-6xl flex-col justify-end px-4 pb-7 pt-6 min-h-[45vh] md:min-h-0 md:h-[min(60vh,560px)] md:pb-9 md:pt-8">
        {post.niche && (
          <Link
            to="/nicho/$slug"
            params={{ slug: post.niche.slug }}
            className="w-fit text-[11px] font-bold uppercase tracking-[0.22em] text-primary-bright hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            {post.niche.name}
          </Link>
        )}
        <h1
          id="post-hero"
          className={`${post.niche ? "mt-3" : ""} max-w-4xl text-3xl font-black leading-[1.05] tracking-tight sm:text-4xl md:text-[3rem]`}
        >
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="mt-3 max-w-2xl line-clamp-3 font-serif text-base leading-snug text-ink-foreground/90 md:line-clamp-none md:text-lg">
            {post.excerpt}
          </p>
        )}
      </div>
    </section>
  );
}

/** Crédito/legenda da capa, fora da imagem (contraste previsível). */
export function PostCoverCredit({ children }: { children?: string }) {
  if (!children?.trim()) return null;
  return (
    <p className="mx-auto max-w-6xl px-4 pt-2 text-right text-[11px] leading-snug text-muted-foreground">
      {children}
    </p>
  );
}

/**
 * "O tema em números": faixa compacta fora da imagem, uma linha no desktop.
 * Cada número aponta para a fonte quando ela existe.
 */
export function PostFacts({ facts }: { facts?: Post["hero_facts"] }) {
  const lista = (facts ?? []).filter((f) => f && f.value?.trim() && f.label?.trim()).slice(0, 3);
  if (!lista.length) return null;
  return (
    <section aria-label="O tema em números" className="border-y border-border bg-secondary/40">
      <dl className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-6">
        <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
          O tema
          <br className="hidden sm:block" /> em números
        </div>
        {lista.map((f) => (
          <div
            key={`${f.value}-${f.label}`}
            className="min-w-0 sm:border-l sm:border-border sm:pl-6"
          >
            <dt className="text-xl font-black leading-none tracking-tight text-foreground">
              {f.value}
            </dt>
            <dd className="mt-1 text-xs leading-snug text-muted-foreground">
              {f.label}
              {f.source?.trim() && (
                <>
                  {" "}
                  <span className="whitespace-nowrap text-muted-foreground/80">({f.source})</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

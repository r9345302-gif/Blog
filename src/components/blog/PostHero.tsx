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
    <div className="site-gutter mx-auto max-w-6xl pt-5">
      <nav aria-label="Você está aqui" className="mb-3 text-[13px] text-muted-foreground">
        <Link to="/" className="hover:text-primary">
          Início
        </Link>
        {post.niche && (
          <>
            {" / "}
            <Link
              to="/nicho/$slug"
              params={{ slug: post.niche.slug }}
              className="hover:text-primary"
            >
              {post.niche.name}
            </Link>
          </>
        )}
        {" / "}
        <span aria-current="page" className="inline-block max-w-[40vw] truncate align-bottom">
          {post.title}
        </span>
      </nav>
      <section
        aria-labelledby="post-hero"
        className="relative isolate min-h-[400px] w-full overflow-hidden rounded-[18px] bg-ink text-ink-foreground"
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

      <div className="flex min-h-[400px] max-w-[820px] flex-col justify-end p-[34px]">
        {post.niche && (
          <Link
            to="/nicho/$slug"
            params={{ slug: post.niche.slug }}
            className="w-fit rounded-full bg-primary px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-white hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            {post.niche.name}
          </Link>
        )}
        <h1
          id="post-hero"
          className={`${post.niche ? "mt-3" : ""} max-w-4xl text-[clamp(1.5rem,3vw,2.25rem)] font-black leading-[1.08] tracking-tight`}
        >
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="mt-3 max-w-2xl line-clamp-3 font-serif text-[clamp(1.02rem,1.7vw,1.22rem)] leading-[1.5] text-ink-foreground/90 md:line-clamp-none">
            {post.excerpt}
          </p>
        )}
      </div>
      </section>
    </div>
  );
}

/** Crédito/legenda da capa, fora da imagem (contraste previsível). */
export function PostCoverCredit({ children }: { children?: string }) {
  if (!children?.trim()) return null;
  return (
    <p className="site-gutter mx-auto max-w-6xl pt-2 text-right text-[11px] leading-snug text-muted-foreground">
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
    <section aria-label="O tema em números" className="mx-auto max-w-6xl">
      <div className="site-gutter grid gap-3 py-4 sm:grid-cols-3">
        {lista.map((f) => (
          <div
            key={`${f.value}-${f.label}`}
            className="rounded-[12px] border border-border bg-card p-4 shadow-sm"
          >
            <dt className="text-[27px] font-black leading-none tracking-tight text-primary">
              {f.value}
            </dt>
            <dd className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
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
      </div>
    </section>
  );
}

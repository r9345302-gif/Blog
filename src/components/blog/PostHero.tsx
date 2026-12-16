import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";
import { nomeCurto } from "@/lib/taxonomy";

/**
 * Cabeçalho do artigo no padrão do MVP: coluna centrada de 820px, migalhas
 * sem cortar o título, selo do assunto, manchete de 36px e resumo em
 * Newsreader. A capa vem depois da linha de autoria, em 1020px com cantos
 * de 24px — sem texto sobre a imagem.
 */
export function PostHero({ post }: { post: Post }) {
  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <div className="mx-auto max-w-[820px] pt-11">
        <nav
          aria-label="Migalhas"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-semibold text-muted-foreground"
        >
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center px-1 py-2.5 hover:text-orange-text"
          >
            Início
          </Link>
          {post.niche && (
            <>
              <span aria-hidden className="text-orange-text">
                /
              </span>
              <Link
                to="/nicho/$slug"
                params={{ slug: post.niche.slug }}
                className="inline-flex min-h-[44px] items-center px-1 py-2.5 hover:text-orange-text"
              >
                {nomeCurto(post.niche.slug, post.niche.name)}
              </Link>
            </>
          )}
          <span aria-hidden className="text-orange-text">
            /
          </span>
          <span aria-current="page" className="px-1 py-2.5 text-foreground">
            {post.title}
          </span>
        </nav>

        {post.niche && (
          <Link
            to="/nicho/$slug"
            params={{ slug: post.niche.slug }}
            className="mt-2 inline-flex min-h-[44px] items-center rounded-md bg-primary-btn px-2.5 py-[5px] text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-white hover:bg-primary-btn-hover"
          >
            {nomeCurto(post.niche.slug, post.niche.name)}
          </Link>
        )}
        <h1
          id="post-hero"
          className="m-0 mb-4 mt-3 text-[36px] font-extrabold leading-[1.18] tracking-[-0.015em] [overflow-wrap:anywhere] [text-wrap:balance] max-[760px]:text-[30px]"
        >
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="m-0 font-serif text-[21px] leading-[1.55] text-muted-foreground">
            {post.excerpt}
          </p>
        )}
      </div>
    </div>
  );
}

/** Capa do artigo: 1020px, raio 24px, altura contida e degradê leve na base. */
export function PostCover({ post }: { post: Post }) {
  if (!post.cover_url) return null;
  return (
    <figure className="relative m-0 mx-auto mt-9 max-w-[1020px] overflow-hidden rounded-[24px] border border-border">
      <img
        src={post.cover_url}
        srcSet={
          post.cover_thumb_url ? `${post.cover_thumb_url} 960w, ${post.cover_url} 1600w` : undefined
        }
        sizes="(max-width: 1020px) 100vw, 1020px"
        alt={post.cover_alt?.trim() || post.title}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="h-[clamp(240px,38vw,420px)] w-full object-cover"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[35%] bg-[linear-gradient(to_bottom,rgba(10,6,3,0),rgba(10,6,3,0.35))]"
      />
    </figure>
  );
}

/** Crédito/legenda da capa, fora da imagem (contraste previsível). */
export function PostCoverCredit({ children }: { children?: string }) {
  if (!children?.trim()) return null;
  return (
    <p className="mx-auto max-w-[1020px] pt-2 text-right text-[12px] leading-snug text-muted-foreground">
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
      className="my-8 rounded-[18px] border border-border bg-surface-2 p-[24px_26px]"
    >
      <h2 className="m-0 mb-4 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
        O tema em números
      </h2>
      <dl className="m-0 grid gap-5 sm:grid-cols-3">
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

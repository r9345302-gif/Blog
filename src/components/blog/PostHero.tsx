import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";

/**
 * Head interna do artigo: largura toda, olho (assunto), manchete grande, resumo e
 * três dados do próprio texto na base. Fundo escuro da marca — sem foto — para não
 * repetir a capa que aparece logo abaixo, na moldura clara.
 */
const nf = new Intl.NumberFormat("pt-BR");

export function PostHero({
  post,
  minutes,
  publishedLabel,
}: {
  post: Post;
  minutes: number;
  publishedLabel: string;
}) {
  const words = post.word_count || post.content.split(/\s+/).filter(Boolean).length;
  const published = post.published_at ? new Date(post.published_at) : null;
  const ano = published && !Number.isNaN(published.getTime()) ? String(published.getFullYear()) : "";

  return (
    <section aria-labelledby="post-hero" className="w-full bg-ink text-ink-foreground">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-10 md:pb-10 md:pt-12">
        {post.niche && (
          <Link
            to="/nicho/$slug"
            params={{ slug: post.niche.slug }}
            className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary hover:underline"
          >
            {post.niche.name}
          </Link>
        )}
        <h1
          id="post-hero"
          className={`${post.niche ? "mt-3" : ""} max-w-4xl text-4xl font-black leading-[1.03] tracking-tight sm:text-5xl md:text-[3.25rem]`}
        >
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="mt-4 max-w-2xl font-serif text-lg leading-snug text-ink-foreground/85 md:text-xl">{post.excerpt}</p>
        )}

        <dl className="mt-9 grid gap-5 border-t border-ink-foreground/25 pt-5 sm:grid-cols-3 sm:gap-8 md:mt-11">
          <div>
            <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{nf.format(words)} palavras</dt>
            <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/75">no texto do artigo.</dd>
          </div>
          <div>
            <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{minutes} min</dt>
            <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/75">de leitura em ritmo médio.</dd>
          </div>
          {ano && (
            <div>
              <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{ano}</dt>
              <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/75">
                publicado em {publishedLabel || "—"}.
              </dd>
            </div>
          )}
        </dl>
      </div>
    </section>
  );
}

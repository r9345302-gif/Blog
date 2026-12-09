import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";

/**
 * Head interna do artigo: a capa ocupa a largura toda como fundo, com olho (assunto),
 * manchete grande, resumo e, na base, três dados sobre o tema — números com fonte que
 * puxam a leitura. O crédito da foto fica dentro da faixa, discretamente.
 *
 * Sem dados cadastrados, a base mostra o antigo trio palavras/minutos/ano.
 */
const nf = new Intl.NumberFormat("pt-BR");

export function PostHero({
  post,
  minutes,
  publishedLabel,
  coverCaption,
}: {
  post: Post;
  minutes: number;
  publishedLabel: string;
  /** Legenda + crédito da capa (ex.: "Foto: Fulano / Pexels"). */
  coverCaption?: string;
}) {
  const words = post.word_count || post.content.split(/\s+/).filter(Boolean).length;
  const published = post.published_at ? new Date(post.published_at) : null;
  const ano = published && !Number.isNaN(published.getTime()) ? String(published.getFullYear()) : "";
  const facts = (post.hero_facts ?? [])
    .filter((f) => f && f.value?.trim() && f.label?.trim())
    .slice(0, 3);

  return (
    <section aria-labelledby="post-hero" className="relative isolate w-full overflow-hidden bg-ink text-ink-foreground">
      {post.cover_url && (
        <img
          src={post.cover_url}
          srcSet={post.cover_thumb_url ? `${post.cover_thumb_url} 960w, ${post.cover_url} 1600w` : undefined}
          sizes="100vw"
          alt={post.cover_alt?.trim() || ""}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
      )}
      {/* Escurece o suficiente para o texto branco ler bem, sem apagar a foto. */}
      <div className="absolute inset-0 -z-10 bg-ink/20" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/90 via-ink/50 to-transparent" />
      {/* Base mais escura só onde ficam os números e o crédito. */}
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-ink via-ink/55 to-transparent" />

      <div className="mx-auto flex max-w-6xl flex-col justify-between px-4 pb-5 pt-10 md:min-h-[490px] md:pb-6 md:pt-12">
        <div>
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
        </div>

        <div className="mt-9 md:mt-12">
          {facts.length > 0 && (
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-ink-foreground/55">
              O tema em números
            </p>
          )}
          <dl className="grid gap-5 border-t border-ink-foreground/25 pt-5 sm:grid-cols-3 sm:gap-8">
            {facts.length > 0
              ? facts.map((f) => (
                  <div key={`${f.value}-${f.label}`}>
                    <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{f.value}</dt>
                    <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/80">{f.label}</dd>
                    {f.source?.trim() && (
                      <dd className="mt-1.5 text-[11px] leading-snug tracking-wide text-ink-foreground/55">{f.source}</dd>
                    )}
                  </div>
                ))
              : [
                  <div key="palavras">
                    <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{nf.format(words)} palavras</dt>
                    <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/75">no texto do artigo.</dd>
                  </div>,
                  <div key="minutos">
                    <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{minutes} min</dt>
                    <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/75">de leitura em ritmo médio.</dd>
                  </div>,
                  ano ? (
                    <div key="ano">
                      <dt className="text-2xl font-black tracking-tight md:text-[1.75rem]">{ano}</dt>
                      <dd className="mt-1 max-w-xs text-sm leading-snug text-ink-foreground/75">
                        publicado em {publishedLabel || "—"}.
                      </dd>
                    </div>
                  ) : null,
                ]}
          </dl>
          {coverCaption && (
            <p className="mt-4 text-right text-[11px] leading-snug text-ink-foreground/60">{coverCaption}</p>
          )}
        </div>
      </div>
    </section>
  );
}

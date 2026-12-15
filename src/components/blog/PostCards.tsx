import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";
import { formatDate } from "@/lib/api";
import { Cover, NicheBadge } from "./Cover";

/** Linha de apoio do cartão: tempo de leitura + data (o autor é sempre o mesmo, não informa). */
export function Meta({ post }: { post: Post }) {
  const palavras = post.word_count || post.content?.split(/\s+/).filter(Boolean).length || 0;
  const minutos = Math.max(1, Math.round(palavras / 220));
  return (
    <div className="text-xs text-muted-foreground">
      <span>{minutos} min de leitura</span>
      <span className="mx-1.5" aria-hidden>
        ·
      </span>
      <time dateTime={post.published_at ?? undefined}>{formatDate(post.published_at)}</time>
    </div>
  );
}

export function FeaturedTile({ post, large }: { post: Post; large?: boolean }) {
  return (
    <Link
      to="/post/$slug"
      params={{ slug: post.slug }}
      // No mobile o cartão precisa de altura mínima para a imagem aparecer
      // (todos os filhos são absolutos; sem ele o tile colapsaria a 0).
      // No desktop as linhas da grade também são 280px, então o tile nunca
      // sai da sua célula — sem depender de override por variante.
      className="group relative block h-full min-h-[252px] overflow-hidden rounded-[18px] shadow-sm transition hover:shadow-lg"
    >
      <Cover
        post={post}
        size={large ? "lg" : "md"}
        full={!!large}
        className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6">
        <NicheBadge post={post} />
        <h2
          className={`mt-2 font-black leading-tight text-ink-foreground ${large ? "text-[clamp(1.35rem,2.4vw,1.9rem)]" : "text-lg"}`}
        >
          {post.title}
        </h2>
        <div className="mt-2 text-xs text-ink-foreground/80">
          {Math.max(1, Math.round((post.word_count || 0) / 220))} min de leitura ·{" "}
          {formatDate(post.published_at)}
        </div>
      </div>
    </Link>
  );
}

export function ListCard({
  post,
  box = "(min-width: 640px) 220px, 100vw",
}: {
  post: Post;
  box?: string;
}) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-[18px] border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link
        to="/post/$slug"
        params={{ slug: post.slug }}
        className="block min-h-[200px] sm:min-h-[240px] overflow-hidden"
        aria-label={post.title}
      >
        {/* `box` é o `sizes` da imagem: quem empilha o cartão (ex.: a vitrine por assunto)
            precisa passar a largura real, senão o navegador baixa a miniatura pequena e a estica. */}
        <Cover
          post={post}
          size="sm"
          className="h-full w-full transition-transform duration-500 group-hover:scale-105"
          box={box}
        />
      </Link>
      <div className="flex flex-col p-5 gap-3">
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <NicheBadge post={post} />
        </div>
        <Link to="/post/$slug" params={{ slug: post.slug }}>
          <h3 className="mt-0 text-[17.5px] font-extrabold leading-snug group-hover:text-primary">
            {post.title}
          </h3>
        </Link>
        <div className="mt-0 shrink-0">
          <Meta post={post} />
        </div>
        <p className="mt-auto line-clamp-2 text-sm leading-relaxed text-muted-foreground shrink-0">
          {post.excerpt}
        </p>
      </div>
    </article>
  );
}

/** Linha horizontal das "Últimas publicações" (MVP): thumb 118px à esquerda,
    texto à direita, sem cartão — selo, título 16px e meta 12.5px.
    A linha inteira é um único link, para o artigo ser clicável em qualquer ponto. */
export function RowCard({ post }: { post: Post }) {
  return (
    <Link
      to="/post/$slug"
      params={{ slug: post.slug }}
      className="group grid grid-cols-[minmax(0,1fr)] gap-3 rounded-[12px] p-1 transition hover:bg-card hover:shadow-sm sm:grid-cols-[118px_1fr]"
    >
      <div className="block aspect-[2/1] overflow-hidden rounded-[10px] sm:aspect-[4/3]">
        <Cover
          post={post}
          size="sm"
          className="h-full w-full transition-transform duration-500 group-hover:scale-105"
          box="(min-width: 640px) 118px, 100vw"
        />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <NicheBadge post={post} />
        </div>
        <h3 className="mt-1.5 text-base font-extrabold leading-snug group-hover:text-primary">
          {post.title}
        </h3>
        <div className="mt-1 text-xs text-muted-foreground">
          <Meta post={post} />
        </div>
      </div>
    </Link>
  );
}

export function SideCard({ post }: { post: Post }) {
  return (
    <Link
      to="/post/$slug"
      params={{ slug: post.slug }}
      className="group grid grid-cols-[112px_1fr] gap-3"
    >
      <Cover post={post} size="sm" className="aspect-[4/3] rounded-[10px]" box="112px" />
      <div>
        <p className="text-sm font-semibold leading-snug group-hover:text-primary">{post.title}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(post.published_at)}</p>
      </div>
    </Link>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-5 border-b-2 border-ink">
      <h2 className="inline-block bg-ink px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ink-foreground">
        {children}
      </h2>
    </div>
  );
}

export function PostList({
  posts,
  empty = "Nenhum artigo por aqui ainda.",
}: {
  posts: Post[];
  empty?: string;
}) {
  if (!posts.length) return <p className="py-10 text-muted-foreground">{empty}</p>;
  return (
    <div className="space-y-5">
      {posts.map((p) => (
        <ListCard key={p.id} post={p} />
      ))}
    </div>
  );
}

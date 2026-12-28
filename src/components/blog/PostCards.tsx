import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/types";
import { formatDate } from "@/lib/api";
import { nomeCurto } from "@/lib/taxonomy";
import { Cover } from "./Cover";

/** Tempo de leitura em minutos, como nos cartões do MVP. */
export function minutosDeLeitura(post: { word_count?: number | null; content?: string }): number {
  const palavras = post.word_count || post.content?.split(/\s+/).filter(Boolean).length || 1100;
  return Math.max(1, Math.round(palavras / 220));
}

/** Linha de apoio do cartão: tempo de leitura + data. */
export function Meta({ post, claro }: { post: Post; claro?: boolean }) {
  return (
    <span className={`text-sm font-semibold ${claro ? "text-[#e8dcc9]" : "text-muted-foreground"}`}>
      {minutosDeLeitura(post)} min de leitura
      <span className="mx-1.5" aria-hidden>
        ·
      </span>
      <time dateTime={post.published_at ?? undefined}>{formatDate(post.published_at)}</time>
    </span>
  );
}

/** Selo do assunto do MVP: laranja de botão, texto branco, nome curto. */
export function NicheBadge({ post }: { post: Post }) {
  if (!post.niche) return null;
  return (
    <span className="inline-block self-start rounded-md bg-primary-btn px-2.5 py-[5px] text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-white">
      {nomeCurto(post.niche.slug, post.niche.name)}
    </span>
  );
}

/**
 * Cartão de destaque do MVP: imagem cheia, degradê forte até o topo para o
 * título nunca perder contraste sobre a parte clara da capa, conteúdo embaixo.
 * As linhas da grade têm 280px (o grande ocupa duas + gap = 580px).
 */
export function FeaturedTile({ post, large }: { post: Post; large?: boolean }) {
  return (
    <Link
      to="/post/$slug"
      params={{ slug: post.slug }}
      className="group relative block h-full min-h-[260px] overflow-hidden rounded-[18px] border border-border text-white transition hover:-translate-y-1 hover:border-primary hover:shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
    >
      {/* Sem full/prioridade: "Em destaque" fica abaixo da dobra. Antes o
          cartão grande carregava eager com fetchPriority alto e o navegador
          pré-carregava essa capa em vez da do guia em destaque do hero. */}
      <Cover
        post={post}
        size={large ? "lg" : "md"}
        className="absolute inset-0"
        box={large ? "(max-width: 900px) 100vw, 760px" : "(max-width: 900px) 100vw, 480px"}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,7,3,0.95)_0%,rgba(12,7,3,0.84)_48%,rgba(12,7,3,0.38)_84%,rgba(12,7,3,0.14)_100%)]"
      />
      <div className="absolute inset-x-0 bottom-0 z-[2] p-[26px_28px] [text-shadow:0_1px_14px_rgba(0,0,0,0.5)]">
        <NicheBadge post={post} />
        <h3
          className={`mb-2 mt-3 font-extrabold leading-[1.22] tracking-[-0.01em] [overflow-wrap:anywhere] group-hover:text-orange-text ${
            large ? "max-w-[560px] text-[32px] max-md:text-[26px]" : "text-[22px]"
          }`}
        >
          {post.title}
        </h3>
        {large && post.excerpt && (
          <p className="mb-2.5 max-w-[520px] text-[15.5px] leading-normal text-[#f0e4d4]">
            {post.excerpt}
          </p>
        )}
        <Meta post={post} claro />
      </div>
    </Link>
  );
}

/**
 * Cartão padrão do MVP: capa 16/10, selo, título 21px, resumo, meta e
 * "Ler →" no rodapé. O cartão inteiro é um único link.
 */
export function ListCard({
  post,
  box = "(max-width: 760px) calc(100vw - 56px), (max-width: 1020px) 50vw, 400px",
  passo,
}: {
  post: Post;
  box?: string | undefined;
  /** "Passo N da trilha", na tela do assunto. */
  passo?: number | undefined;
}) {
  return (
    <Link
      to="/post/$slug"
      params={{ slug: post.slug }}
      className="group flex h-full w-full flex-col overflow-hidden rounded-[18px] border border-border bg-card text-left text-foreground transition hover:-translate-y-1 hover:border-primary hover:shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
    >
      <span className="block aspect-[16/10] shrink-0 overflow-hidden">
        <Cover post={post} size="sm" className="h-full w-full" box={box} />
      </span>
      <span className="flex flex-1 flex-col gap-2.5 p-[20px_22px_22px]">
        <NicheBadge post={post} />
        {passo ? (
          <span className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-orange-text">
            Passo {passo} da trilha
          </span>
        ) : null}
        <h3 className="m-0 text-[21px] font-extrabold leading-[1.28] tracking-[-0.01em] [overflow-wrap:anywhere] group-hover:text-orange-text">
          {post.title}
        </h3>
        {post.excerpt && (
          <span className="m-0 line-clamp-3 text-[15.5px] leading-[1.55] text-muted-foreground">
            {post.excerpt}
          </span>
        )}
        <span className="mt-auto flex items-center justify-between gap-3 pt-1.5">
          <Meta post={post} />
          <span className="whitespace-nowrap font-extrabold text-orange-text">Ler →</span>
        </span>
      </span>
    </Link>
  );
}

/** Linha horizontal compacta (usada onde o MVP pede lista, não grade). */
export function RowCard({ post }: { post: Post }) {
  return (
    <Link
      to="/post/$slug"
      params={{ slug: post.slug }}
      className="group grid grid-cols-[minmax(0,1fr)] gap-3 rounded-[12px] p-1 transition hover:bg-card hover:shadow-sm sm:grid-cols-[118px_1fr]"
    >
      <span className="block aspect-[2/1] overflow-hidden rounded-[10px] sm:aspect-[4/3]">
        <Cover
          post={post}
          size="sm"
          className="h-full w-full"
          box="(min-width: 640px) 118px, 100vw"
        />
      </span>
      <span className="min-w-0">
        <NicheBadge post={post} />
        <h3 className="mt-1.5 text-base font-extrabold leading-snug group-hover:text-orange-text">
          {post.title}
        </h3>
        <span className="mt-1 block">
          <Meta post={post} />
        </span>
      </span>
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
      <span>
        <span className="block text-sm font-semibold leading-snug group-hover:text-orange-text">
          {post.title}
        </span>
        <span className="mt-1 block text-[11px] text-muted-foreground">
          {formatDate(post.published_at)}
        </span>
      </span>
    </Link>
  );
}

/** Título de seção do MVP: 34px, filete forte embaixo, nota/link à direita. */
export function SectionTitle({
  children,
  nota,
  link,
}: {
  children: React.ReactNode;
  nota?: string;
  link?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-2 border-b-2 border-foreground pb-3.5">
      <h2 className="m-0 min-w-0 text-[34px] font-extrabold leading-[1.15] tracking-[-0.02em] max-md:text-[27px]">
        {children}
      </h2>
      {link ??
        (nota ? (
          <span className="whitespace-nowrap text-[15px] font-semibold text-muted-foreground max-md:hidden">
            {nota}
          </span>
        ) : null)}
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
    <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => (
        <ListCard key={p.id} post={p} />
      ))}
    </div>
  );
}

import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Capa do artigo: a imagem gerada por IA, quando existir (miniatura leve nas listas; `full` usa a imagem grande),
 * ou, sem imagem, um campo com a cor do assunto, uma inicial grande e listras.
 */
/**
 * Versão do arquivo de capa no Storage. Precisa ser a mesma de `COVER_TAG` em
 * `scripts/source-covers.ts`: a miniatura pequena só existe para as capas geradas com esta versão.
 * Mudar aqui (e lá) muda o endereço e derruba o cache de 1 ano do navegador.
 */
const COVER_TAG = "hd2";
/** Versão extra no endereço, para forçar o download quando só o arquivo mudou de conteúdo. */
const THUMB_VERSION = "2";
const versioned = (url: string) => `${url}${url.includes("?") ? "&" : "?"}v=${THUMB_VERSION}`;

/**
 * Endereços da miniatura grande (960 px) e da pequena (240 px), já com a versão no fim.
 * A pequena só é usada quando a capa é da versão atual — capas antigas não têm esse arquivo e
 * quebrariam no cartão.
 */
export function coverSources(post: Post): { thumb: string; mini: string } {
  const atual =
    post.cover_thumb_url && post.cover_thumb_url.includes(`-${COVER_TAG}-thumb`)
      ? post.cover_thumb_url
      : "";
  if (!atual) return { thumb: post.cover_thumb_url ?? "", mini: "" };
  return { thumb: versioned(atual), mini: versioned(atual.replace(/-thumb\.webp$/, "-mini.webp")) };
}

export function Cover({
  post,
  className,
  size = "md",
  full,
  box,
}: {
  post: Post;
  className?: string;
  size?: "sm" | "md" | "lg";
  full?: boolean;
  /** Largura real do cartão na tela: sem isso o navegador baixa 960 px para um quadrado de 80 px. */
  box?: string;
}) {
  const { thumb, mini } = coverSources(post);
  const src = full ? post.cover_url : thumb || post.cover_url;
  if (src) {
    // Três tamanhos: no cartão pequeno o navegador pega a de 240 px (nítida em tela retina e leve),
    // no cartão grande a de 960 px e no topo do artigo o arquivo grande. Antes todos recebiam a
    // mesma imagem, e a pequena saía borrada por ser reduzida na hora de pintar.
    const srcSet = [
      mini && `${mini} 240w`,
      thumb && `${thumb} 960w`,
      post.cover_url && `${post.cover_url} 2048w`,
    ]
      .filter(Boolean)
      .join(", ");
    const sizes =
      box ?? (full ? "100vw" : "(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw");
    return (
      <div className={cn("relative overflow-hidden bg-ink", className)}>
        <img
          src={src}
          srcSet={srcSet || undefined}
          sizes={srcSet ? sizes : undefined}
          alt={post.cover_alt?.trim() || post.title}
          width={full ? 2048 : 960}
          height={full ? 878 : 540}
          loading={full ? "eager" : "lazy"}
          fetchPriority={full ? "high" : "auto"}
          decoding={full ? "sync" : "async"}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    );
  }
  // Sem imagem, o campo usa a cor do assunto. A cor vai para a variável
  // --cover-color por JavaScript (CSSOM, que a CSP permite) e o gradiente
  // vive na classe .cover-color-field (src/styles/article.css) — nunca por
  // atributo style. Só vale cor hexadecimal; qualquer outro valor vindo do
  // banco cai no laranja padrão.
  const rawColor = post.niche?.color ?? "#d9480f";
  const color = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawColor) ? rawColor : "#d9480f";
  const initial = post.title
    .replace(/[^\p{L}\p{N}]/gu, "")
    .charAt(0)
    .toUpperCase();
  return (
    <div
      ref={(el) => {
        if (el) el.style.setProperty("--cover-color", color);
      }}
      className={cn("cover-color-field relative overflow-hidden bg-ink", className)}
      aria-hidden
    >
      <span
        className={cn(
          "absolute -bottom-[0.18em] right-[0.06em] font-black leading-none text-ink-foreground/25 select-none",
          size === "sm" && "text-6xl",
          size === "md" && "text-[8rem]",
          size === "lg" && "text-[14rem]",
        )}
      >
        {initial}
      </span>
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_23px,oklch(1_0_0/0.05)_24px)]" />
    </div>
  );
}

export function NicheBadge({ post }: { post: Post }) {
  if (!post.niche) return null;
  return (
    <span className="inline-block bg-ink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-foreground">
      {post.niche.name}
    </span>
  );
}

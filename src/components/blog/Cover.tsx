import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DefaultCover } from "./DefaultCover";
import { nomeCurto } from "@/lib/taxonomy";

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
  priority,
}: {
  post: Post;
  className?: string;
  size?: "sm" | "md" | "lg";
  full?: boolean;
  /** Imagem acima da dobra (guia em destaque da home): carrega já, com prioridade. */
  priority?: boolean;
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
          loading={full || priority ? "eager" : "lazy"}
          fetchPriority={full || priority ? "high" : "auto"}
          decoding={full || priority ? "sync" : "async"}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    );
  }
  // Sem imagem de capa real, usa ilustração vetorial padrão (desenho, não
  // foto): mesmo estilo para todos os cards, com ícone por nicho e inicial
  // grande. Mantém o fundo off-white/laranja e não quebra o layout.
  return <DefaultCover post={post} className={className} size={size} />;
}

export function NicheBadge({ post }: { post: Post }) {
  if (!post.niche) return null;
  return (
    <span className="inline-block self-start rounded-md bg-primary-btn px-2.5 py-[5px] text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-white">
      {nomeCurto(post.niche.slug, post.niche.name)}
    </span>
  );
}

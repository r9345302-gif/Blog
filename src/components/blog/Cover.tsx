import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Capa do artigo: a imagem gerada por IA, quando existir (miniatura leve nas listas; `full` usa a imagem grande),
 * ou, sem imagem, um campo com a cor do assunto, uma inicial grande e listras.
 */
/**
 * Versão da miniatura. O Storage guarda cada arquivo por 1 ano e o navegador obedece: quem já tinha
 * visitado o site continuava vendo a miniatura antiga (419 px) esticada no cartão, borrada. Trocar a
 * versão muda o endereço e força o download da versão atual (960 px).
 */
const THUMB_VERSION = "2";
const versioned = (url: string) => `${url}${url.includes("?") ? "&" : "?"}v=${THUMB_VERSION}`;

export function Cover({ post, className, size = "md", full }: { post: Post; className?: string; size?: "sm" | "md" | "lg"; full?: boolean }) {
  const thumb = post.cover_thumb_url ? versioned(post.cover_thumb_url) : "";
  const src = full ? post.cover_url : thumb || post.cover_url;
  if (src) {
    // O robô guarda duas versões: o arquivo grande (até 2048 px) e a miniatura WebP de 960 px.
    // Com srcSet o cartão baixa só a miniatura e a tela retina do artigo pega o arquivo grande;
    // antes o navegador recebia sempre a mesma imagem e o topo do artigo saía borrado.
    const srcSet = thumb && post.cover_url ? `${thumb} 960w, ${post.cover_url} 2048w` : undefined;
    const sizes = full ? "100vw" : "(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw";
    return (
      <div className={cn("relative overflow-hidden bg-ink", className)}>
        <img
          src={src}
          srcSet={srcSet}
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
  const color = post.niche?.color ?? "#d9480f";
  const initial = post.title.replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase();
  return (
    <div
      className={cn("relative overflow-hidden bg-ink", className)}
      style={{ backgroundImage: `radial-gradient(circle at 80% 20%, ${color} 0%, transparent 60%), linear-gradient(135deg, ${color}cc, ${color}33)` }}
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

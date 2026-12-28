import { Link } from "@tanstack/react-router";
import { Cover } from "./Cover";
import type { Post } from "@/lib/types";

/**
 * Bloco de imagens no meio do artigo. A capa abre o texto e as fotos da fonte entram entre as
 * seções; este bloco acrescenta mais duas imagens (as capas dos artigos irmãos) sem depender de
 * novas imagens no Storage, e serve de ponte para o leitor continuar no site.
 */
export function InlineRelated({ posts, titulo = "Continue lendo" }: { posts: Post[]; titulo?: string }) {
  const lista = posts.slice(0, 2);
  if (!lista.length) return null;
  return (
    <aside aria-label={titulo} className="my-10 border-y py-6">
      <p className="mb-4 font-sans text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">{titulo}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        {lista.map((p) => (
          <Link key={p.id} to="/post/$slug" params={{ slug: p.slug }} className="group grid min-h-[44px] grid-cols-[88px_1fr] items-center gap-3 no-underline">
            <Cover post={p} size="sm" className="aspect-square" box="88px" />
            <span className="font-sans text-sm font-bold leading-snug group-hover:text-primary">{p.title}</span>
          </Link>
        ))}
      </div>
    </aside>
  );
}

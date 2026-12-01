import { Link } from "@tanstack/react-router";
import type { Author, Post } from "@/lib/types";

export function PostByline({ post }: { post: Post }) {
  if (!post.author_id || !post.author) return <span className="font-semibold text-foreground">{post.author_name}</span>;
  return <>
    <Link to="/autor/$slug" params={{ slug: post.author.slug }} className="font-semibold text-foreground hover:text-primary">{post.author.name}</Link>
    {post.author.role_label && <span>{post.author.role_label}</span>}
  </>;
}

export function AboutAuthor({ author }: { author: Author }) {
  return <section className="mt-8 border-y border-border py-6">
    <h2 className="text-lg font-bold">Sobre o autor</h2>
    <Link to="/autor/$slug" params={{ slug: author.slug }} className="mt-2 inline-block font-semibold hover:text-primary">{author.name}</Link>
    <p className="text-sm text-muted-foreground">{author.kind === "pessoa" ? "Pessoa" : author.kind === "assistente_ia" ? "Assistente de IA" : "Equipe editorial"}{author.role_label ? ` · ${author.role_label}` : ""}</p>
    {author.bio && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{author.bio}</p>}
    {author.disclosure && <p className="mt-3 whitespace-pre-line border-l-4 border-border pl-4 text-sm text-muted-foreground">{author.disclosure}</p>}
  </section>;
}
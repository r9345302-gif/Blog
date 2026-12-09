import { Link } from "@tanstack/react-router";
import type { Author, Post } from "@/lib/types";
import { authorSubtitle, extraRole } from "@/lib/author-label";

export function PostByline({ post }: { post: Post }) {
  if (!post.author_id || !post.author) return <span className="font-semibold text-foreground">{post.author_name}</span>;
  return <>
    <Link to="/autor/$slug" params={{ slug: post.author.slug }} className="font-semibold text-foreground hover:text-primary">{post.author.name}</Link>
    {extraRole(post.author) && <span>{extraRole(post.author)}</span>}
  </>;
}

export function AboutAuthor({ author }: { author: Author }) {
  return <section className="mt-8 border-y border-border py-6">
    <h2 className="text-lg font-bold">Sobre o autor</h2>
    <Link to="/autor/$slug" params={{ slug: author.slug }} className="mt-2 inline-block font-semibold hover:text-primary">{author.name}</Link>
    <p className="text-sm text-muted-foreground">{authorSubtitle(author)}</p>
    {author.bio && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{author.bio}</p>}
    {author.disclosure && <p className="mt-3 whitespace-pre-line border-l-4 border-border pl-4 text-sm text-muted-foreground">{author.disclosure}</p>}
  </section>;
}
import { Link } from "@tanstack/react-router";
import type { Author, Post } from "@/lib/types";
import { authorSubtitle, extraRole } from "@/lib/author-label";

export function PostByline({ post }: { post: Post }) {
  if (!post.author_id || !post.author)
    return <span className="font-semibold text-foreground">{post.author_name}</span>;
  return (
    <>
      <Link
        to="/autor/$slug"
        params={{ slug: post.author.slug }}
        className="font-semibold text-foreground hover:text-primary"
      >
        {post.author.name}
      </Link>
      {extraRole(post.author) && <span>{extraRole(post.author)}</span>}
    </>
  );
}

export function AboutAuthor({ author }: { author: Author }) {
  const inicial = (author.name.trim().charAt(0) || "P").toUpperCase();
  return (
    <section
      aria-label="Sobre o autor"
      className="mt-7 flex gap-4 rounded-[18px] border border-border bg-card p-[22px] shadow-sm"
    >
      {author.avatar_url ? (
        <img
          src={author.avatar_url}
          alt=""
          className="h-14 w-14 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-[19px] font-black text-primary-foreground"
        >
          {inicial}
        </span>
      )}
      <div className="min-w-0">
        <h2 className="text-[16.5px] font-extrabold">
          <Link to="/autor/$slug" params={{ slug: author.slug }} className="hover:text-primary">
            {author.name}
          </Link>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{authorSubtitle(author)}</p>
        {author.bio && (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{author.bio}</p>
        )}
        {author.disclosure && (
          <p className="mt-3 whitespace-pre-line border-l-4 border-border pl-4 text-sm text-muted-foreground">
            {author.disclosure}
          </p>
        )}
      </div>
    </section>
  );
}

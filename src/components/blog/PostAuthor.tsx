import { Link } from "@tanstack/react-router";
import type { Author, Post } from "@/lib/types";
import { authorSubtitle, extraRole } from "@/lib/author-label";

export function PostByline({ post, sobreCapa = false }: { post: Post; sobreCapa?: boolean }) {
  if (!post.author_id || !post.author)
    return (
      <span className={`font-semibold ${sobreCapa ? "text-white" : "text-foreground"}`}>
        {post.author_name}
      </span>
    );
  return (
    <>
      <Link
        to="/autor/$slug"
        params={{ slug: post.author.slug }}
        className={`font-bold ${
          sobreCapa ? "text-white hover:underline" : "text-foreground hover:text-orange-text"
        }`}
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
      className="mt-10 flex gap-5 rounded-[18px] border border-border bg-card p-[26px] shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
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
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-btn text-[22px] font-black text-white"
        >
          {inicial}
        </span>
      )}
      <div className="min-w-0">
        <h2 className="m-0 text-[19px] font-extrabold">
          <Link to="/autor/$slug" params={{ slug: author.slug }} className="hover:text-orange-text">
            {author.name}
          </Link>
        </h2>
        <p className="m-0 mt-1 text-[14.5px] text-muted-foreground">{authorSubtitle(author)}</p>
        {author.bio && (
          <p className="m-0 mt-2 whitespace-pre-line leading-[1.65] text-muted-foreground">
            {author.bio}
          </p>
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

/** Sem perfil de autor acessível: cartão padrão "Equipe Pauta" do MVP. */
export function AboutAuthorPadrao() {
  return (
    <section
      aria-label="Sobre o autor"
      className="mt-10 flex gap-[18px] rounded-[18px] border border-border bg-card p-[26px] shadow-[0_18px_40px_rgba(60,35,10,0.14)] max-[760px]:flex-col"
    >
      <span
        aria-hidden
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-btn text-[24px] font-black text-white"
      >
        p.
      </span>
      <div className="min-w-0">
        <h2 className="m-0 mb-1.5 mt-0.5 text-[19px] font-extrabold">Equipe Pauta</h2>
        <p className="m-0 text-[15px] leading-[1.6] text-muted-foreground">
          Escrevemos guias práticos de finanças pessoais para a vida real brasileira: casa, mente e
          bolso, um assunto de cada vez. Conteúdo produzido com apoio de inteligência artificial e
          revisão editorial, conferido antes de publicar.
        </p>
      </div>
    </section>
  );
}

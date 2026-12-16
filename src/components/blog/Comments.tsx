import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { commentsQuery, formatDate, sessionId } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import type { Comment } from "@/lib/types";

type Aviso = { tipo: "erro" | "ok" | "info"; texto: string } | null;

function Form({
  postId,
  parentId,
  onDone,
}: {
  postId: string;
  parentId?: string;
  onDone?: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [trap, setTrap] = useState(""); // isca anti-robô: pessoas não veem nem preenchem este campo
  const abertoEm = useRef(Date.now());
  const idBase = parentId ?? "raiz";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setAviso(null);
    if (name.trim().length < 2) {
      setAviso({ tipo: "erro", texto: "Escreva seu nome (pelo menos 2 letras)." });
      return;
    }
    if (body.trim().length < 2) {
      setAviso({ tipo: "erro", texto: "Escreva seu comentário antes de enviar." });
      return;
    }
    if (!supabase) {
      setAviso({
        tipo: "info",
        texto: "Os comentários voltam em instantes. Tente de novo mais tarde.",
      });
      return;
    }
    if (Date.now() - abertoEm.current < 3000) {
      setAviso({ tipo: "info", texto: "Um instante… revise seu comentário e envie de novo." });
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("add_comment", {
      _post_id: postId,
      _author: name.trim().slice(0, 60),
      _body: body.trim().slice(0, 3000),
      _parent_id: parentId ?? null,
      _hp: trap,
      _session: sessionId(),
    });
    setBusy(false);
    const status = String(data ?? "");
    if (error || status === "invalid") {
      setAviso({
        tipo: "erro",
        texto: "Não foi possível publicar. Confira o nome e o texto e tente de novo.",
      });
      return;
    }
    if (status === "limited") {
      setAviso({
        tipo: "erro",
        texto: "Muitos comentários em pouco tempo. Tente de novo mais tarde.",
      });
      return;
    }
    try {
      localStorage.setItem("comment_name", name.trim());
    } catch {
      /* modo privado */
    }
    setBody("");
    setAviso({
      tipo: "ok",
      texto:
        status === "pending"
          ? "Comentário enviado! Ele aparece aqui depois de aprovado."
          : "Comentário publicado. Obrigado!",
    });
    qc.invalidateQueries({ queryKey: ["comments", postId] });
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <input
        type="text"
        name="website"
        value={trap}
        onChange={(e) => setTrap(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
      />

      <p className="m-0 border-l-2 border-border pl-3 text-[13.5px] leading-[1.6] text-muted-foreground">
        Seu nome e comentário ficam públicos. Não publicamos e-mail.{" "}
        <Link to="/privacidade" className="font-semibold text-orange-text underline">
          Privacidade
        </Link>
        .
      </p>

      <div>
        <label htmlFor={`nome-${idBase}`} className="mb-1.5 block text-[15px] font-bold">
          Seu nome
        </label>
        <input
          id={`nome-${idBase}`}
          value={name}
          onFocus={() => !name && setName(localStorage.getItem("comment_name") ?? "")}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          placeholder="Como quer ser chamado(a)?"
          maxLength={60}
          className="h-11 w-full max-w-xs rounded-[12px] border-[1.5px] border-foreground bg-card px-3.5 text-base text-foreground outline-none"
        />
      </div>

      <div>
        <label htmlFor={`comentario-${idBase}`} className="mb-1.5 block text-[15px] font-bold">
          {parentId ? "Sua resposta" : "Seu comentário"}
        </label>
        <textarea
          id={`comentario-${idBase}`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={parentId ? "Escreva sua resposta…" : "O que funcionou para você?"}
          maxLength={3000}
          rows={parentId ? 3 : 4}
          className="w-full rounded-[12px] border-[1.5px] border-foreground bg-card p-3.5 text-base leading-[1.55] text-foreground outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          disabled={busy}
          className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-primary-btn px-[26px] py-3 text-base font-bold text-white transition hover:bg-primary-btn-hover disabled:opacity-60"
        >
          {busy ? "Enviando…" : parentId ? "Responder" : "Publicar comentário"}
        </button>
        <p
          role="status"
          aria-live="polite"
          className={`text-sm ${aviso?.tipo === "erro" ? "text-destructive" : "text-muted-foreground"}`}
        >
          {aviso?.texto ?? ""}
        </p>
      </div>
    </form>
  );
}

function Item({ c, all, postId }: { c: Comment; all: Comment[]; postId: string }) {
  const [replying, setReplying] = useState(false);
  const replies = all.filter((x) => x.parent_id === c.id);
  const inicial = (c.author_name.trim().charAt(0) || "?").toUpperCase();
  return (
    <li className="flex gap-3 py-4">
      <span
        aria-hidden
        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-primary-btn text-[16px] font-black text-white"
      >
        {inicial}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-[15.5px] font-bold">{c.author_name}</span>
          <span className="text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
        </div>
        <p className="m-0 mt-1 whitespace-pre-line leading-[1.65] text-muted-foreground">
          {c.body}
        </p>
        <button
          onClick={() => setReplying(!replying)}
          aria-expanded={replying}
          className="mt-1 inline-flex min-h-[44px] items-center px-1 py-2.5 text-[14.5px] font-extrabold text-orange-text hover:underline"
        >
          {replying ? "Cancelar resposta" : "Responder"}
        </button>
        {replying && (
          <div className="mt-3">
            <Form postId={postId} parentId={c.id} onDone={() => setReplying(false)} />
          </div>
        )}
        {replies.length > 0 && (
          <ul className="ml-5 mt-2 border-l-2 pl-5">
            {replies.map((r) => (
              <Item key={r.id} c={r} all={all} postId={postId} />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export function Comments({ postId }: { postId: string }) {
  const { data = [] } = useQuery({ ...commentsQuery(postId), enabled: !!supabase });
  const roots = data.filter((c) => !c.parent_id);
  return (
    <section
      id="comentarios"
      aria-labelledby="comentarios-titulo"
      className="mt-16 scroll-mt-24 border-t-2 border-foreground pt-7 shadow-[0_-7px_0_-6px_var(--color-foreground)]"
    >
      {/* Contagem só aparece quando existe comentário: "(0)" não informa nada. */}
      <h2 id="comentarios-titulo" className="m-0 text-[28px] font-extrabold">
        Comentários
      </h2>
      <p className="m-0 mt-2.5 max-w-[640px] leading-[1.6] text-muted-foreground">
        Você não precisa de conta para ler. Para comentar, deixe seu nome e a sua experiência — pode
        ajudar quem está lendo agora.
      </p>
      {data.length === 0 && (
        <p className="m-0 mt-3 font-semibold text-muted-foreground">
          Ainda não há comentários neste artigo. Seja a primeira pessoa a comentar.
        </p>
      )}
      {roots.length > 0 && (
        <ul className="m-0 mt-2 list-none divide-y divide-border p-0">
          {roots.map((c) => (
            <Item key={c.id} c={c} all={data} postId={postId} />
          ))}
        </ul>
      )}
      <div className="mt-6 rounded-[18px] border border-border bg-card p-[24px_26px]">
        <Form postId={postId} />
      </div>
    </section>
  );
}

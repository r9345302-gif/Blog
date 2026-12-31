import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { Post } from "@/lib/types";
import { edicao, nomeTema } from "@/lib/edicao";
import { withBase } from "@/lib/utils";
import { motivosEditoriais } from "@/lib/pipeline-core";
import { Field, Panel, areaCls, btnCls, btnGhost, inputCls } from "./AdminApp";

const db = () => supabase!;

export function PostsTab() {
  const [filter, setFilter] = useState<"all" | "published" | "pending" | "draft">("all");
  const [editing, setEditing] = useState<Post | null>(null);
  const { data = [], refetch } = useQuery({
    queryKey: ["admin-posts", filter],
    queryFn: async () => {
      let q = db()
        .from("posts")
        .select("*,niche:niches(id,name,slug,color)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (filter !== "all") q = q.eq("status", filter);
      const { data, error } = await q;
      if (error) throw error;
      const { revisarConteudo } = await import("@/lib/revisao-conteudo");
      return (data as Post[]).map((p) => {
        const edit = edicao(p.slug, p.updated_at);
        if (!edit) return p;
        const content = revisarConteudo(p.slug, p.content);
        const art = edit.alt.startsWith("@");
        return {
          ...p,
          content,
          title: edit.title,
          excerpt: edit.excerpt,
          meta_description: edit.excerpt,
          word_count: content.split(/\s+/).length,
          hero_facts: [],
          cover_alt: art ? "" : edit.alt,
          ...(art
            ? {
                cover_url: withBase(`capas/${edit.alt.slice(1)}.webp`),
                cover_thumb_url: "",
                cover_credit: "Ilustração: Pauta",
              }
            : {}),
        };
      });
    },
  });

  async function unpublish(p: Post) {
    const overlay = edicao(p.slug, p.updated_at);
    const { error } = await db()
      .from("posts")
      .update({ status: "draft", ...dadosEdicao(p) })
      .eq("id", p.id)
      .eq("updated_at", p.updated_at)
      .select("id")
      .single();
    if (error) {
      toast.error("Não foi possível despublicar. Recarregue a lista.");
      return;
    }
    if (overlay) {
      try {
        await trocarTagsDoPost(p.id, overlay.topics);
      } catch {
        toast.error(
          "Post movido para rascunhos, mas as tags não foram atualizadas. Corrija as tags no Supabase antes de republicar.",
        );
        refetch();
        return;
      }
    }
    toast.success("Movido para rascunhos.");
    refetch();
  }

  if (editing)
    return (
      <Editor
        post={editing}
        onClose={() => {
          setEditing(null);
          refetch();
        }}
      />
    );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">Posts</h1>
        <div className="flex gap-1">
          {(["all", "published", "pending", "draft"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-sm font-semibold ${filter === f ? "bg-ink text-ink-foreground" : "bg-card"}`}
            >
              {{ all: "Todos", published: "Publicados", pending: "Reparo automático", draft: "Rascunhos" }[f]}
            </button>
          ))}
        </div>
      </div>
      <Panel title={`${data.length} posts`}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="py-2">Título</th>
              <th>Nicho</th>
              <th>Status</th>
              <th>Palavras</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((p) => (
              <tr key={p.id}>
                <td className="py-2 pr-4 font-semibold">{p.title}</td>
                <td>{p.niche?.name ?? "—"}</td>
                <td>
                  {{ published: "Publicado", pending: "Reparo automático", draft: "Rascunho" }[p.status]}
                </td>
                <td>{p.word_count}</td>
                <td className="space-x-2 whitespace-nowrap py-2 text-right">
                  {p.status === "published" && (
                    <button className={btnGhost} onClick={() => unpublish(p)}>
                      Despublicar
                    </button>
                  )}
                  <button className={btnGhost} onClick={() => setEditing(p)}>
                    {p.status === "published" ? "Editar" : "Ver reparo automático"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

function dadosEdicao(p: Post) {
  if (!edicao(p.slug, p.updated_at)) return {};
  return {
    title: p.title,
    excerpt: p.excerpt,
    content: p.content,
    meta_description: p.meta_description,
    word_count: p.word_count,
    cover_url: p.cover_url,
    cover_thumb_url: p.cover_thumb_url,
    cover_credit: p.cover_credit,
    cover_alt: p.cover_alt,
    hero_facts: [],
  };
}

/** Substitui as tags antigas do post pelas da revisão editorial aplicada pelo site. */
async function trocarTagsDoPost(postId: string, topics: string[]) {
  const rows = [...new Set(topics)]
    .filter(Boolean)
    .map((slug) => ({ slug, name: nomeTema(slug, slug.replaceAll("-", " ")) }));
  if (!rows.length) return;
  const { data: tags, error } = await db()
    .from("tags")
    .upsert(rows, { onConflict: "slug", ignoreDuplicates: false })
    .select("id");
  if (error) throw error;
  const del = await db().from("post_tags").delete().eq("post_id", postId);
  if (del.error) throw del.error;
  const link = await db()
    .from("post_tags")
    .insert((tags ?? []).map((t: { id: string }) => ({ post_id: postId, tag_id: t.id })));
  if (link.error) throw link.error;
}

function Editor({ post, onClose }: { post: Post; onClose: () => void }) {
  const [p, setP] = useState(post);
  const [checked, setChecked] = useState<Post | null>(null);
  const { data: motivo } = useQuery({
    queryKey: ["post-review", post.id, post.slug],
    enabled: post.status === "pending",
    queryFn: async () => {
      // Motivo atual do reparo automático (o log antigo "Aguardando revisão"
      // não é mais gravado desde o 100% automático de 29/12/2026).
      const { data } = await db()
        .from("pipeline_runs")
        .select("message")
        .in("step", ["reprocess", "publish"])
        .like("message", `%${post.slug}%`)
        .order("created_at", { ascending: false })
        .limit(1);
      return data?.[0]?.message ?? null;
    },
  });
  const avisos = motivosEditoriais(p.title, [p.content, p.excerpt, p.meta_description].join("\n"));
  const publicar = p.status === "published";
  async function save(aprovar = false) {
    if ((publicar || aprovar) && checked !== p) return;
    const overlay = edicao(post.slug, post.updated_at);
    const { data: saved, error } = await db()
      .from("posts")
      .update({
        ...dadosEdicao(post),
        title: p.title,
        slug: p.slug,
        excerpt: p.excerpt,
        meta_description: p.meta_description,
        content: p.content,
        author_name: p.author_name,
        featured: p.featured,
        word_count: p.content.split(/\s+/).filter(Boolean).length,
        hero_facts: [],
        ...(aprovar
          ? { status: "published", published_at: p.published_at ?? new Date().toISOString() }
          : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", p.id)
      .eq("updated_at", post.updated_at)
      .select("id")
      .single();
    if (error || !saved) {
      toast.error(
        "Alteração não confirmada. Verifique o acesso e recarregue o artigo para conferir edições mais recentes.",
      );
      return;
    }
    if (overlay) {
      try {
        await trocarTagsDoPost(post.id, overlay.topics);
      } catch {
        toast.error(
          "Post salvo, mas as tags antigas não foram substituídas. Corrija as tags no Supabase antes de publicar ou edite o post novamente.",
        );
        onClose();
        return;
      }
    }
    toast.success(aprovar ? "Aprovado para a próxima publicação do site." : "Salvo");
    onClose();
  }
  async function remove() {
    if (!confirm("Excluir este post definitivamente?")) return;
    const { error } = await db()
      .from("posts")
      .delete()
      .eq("id", p.id)
      .eq("updated_at", post.updated_at)
      .select("id")
      .single();
    if (error) {
      toast.error("Exclusão não confirmada. Recarregue a lista.");
      return;
    }
    onClose();
  }
  return (
    <Panel
      title="Editar post"
      actions={
        <div className="flex gap-2">
          <button className={btnGhost} onClick={onClose}>
            Cancelar
          </button>
          <button className={btnCls} disabled={publicar && checked !== p} onClick={() => save()}>
            Salvar
          </button>
        </div>
      }
    >
      {motivo && (
        <p role="status" className="mb-4 rounded-lg border p-3">
          {motivo}
        </p>
      )}
      {avisos.map((a) => (
        <p className="mb-2 font-bold" key={a}>
          {a}
        </p>
      ))}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Título">
          <input
            className={inputCls}
            value={p.title}
            onChange={(e) => setP({ ...p, title: e.target.value })}
          />
        </Field>
        <Field label="Slug">
          <input
            className={inputCls}
            value={p.slug}
            onChange={(e) => setP({ ...p, slug: e.target.value })}
          />
        </Field>
        <Field label="Resumo">
          <textarea
            className={areaCls}
            rows={2}
            value={p.excerpt}
            onChange={(e) => setP({ ...p, excerpt: e.target.value })}
          />
        </Field>
        <Field label="Meta descrição (Google)" hint={`${p.meta_description.length}/160`}>
          <textarea
            className={areaCls}
            rows={2}
            value={p.meta_description}
            onChange={(e) => setP({ ...p, meta_description: e.target.value })}
          />
        </Field>
        <Field label="Autor">
          <input
            className={inputCls}
            value={p.author_name}
            onChange={(e) => setP({ ...p, author_name: e.target.value })}
          />
        </Field>
        <label className="flex items-center gap-2 pt-6 text-sm font-semibold">
          <input
            type="checkbox"
            checked={p.featured}
            onChange={(e) => setP({ ...p, featured: e.target.checked })}
          />{" "}
          Destaque na home
        </label>
        <div className="md:col-span-2">
          <Field label="Conteúdo (Markdown)">
            <textarea
              className={`${areaCls} font-mono`}
              rows={24}
              value={p.content}
              onChange={(e) => setP({ ...p, content: e.target.value })}
            />
          </Field>
        </div>
      </div>
      <ul className="mt-4">
        {[
          ...new Set(Array.from(p.content.matchAll(/\]\((https:\/\/[^\s)]+)\)/g), (m) => m[1]!)),
        ].map((u) => (
          <li key={u}>
            <a href={u} rel="noreferrer" target="_blank" className="break-all underline">
              {u}
            </a>
          </li>
        ))}
      </ul>
      <label className="my-5 flex gap-2">
        <input
          type="checkbox"
          checked={checked === p}
          onChange={(e) => setChecked(e.target.checked ? p : null)}
        />
        Conferi as fontes, datas, público, cálculos e metadados desta versão. Destaques numéricos
        antigos serão retirados.
      </label>
      {!publicar && (
        <button className={btnCls} disabled={checked !== p} onClick={() => save(true)}>
          Salvar e publicar
        </button>
      )}
      <button
        onClick={remove}
        className="ml-4 mt-4 text-sm font-semibold text-destructive hover:underline"
      >
        Excluir post
      </button>
    </Panel>
  );
}

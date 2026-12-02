import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Save, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Author } from "@/lib/types";
import { slugify } from "@/lib/pipeline-core";
import { Button } from "@/components/ui/button";
import { Field, inputCls, areaCls } from "./AdminApp";

const empty = (): Omit<Author, "id"> => ({ name: "", slug: "", kind: "equipe_editorial", role_label: "", bio: "", avatar_url: null, links: {}, disclosure: "", active: true, sort_order: 0 });
export function AuthorsTab() {
  const qc = useQueryClient();
  const [form, setForm] = useState<Author | Omit<Author, "id"> | null>(null);
  const [linksText, setLinksText] = useState("{}");
  const [busy, setBusy] = useState(false);
  const { data: authors = [], isPending, error } = useQuery({ queryKey: ["admin-authors"], queryFn: async () => {
    if (!supabase) throw new Error("Conecte o banco antes de cadastrar autores.");
    const { data, error } = await supabase.from("authors").select("*").order("sort_order").order("name");
    if (error) throw error;
    return data as Author[];
  } });
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["admin-authors"] }), qc.invalidateQueries({ queryKey: ["authors"] }), qc.invalidateQueries({ queryKey: ["author"] }), qc.invalidateQueries({ queryKey: ["posts"] }), qc.invalidateQueries({ queryKey: ["post"] })]);
  };
  const edit = (a: Author | Omit<Author, "id">) => { setForm(a); setLinksText(JSON.stringify(a.links, null, 2)); };
  const set = <K extends keyof Author>(key: K, value: Author[K]) => { if (form) setForm({ ...form, [key]: value }); };
  async function save() {
    if (!form || !supabase) return;
    setBusy(true);
    try {
      const links: unknown = JSON.parse(linksText);
      if (!links || Array.isArray(links) || typeof links !== "object" || Object.values(links).some((v) => typeof v !== "string" || !/^https?:\/\//i.test(v))) throw new Error('Links: use um objeto JSON com endereços https, ex.: {"Site":"https://exemplo.com"}.');
      if (!form.name.trim()) throw new Error("Preencha o nome.");
      if (form.avatar_url && !/^https:\/\//i.test(form.avatar_url)) throw new Error("A foto deve usar um endereço https.");
      const payload = { name: form.name.trim(), slug: slugify(form.slug || form.name), kind: form.kind, role_label: form.role_label, bio: form.bio, avatar_url: form.avatar_url || null, links, disclosure: form.disclosure, active: form.active, sort_order: form.sort_order };
      const result = "id" in form ? await supabase.from("authors").update(payload).eq("id", form.id) : await supabase.from("authors").insert(payload);
      if (result.error) throw result.error;
      await refresh(); setForm(null); toast.success("Perfil salvo");
    } catch (e) { toast.error(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  async function remove(a: Author) {
    if (!supabase || !confirm(`Excluir ${a.name}? Os artigos não serão apagados; voltam a mostrar o nome de autor salvo no artigo.`)) return;
    const { error } = await supabase.from("authors").delete().eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    await refresh(); toast.success("Perfil excluído");
  }
  async function toggle(a: Author) {
    if (!supabase) return;
    const { error } = await supabase.from("authors").update({ active: !a.active }).eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    await refresh();
  }
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-black">Autores</h1><Button disabled={isPending || !!error} onClick={() => edit(empty())}><Plus />Novo perfil</Button></div>
    <p className="max-w-3xl text-sm text-muted-foreground">Use nomes reais ou perfis claramente identificados como equipe editorial/assistente de IA. Perfis que se passam por pessoas inexistentes podem ser tratados como spam pelo Google.</p>
    {isPending && <p>Carregando...</p>}{error && <p className="text-destructive">{error.message}</p>}
    {form ? <form className="space-y-4 border-y py-6" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome"><input required className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Endereço (slug)"><input className={inputCls} value={form.slug} onChange={(e) => set("slug", e.target.value)} /></Field>
        <Field label="Tipo"><select className={inputCls} value={form.kind} onChange={(e) => set("kind", e.target.value as Author["kind"])}><option value="pessoa">Pessoa real</option><option value="equipe_editorial">Equipe editorial</option><option value="assistente_ia">Assistente de IA</option></select></Field>
        <Field label="Função"><input className={inputCls} value={form.role_label} onChange={(e) => set("role_label", e.target.value)} /></Field>
        <Field label="Biografia"><textarea rows={4} className={areaCls} value={form.bio} onChange={(e) => set("bio", e.target.value)} /></Field>
        <Field label="Transparência sobre IA"><textarea rows={4} className={areaCls} value={form.disclosure} onChange={(e) => set("disclosure", e.target.value)} /></Field>
        <Field label="Foto (URL https)"><input type="url" className={inputCls} value={form.avatar_url ?? ""} onChange={(e) => set("avatar_url", e.target.value || null)} /></Field>
        <Field label="Ordem"><input type="number" step={1} className={inputCls} value={form.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></Field>
        <Field label="Links (JSON)"><textarea rows={3} className={areaCls} value={linksText} onChange={(e) => setLinksText(e.target.value)} /></Field>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />Perfil ativo</label>
      </div>
      <div className="flex gap-3"><Button disabled={busy} type="submit"><Save />Salvar</Button><Button type="button" variant="outline" onClick={() => setForm(null)}><X />Cancelar</Button></div>
    </form> : <ul className="divide-y border-y">{authors.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div><p className="font-semibold">{a.name}</p><p className="text-sm text-muted-foreground">{a.kind} · {a.role_label} · ordem {a.sort_order}</p></div>
      <div className="flex items-center gap-2"><label className="mr-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={a.active} onChange={() => void toggle(a)} />Ativo</label><Button title="Editar perfil" aria-label={`Editar ${a.name}`} variant="ghost" size="icon" onClick={() => edit(a)}><Pencil /></Button><Button title="Excluir perfil" aria-label={`Excluir ${a.name}`} variant="ghost" size="icon" onClick={() => void remove(a)}><Trash2 /></Button></div>
    </li>)}</ul>}
  </div>;
}

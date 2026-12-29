import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Lightbulb, Plus, Sparkles, Split, PenLine, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import type { Author, Niche } from "@/lib/types";
import { brainstorm, expandIdea, slugify, writeAndPublish, runNiche, nextRun } from "@/lib/pipeline-core";
import { buildCtx } from "./useGeminiCtx";
import { Field, Panel, areaCls, btnCls, btnGhost, inputCls } from "./AdminApp";

const db = () => supabase!;

/** Mostra a data no fuso do site; sem isso, o painel usa o fuso do navegador e confunde o agendamento. */
function siteTime(iso: string, tz: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: tz,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const tzLabel = (tz: string) => (tz === "America/Sao_Paulo" ? "horário de Brasília" : tz);

export function NichesTab() {
  const [selected, setSelected] = useState<string | null>(null);
  const { data: tz = "UTC" } = useQuery({
    queryKey: ["admin-site-timezone"],
    queryFn: async () => ((await db().from("site_settings").select("timezone").eq("id", 1).single()).data as { timezone?: string } | null)?.timezone || "UTC",
  });
  const { data: niches = [], refetch } = useQuery({
    queryKey: ["admin-niches"],
    queryFn: async () => (await db().from("niches").select("*").order("sort_order").order("name")).data as Niche[],
  });
  const { data: counts = {} } = useQuery({
    queryKey: ["admin-niche-counts"],
    queryFn: async () => {
      const { data } = await db().from("posts").select("niche_id,status");
      const c: Record<string, { pub: number; pend: number }> = {};
      for (const p of data ?? []) {
        const k = p.niche_id ?? "";
        c[k] ??= { pub: 0, pend: 0 };
        if (p.status === "published") c[k].pub++;
        if (p.status === "pending") c[k].pend++;
      }
      return c;
    },
  });
  const { data: keyedNiches = [] } = useQuery({
    queryKey: ["admin-niche-keys"],
    queryFn: async () => ((await db().from("niche_api_keys").select("niche_id")).data ?? []).map((r) => r.niche_id as string),
  });

  async function create() {
    const name = prompt("Nome do novo nicho:");
    if (!name) return;
    const { data, error } = await db().from("niches").insert({ name, slug: slugify(name) }).select("id").single();
    if (error) { toast.error(error.message); return; }
    await refetch();
    setSelected(data.id);
  }

  const current = niches.find((n) => n.id === selected);
  if (current) return <NicheDetail niche={current} tz={tz} onBack={() => setSelected(null)} onChange={refetch} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">Nichos</h1>
        <button className={btnCls} onClick={create}><Plus className="h-4 w-4" /> Novo nicho</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {niches.map((n) => (
          <button key={n.id} onClick={() => setSelected(n.id)} className="border bg-card p-5 text-left hover:border-primary">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: n.color }} />
              <h3 className="text-lg font-black">{n.name}</h3>
              {!n.active && <span className="ml-auto text-xs font-bold text-muted-foreground">INATIVO</span>}
              {n.paused_reason && <span className="ml-auto text-xs font-bold text-destructive">PAUSADO</span>}
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{n.description || "Sem descrição"}</p>
            {!keyedNiches.includes(n.id) && (
              <p className="mt-2 text-xs font-bold text-destructive">Sem chave do Gemini — este nicho não publica</p>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <Stat label="Publicados" v={counts[n.id]?.pub ?? 0} />
              <Stat label="Revisão" v={counts[n.id]?.pend ?? 0} />
              <Stat label="A cada" v={`${n.interval_days}d`} />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Próximo: {siteTime(n.next_run_at, tz)} ({tzLabel(tz)})</p>
          </button>
        ))}
        {!niches.length && <p className="text-muted-foreground">Crie seu primeiro nicho para começar.</p>}
      </div>
    </div>
  );
}

function Stat({ label, v }: { label: string; v: string | number }) {
  return (
    <div className="bg-secondary p-2">
      <div className="text-lg font-black">{v}</div>
      <div className="text-muted-foreground">{label}</div>
    </div>
  );
}

function NicheDetail({ niche, tz, onBack, onChange }: { niche: Niche; tz: string; onBack: () => void; onChange: () => void }) {
  const [form, setForm] = useState<Niche>(niche);
  const set = <K extends keyof Niche>(k: K, v: Niche[K]) => setForm({ ...form, [k]: v });

  const [authorWeights, setAuthorWeights] = useState<Record<string, number> | null>(null);
  const { data: authorData, isPending: authorsPending, error: authorsError, refetch: reloadAuthors } = useQuery({
    queryKey: ["admin-niche-authors", niche.id],
    queryFn: async () => {
      const [a, links] = await Promise.all([db().from("authors").select("*").order("sort_order"), db().from("niche_authors").select("author_id,weight").eq("niche_id", niche.id)]);
      if (a.error) throw a.error;
      if (links.error) throw links.error;
      return { authors: a.data as Author[], weights: Object.fromEntries((links.data ?? []).map((l) => [l.author_id, l.weight])) as Record<string, number> };
    },
  });
  const weights = authorWeights ?? authorData?.weights ?? {};
  async function save() {
    if (authorsPending || authorsError) { toast.error("Aguarde os perfis carregarem; se houver erro, confira o patch 008."); return; }
    // next_run_at e paused_reason pertencem ao robô: só vão no salvamento se VOCÊ mudou a data da próxima publicação.
    const { id, next_run_at, paused_reason, ...rest } = form;
    void paused_reason;
    const patch = { ...rest, slug: slugify(rest.slug || rest.name), ...(next_run_at !== niche.next_run_at ? { next_run_at } : {}) };
    const { error } = await db().from("niches").update(patch).eq("id", id);
    if (error) { toast.error(error.message); return; }
    // Upsert first; never silently discard links when a request fails.
    const selected = Object.entries(weights).map(([author_id, weight]) => ({ niche_id: id, author_id, weight }));
    if (selected.length) {
      const { error } = await db().from("niche_authors").upsert(selected, { onConflict: "niche_id,author_id" });
      if (error) { toast.error(`Nicho salvo, mas os perfis não: ${error.message}`); return; }
    }
    const removed = Object.keys(authorData?.weights ?? {}).filter((a) => !(a in weights));
    if (removed.length) {
      const { error } = await db().from("niche_authors").delete().eq("niche_id", id).in("author_id", removed);
      if (error) { toast.error(`Não foi possível remover o vínculo: ${error.message}`); return; }
    }
    await reloadAuthors();
    setAuthorWeights(null);
    toast.success("Nicho salvo");
    onChange();
  }
  async function remove() {
    if (!confirm(`Excluir o nicho "${niche.name}"? TODOS os posts deste nicho (com comentários, avaliações e visitas), ideias e tópicos serão apagados permanentemente.`)) return;
    const { error: postsError } = await db().from("posts").delete().eq("niche_id", niche.id);
    if (postsError) { toast.error(postsError.message); return; }
    const { error } = await db().from("niches").delete().eq("id", niche.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Nicho e posts apagados");
    onBack();
    onChange();
  }

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Nichos</button>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black">{niche.name}</h1>
        {niche.paused_reason && (
          <div className="flex items-center gap-2 bg-destructive/10 px-3 py-1 text-sm text-destructive">
            Pausado: {niche.paused_reason.slice(0, 120)}
            <button
              className="font-bold underline"
              onClick={async () => {
                await db().from("niches").update({ paused_reason: null }).eq("id", niche.id);
                onChange();
              }}
            >
              Retomar
            </button>
          </div>
        )}
      </div>

      <Pipeline niche={niche} onChange={onChange} />

      <GeminiKey niche={niche} />

      <Panel title="Configurações do projeto" actions={<button className={btnCls} onClick={save}>Salvar</button>}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nome"><input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Endereço (slug)" hint={`/nicho/${form.slug}`}><input className={inputCls} value={form.slug} onChange={(e) => set("slug", e.target.value)} /></Field>
          <Field label="Descrição"><textarea className={areaCls} rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
          <Field label="Público-alvo"><textarea className={areaCls} rows={2} value={form.audience} onChange={(e) => set("audience", e.target.value)} /></Field>
          <Field label="Tom de voz"><input className={inputCls} value={form.tone} onChange={(e) => set("tone", e.target.value)} /></Field>
          <Field label="Nome do autor"><input className={inputCls} value={form.author_name} onChange={(e) => set("author_name", e.target.value)} /></Field>
          <Field label="Mínimo de palavras"><input type="number" className={inputCls} value={form.min_words} onChange={(e) => set("min_words", Number(e.target.value))} /></Field>
          <Field label="Publicar a cada (dias)"><input type="number" min={1} className={inputCls} value={form.interval_days} onChange={(e) => set("interval_days", Number(e.target.value))} /></Field>
          <Field label="Horário de publicação (0–23)" hint="No fuso definido em Configurações gerais (padrão: UTC)"><input type="number" min={0} max={23} className={inputCls} value={form.publish_hour} onChange={(e) => set("publish_hour", Number(e.target.value))} /></Field>
          <Field label="Próxima publicação" hint={`Exibida no fuso do seu navegador; o agendamento vale no fuso do site (${tzLabel(tz)}).`}><input type="datetime-local" className={inputCls} value={toLocal(form.next_run_at)} onChange={(e) => set("next_run_at", new Date(e.target.value).toISOString())} /></Field>
          <Field label="Tags padrão" hint="Separadas por vírgula"><input className={inputCls} value={form.default_tags.join(", ")} onChange={(e) => set("default_tags", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} /></Field>
          <Field label="Cor"><input type="color" className="h-10 w-20 border border-input" value={form.color} onChange={(e) => set("color", e.target.value)} /></Field>
          <div className="md:col-span-2">
            <Field label="Estrutura do post (opcional)" hint="Se vazio, usa a estrutura geral das Configurações gerais.">
              <textarea className={areaCls} rows={6} value={form.post_structure ?? ""} onChange={(e) => set("post_structure", e.target.value || null)} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Instruções extras para a IA"><textarea className={areaCls} rows={3} value={form.extra_instructions} onChange={(e) => set("extra_instructions", e.target.value)} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.require_review} onChange={(e) => set("require_review", e.target.checked)} /> Revisão obrigatória (desligada no modo 100% automático)</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!form.sensitive} onChange={(e) => set("sensitive", e.target.checked)} /> Tema sensível (saúde, finanças, jurídico…): inclui aviso, publica automático</label>
          <div className="space-y-3 border border-input p-4 md:col-span-2">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={!!form.source_mode} onChange={(e) => set("source_mode", e.target.checked)} /> Usar fontes de referência (reescrever artigos de outros blogs em vez de criar do zero)
            </label>
            {form.source_mode && (
              <>
                <Field label="Fontes" hint="Uma por linha: feed RSS (ex.: https://site.com/feed) ou endereço de blog/página. Pode ser em português ou inglês: a IA lê no original e escreve no idioma do site. Só roda no robô automático.">
                  <textarea className={areaCls} rows={4} value={(form.sources ?? []).join("\n")} onChange={(e) => set("sources", e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))} />
                </Field>
                <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.cite_sources !== false} onChange={(e) => set("cite_sources", e.target.checked)} /> Citar as fontes no fim do artigo (recomendado)</label>
                <p className="text-xs text-muted-foreground">Recomendado: deixe "Revisão obrigatória (desligada no modo 100% automático)" ligado. Artigos com trechos copiados ou números que não estão nas fontes vão sempre para revisão.</p>
              </>
            )}
            <Field label="Imagem de capa" hint='No modo Fontes de referência, "Seguir Configurações gerais" usa a imagem da página original. Banco de fotos ou IA não puxam imagens do outro blog.'>
              <select className={inputCls} value={form.image_source ?? "auto"} onChange={(e) => set("image_source", e.target.value)}>
                <option value="auto">Seguir Configurações gerais</option>
                <option value="none">Nenhuma (capa de cores)</option>
                <option value="stock">Banco de fotos gratuito (Pexels/Unsplash)</option>
                <option value="ai">Gerada por IA</option>
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Nicho ativo (visível e com publicação automática)</label>
        </div>
        <button onClick={remove} className="mt-6 text-sm font-semibold text-destructive hover:underline">Excluir nicho</button>
        <div className="mt-6 border-t pt-6">
          <Field label="Modo de escolha"><select className={inputCls} value={form.author_mode ?? "fixo"} onChange={(e) => set("author_mode", e.target.value as "fixo" | "rodar")}><option value="fixo">Fixo (usar o autor do nicho, como hoje)</option><option value="rodar">Rodar entre os perfis</option></select></Field>
          <h3 className="mt-4 text-sm font-bold">Perfis que podem assinar este nicho</h3>
          {authorsPending && <p className="mt-2 text-sm">Carregando...</p>}
          {authorsError && <p className="mt-2 text-sm text-destructive">{authorsError.message}</p>}
          {authorData?.authors.map((a) => <div key={a.id} className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={a.id in weights} onChange={(e) => { const next = { ...weights }; if (e.target.checked) next[a.id] = 1; else delete next[a.id]; setAuthorWeights(next); }} />{a.name}{!a.active && " (inativo)"}</label>
            {a.id in weights && <label className="flex items-center gap-2 text-xs text-muted-foreground">Peso<input type="number" min={1} max={100} step={1} className={`${inputCls} max-w-20`} value={weights[a.id]} onChange={(e) => setAuthorWeights({ ...weights, [a.id]: Math.max(1, Math.min(100, Math.floor(Number(e.target.value)) || 1)) })} /></label>}
          </div>)}
          <p className="mt-3 text-xs text-muted-foreground">O rodízio vale já na próxima publicação: o robô alterna entre os perfis marcados, respeita os pesos e evita repetir o último autor. Sem perfil ativo, vale o nome do autor do nicho.</p>
          <Button className="mt-4" onClick={save} disabled={authorsPending || !!authorsError}>Salvar perfis e projeto</Button>
        </div>
      </Panel>

      <Runs nicheId={niche.id} tz={tz} />
    </div>
  );
}

/** Chave do Gemini deste nicho: cada assunto tem a própria cota (tabela niche_api_keys). */
function GeminiKey({ niche }: { niche: Niche }) {
  const qc = useQueryClient();
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["admin-niche-key", niche.id],
    queryFn: async () => {
      const { data: row, error: err } = await db().from("niche_api_keys").select("api_key,model,updated_at").eq("niche_id", niche.id).maybeSingle();
      if (err) throw err;
      return row as { api_key: string; model: string; updated_at: string } | null;
    },
  });

  useEffect(() => {
    setApiKey(data?.api_key ?? "");
    setModel(data?.model ?? "");
  }, [data]);

  async function save() {
    const chave = apiKey.trim();
    if (!chave) { toast.error("Cole a chave do Gemini deste nicho."); return; }
    setBusy(true);
    const { error: err } = await db().from("niche_api_keys").upsert(
      { niche_id: niche.id, api_key: chave, model: model.trim(), updated_at: new Date().toISOString() },
      { onConflict: "niche_id" },
    );
    setBusy(false);
    if (err) { toast.error(err.message); return; }
    await refetch();
    qc.invalidateQueries({ queryKey: ["admin-niche-keys"] });
    toast.success(`Chave do Gemini salva para ${niche.name}`);
  }
  async function remove() {
    if (!confirm(`Remover a chave do Gemini de "${niche.name}"? O nicho para de publicar até cadastrar outra.`)) return;
    setBusy(true);
    const { error: err } = await db().from("niche_api_keys").delete().eq("niche_id", niche.id);
    setBusy(false);
    if (err) { toast.error(err.message); return; }
    setApiKey("");
    setModel("");
    await refetch();
    qc.invalidateQueries({ queryKey: ["admin-niche-keys"] });
    toast.success("Chave removida");
  }
  async function test() {
    const chave = apiKey.trim();
    if (!chave) { toast.error("Cole a chave para testar."); return; }
    setBusy(true);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model.trim() || "gemini-2.5-flash")}`, {
        headers: { "x-goog-api-key": chave },
      });
      if (r.ok) toast.success("Chave válida e modelo disponível!");
      else toast.error(`Falhou (${r.status}): ${(await r.text()).slice(0, 160)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Inteligência artificial (Gemini)"
      actions={
        <div className="flex gap-2">
          <button className="text-sm font-semibold text-primary" onClick={test} disabled={busy}>Testar</button>
          <button className={btnCls} onClick={save} disabled={busy || isPending}>Salvar chave</button>
        </div>
      }
    >
      <p className="mb-4 text-sm text-muted-foreground">
        Chave exclusiva deste assunto: o limite de uso do Gemini é contado por chave, então um nicho não consome a cota do outro.{" "}
        <span className="font-semibold text-foreground">Sem chave aqui, este nicho não publica.</span>
      </p>
      {error && <p className="mb-4 text-sm text-destructive">{error.message} — se a tabela não existe, rode o patch 011.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Chave de API do Gemini" hint="aistudio.google.com → Get API key. Visível só para administradores.">
          <div className="flex gap-2">
            <input type={showKey ? "text" : "password"} className={inputCls} value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="AIza..." autoComplete="off" />
            <button type="button" className="text-xs font-semibold" onClick={() => setShowKey(!showKey)}>{showKey ? "Ocultar" : "Mostrar"}</button>
          </div>
        </Field>
        <Field label="Modelo" hint="Vazio = gemini-2.5-flash. Ex.: gemini-2.5-pro (melhor qualidade).">
          <input className={inputCls} value={model} onChange={(e) => setModel(e.target.value)} placeholder="gemini-2.5-flash" />
        </Field>
      </div>
      {data?.updated_at && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>Chave cadastrada em {siteTime(data.updated_at, "America/Sao_Paulo")}</span>
          <button className="font-semibold text-destructive hover:underline" onClick={remove} disabled={busy}>Remover chave</button>
        </div>
      )}
    </Panel>
  );
}

function toLocal(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function Pipeline({ niche, onChange }: { niche: Niche; onChange: () => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["pipeline", niche.id],
    queryFn: async () => {
      const [ideas, subs] = await Promise.all([
        db().from("ideas").select("*").eq("niche_id", niche.id).order("created_at", { ascending: false }).limit(30),
        db().from("subtopics").select("*").eq("niche_id", niche.id).order("created_at", { ascending: false }).limit(50),
      ]);
      return { ideas: ideas.data ?? [], subs: subs.data ?? [] };
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["pipeline", niche.id] });
    qc.invalidateQueries({ queryKey: ["runs", niche.id] });
    qc.invalidateQueries({ queryKey: ["admin-niche-counts"] });
  };

  async function run(label: string, fn: (ctx: Awaited<ReturnType<typeof buildCtx>>) => Promise<unknown>) {
    setBusy(label);
    try {
      const ctx = await buildCtx(niche);
      await fn(ctx);
      toast.success(`${label}: concluído`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      refresh();
    }
  }

  const newIdeas = data?.ideas.filter((i) => i.status === "new") ?? [];
  const newSubs = data?.subs.filter((s) => s.status === "new") ?? [];

  return (
    <Panel
      title="Criação com IA"
      actions={
        <div className="flex gap-2">
          <button
            className={btnGhost}
            onClick={async () => {
              await db().from("niches").update({ active: !niche.active }).eq("id", niche.id);
              onChange();
            }}
          >
            {niche.active ? <><Pause className="h-4 w-4" /> Pausar automático</> : <><Play className="h-4 w-4" /> Ativar automático</>}
          </button>
          <button
            disabled={!!busy}
            className={btnCls}
            onClick={() =>
              run("Ciclo completo", async (ctx) => {
                await runNiche(ctx);
                await db().from("niches").update({ next_run_at: nextRun(ctx.niche, new Date(), ctx.settings.timezone) }).eq("id", niche.id);
                onChange();
              })
            }
          >
            <Sparkles className="h-4 w-4" /> {busy === "Ciclo completo" ? "Gerando..." : "Gerar post agora"}
          </button>
        </div>
      }
    >
      <p className="mb-5 text-sm text-muted-foreground">
        O robô do GitHub roda a cada 15 minutos e executa estas etapas sozinho quando chega a hora da próxima publicação. Use os botões para testar manualmente.
      </p>
      <div className="grid gap-6 lg:grid-cols-3">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">1. Ideias <span className="text-muted-foreground">({newIdeas.length} novas)</span></h3>
            <button disabled={!!busy} className={btnGhost} onClick={() => run("Brainstorm", brainstorm)}>
              <Lightbulb className="h-4 w-4" /> {busy === "Brainstorm" ? "..." : "+5"}
            </button>
          </div>
          <ul className="max-h-80 space-y-2 overflow-auto">
            {data?.ideas.map((i) => (
              <li key={i.id} className={`border p-2 text-sm ${i.status !== "new" ? "opacity-50" : ""}`}>
                <p className="font-semibold">{i.title}</p>
                {i.status === "new" && (
                  <button disabled={!!busy} className="mt-1 flex items-center gap-1 text-xs font-bold text-primary" onClick={() => run("Destrinchar", (ctx) => expandIdea(ctx, i))}>
                    <Split className="h-3 w-3" /> Destrinchar em 5 tópicos
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-2">
          <h3 className="mb-3 font-bold">2. Tópicos <span className="text-muted-foreground">({newSubs.length} disponíveis)</span></h3>
          <ul className="max-h-80 space-y-2 overflow-auto">
            {data?.subs.map((s) => (
              <li key={s.id} className={`flex items-start justify-between gap-3 border p-2 text-sm ${s.status !== "new" ? "opacity-50" : ""}`}>
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.angle}</p>
                </div>
                {s.status === "new" && (
                  <button disabled={!!busy} className={btnGhost} onClick={() => run("Escrever", (ctx) => writeAndPublish(ctx, s))}>
                    <PenLine className="h-4 w-4" /> {busy === "Escrever" ? "..." : "3–6. Escrever"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}

function Runs({ nicheId, tz }: { nicheId: string; tz: string }) {
  const { data = [] } = useQuery({
    queryKey: ["runs", nicheId],
    queryFn: async () => (await db().from("pipeline_runs").select("*").eq("niche_id", nicheId).order("created_at", { ascending: false }).limit(30)).data ?? [],
  });
  return (
    <Panel title="Histórico de execuções">
      <ul className="divide-y text-sm">
        {data.map((r) => (
          <li key={r.id} className="flex gap-3 py-2">
            <span className={`w-14 shrink-0 text-xs font-bold uppercase ${r.status === "error" ? "text-destructive" : "text-primary"}`}>{r.status}</span>
            <span className="w-20 shrink-0 text-xs font-semibold">{r.step}</span>
            <span className="flex-1 text-muted-foreground">{r.message}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{r.source} · {siteTime(r.created_at, tz)}</span>
          </li>
        ))}
        {!data.length && <li className="py-2 text-muted-foreground">Nenhuma execução ainda.</li>}
      </ul>
    </Panel>
  );
}

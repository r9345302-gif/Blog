import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { defaultSettings } from "@/lib/sample-defaults";
import type { HomeBlock, SiteSettings } from "@/lib/types";
import { Field, Panel, areaCls, btnCls, inputCls } from "./AdminApp";
import { MfaPanel } from "./MfaPanel";
import { validTimeZone } from "@/lib/pipeline-core";

const db = () => supabase!;
const timeZones: string[] = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
const blockNames: Record<HomeBlock["type"], string> = {
  featured: "Grade de destaques",
  latest: "Últimas publicações + barra lateral",
  niches: "Seções por nicho",
};

export function SettingsTab() {
  const { data } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const [s, k] = await Promise.all([db().from("site_settings").select("*").eq("id", 1).single(), db().from("secret_settings").select("*").eq("id", 1).single()]);
      return { site: { ...defaultSettings, ...s.data } as SiteSettings, secret: k.data as { pexels_api_key?: string | null; unsplash_access_key?: string | null; pagespeed_api_key?: string | null; cloudflare_account_id?: string | null; cloudflare_api_token?: string | null } };
    },
  });
  const [site, setSite] = useState<SiteSettings | null>(null);
  const [pexels, setPexels] = useState("");
  const [unsplash, setUnsplash] = useState("");
  const [pagespeed, setPagespeed] = useState("");
  const [cfAccountId, setCfAccountId] = useState("");
  const [cfToken, setCfToken] = useState("");

  useEffect(() => {
    if (!data) return;
    setSite(data.site);
    setPexels(data.secret?.pexels_api_key ?? "");
    setUnsplash(data.secret?.unsplash_access_key ?? "");
    setPagespeed(data.secret?.pagespeed_api_key ?? "");
    setCfAccountId(data.secret?.cloudflare_account_id ?? "");
    setCfToken(data.secret?.cloudflare_api_token ?? "");
  }, [data]);

  if (!site) return null;
  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setSite({ ...site, [k]: v });

  async function saveSite() {
    const tz = validTimeZone(site!.timezone);
    if (tz !== (site!.timezone || "UTC").trim()) { toast.error(`Fuso horário inválido: "${site!.timezone}". Use um nome como America/Sao_Paulo ou deixe UTC.`); return; }
    const { error } = await db()
      .from("site_settings")
      .update({ cover_images: !!site!.cover_images, cover_style: site!.cover_style, cover_caption: site!.cover_caption, og_image_url: site!.og_image_url.trim(), timezone: tz, ai_disclosure: site!.ai_disclosure, editorial_policy: site!.editorial_policy, sensitive_disclaimer: site!.sensitive_disclaimer, site_name: site!.site_name, site_tagline: site!.site_tagline, about: site!.about, language: site!.language, region: site!.region, site_url: site!.site_url, home_layout: site!.home_layout, post_structure: site!.post_structure, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) { toast.error(error.message); return; }
    toast.success("Configurações salvas. O site público é atualizado automaticamente em até ~20 minutos.");
  }
  async function savePhotoKeys() {
    const { error } = await db().from("secret_settings").update({ pexels_api_key: pexels.trim() || null, unsplash_access_key: unsplash.trim() || null, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) { toast.error(error.message); return; }
    toast.success("Chaves de fotos salvas");
  }
  async function saveCloudflare() {
    const { error } = await db()
      .from("secret_settings")
      .update({ cloudflare_account_id: cfAccountId.trim() || null, cloudflare_api_token: cfToken.trim() || null, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) {
      const missing = /cloudflare_(account_id|api_token)/.test(error.message);
      toast.error(missing ? "Falta rodar o patch 012 no Supabase (SQL Editor) antes de salvar a chave da Cloudflare. Veja docs/OPERACAO.md." : error.message);
      return;
    }
    toast.success(cfAccountId.trim() && cfToken.trim() ? "Chave da Cloudflare salva. A próxima rodada do robô já gera capas ilustradas." : "Chave da Cloudflare apagada. O robô volta às fotos do Pexels.");
  }
  async function savePagespeed() {
    const { error } = await db().from("secret_settings").update({ pagespeed_api_key: pagespeed.trim() || null, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) { toast.error(error.message); return; }
    toast.success("Chave do PageSpeed salva");
  }
  async function testPagespeed() {
    const alvo = (site?.site_url?.trim() || "https://r9345302-gif.github.io/Blog/");
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(alvo)}&strategy=mobile&category=performance&key=${encodeURIComponent(pagespeed.trim())}`);
    if (r.ok) toast.success("Chave válida (teste rodou com a página inicial).");
    else toast.error(`Falhou (${r.status}): ${(await r.text()).slice(0, 160)}`);
  }
  function move(i: number, d: -1 | 1) {
    const arr = [...site!.home_layout];
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
    set("home_layout", arr);
  }
  function patchBlock(i: number, patch: Partial<HomeBlock>) {
    set("home_layout", site!.home_layout.map((b, k) => (k === i ? ({ ...b, ...patch } as HomeBlock) : b)));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black">Configurações gerais</h1>

      <Panel title="Bancos de fotos gratuitos" actions={<button className={btnCls} onClick={savePhotoKeys}>Salvar chaves</button>}>
        <p className="mb-4 text-sm text-muted-foreground">Usados pelos nichos com "Imagem de capa: banco de fotos gratuito". Basta uma das duas chaves (as duas são grátis). O crédito do fotógrafo aparece abaixo da capa.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Chave do Pexels" hint="pexels.com/api → Your API key">
            <input type="password" className={inputCls} value={pexels} onChange={(e) => setPexels(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Access Key do Unsplash" hint="unsplash.com/developers → New Application">
            <input type="password" className={inputCls} value={unsplash} onChange={(e) => setUnsplash(e.target.value)} autoComplete="off" />
          </Field>
        </div>
      </Panel>


      <Panel title="Capas ilustradas (Cloudflare Workers AI)" actions={<button className={btnCls} onClick={saveCloudflare}>Salvar chaves</button>}>
        <p className="mb-4 text-sm text-muted-foreground">
          Com os dois valores preenchidos, o robô gera a capa de cada artigo novo como ilustração no estilo do Pauta (grátis no plano Workers AI: 10.000 neurons/dia),
          com crédito "Ilustração: Pauta" abaixo da capa. Se a Cloudflare falhar, ele usa uma foto do Pexels e o artigo publica normalmente. Apagar os dois campos desliga as ilustrações.
          A chave fica guardada no banco, visível só para administradores — nunca aparece no site público.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Account ID da Cloudflare" hint="dash.cloudflare.com → página inicial da conta / Workers & Pages → Account ID">
            <input type="password" className={inputCls} value={cfAccountId} onChange={(e) => setCfAccountId(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Token de API da Cloudflare" hint="dash.cloudflare.com → Workers AI → Use REST API → Create a Workers AI API Token">
            <input type="password" className={inputCls} value={cfToken} onChange={(e) => setCfToken(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Sem botão de teste aqui: a API da Cloudflare não aceita chamada direto do navegador. Para conferir, salve e veja a próxima rodada do robô —
          o log mostra "capas ilustradas via Cloudflare Workers AI (chave do banco)" e o primeiro artigo novo sai com ilustração.
        </p>
      </Panel>

      <Panel title="Desempenho (PageSpeed Insights)" actions={<div className="flex gap-2"><button className="text-sm font-semibold text-primary" onClick={testPagespeed}>Testar</button><button className={btnCls} onClick={savePagespeed}>Salvar chave</button></div>}>
        <p className="mb-4 text-sm text-muted-foreground">Opcional: só serve para medir a velocidade das páginas aqui do painel. A chave é gratuita em console.cloud.google.com → APIs → PageSpeed Insights API. Restrinja a chave a essa API.</p>
        <Field label="Chave da API PageSpeed" hint="AIza... — fica visível só para administradores">
          <input type="password" className={inputCls} value={pagespeed} onChange={(e) => setPagespeed(e.target.value)} placeholder="AIza..." autoComplete="off" />
        </Field>
      </Panel>

      <Panel title="Site" actions={<button className={btnCls} onClick={saveSite}>Salvar</button>}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nome do site"><input className={inputCls} value={site.site_name} onChange={(e) => set("site_name", e.target.value)} /></Field>
          <Field label="Slogan"><input className={inputCls} value={site.site_tagline} onChange={(e) => set("site_tagline", e.target.value)} /></Field>
          <Field label="Idioma dos blogs" hint="Ex.: pt-BR, en-US, es-ES"><input className={inputCls} value={site.language} onChange={(e) => set("language", e.target.value)} /></Field>
          <Field label="Região" hint="Ex.: BR, PT, US"><input className={inputCls} value={site.region} onChange={(e) => set("region", e.target.value)} /></Field>
          <Field label="Endereço do site" hint="Ex.: https://meublog.com — usado no Google e no sitemap"><input className={inputCls} value={site.site_url} onChange={(e) => set("site_url", e.target.value)} /></Field>
          <Field label="Fuso horário" hint="Vale para o horário de publicação dos nichos. Ex.: America/Sao_Paulo, Europe/Lisbon. Vazio = UTC">
            <input className={inputCls} list="tz-list" value={site.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="UTC" />
            <datalist id="tz-list">{timeZones.map((z) => <option key={z} value={z} />)}</datalist>
          </Field>
          <Field label="Imagem padrão de compartilhamento" hint="URL completa (https://...), de preferência 1200×630. Aparece quando o link do site, ou de um artigo sem imagem, é compartilhado.">
            <input className={inputCls} value={site.og_image_url} onChange={(e) => set("og_image_url", e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="Sobre nós"><textarea className={areaCls} rows={3} value={site.about} onChange={(e) => set("about", e.target.value)} /></Field>
          <div className="md:col-span-2">
            <Field label="Estrutura padrão de todos os posts" hint="Cada nicho pode substituir esta estrutura nas suas configurações.">
              <textarea className={areaCls} rows={7} value={site.post_structure} onChange={(e) => set("post_structure", e.target.value)} />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel title="Transparência e política editorial" actions={<button className={btnCls} onClick={saveSite}>Salvar</button>}>
        <div className="grid gap-4">
          <Field label="Aviso de IA no fim de cada artigo" hint="Deixe vazio para não mostrar.">
            <input className={inputCls} value={site.ai_disclosure} onChange={(e) => set("ai_disclosure", e.target.value)} />
          </Field>
          <Field label="Aviso para temas sensíveis" hint="Acrescentado ao final dos artigos dos nichos marcados como sensíveis.">
            <textarea className={areaCls} rows={2} value={site.sensitive_disclaimer} onChange={(e) => set("sensitive_disclaimer", e.target.value)} />
          </Field>
          <Field label="Política editorial (aparece na página Sobre nós)" hint="Explique como o conteúdo é produzido, como pedir correções e quais temas passam por revisão.">
            <textarea className={areaCls} rows={6} value={site.editorial_policy} onChange={(e) => set("editorial_policy", e.target.value)} />
          </Field>
        </div>
      </Panel>

      <Panel title="Imagens de capa (IA)" actions={<button className={btnCls} onClick={saveSite}>Salvar</button>}>
        <div className="grid gap-4">
          <label className="flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" className="mt-1" checked={!!site.cover_images} onChange={(e) => set("cover_images", e.target.checked)} />
            <span>
              Gerar uma imagem de capa com IA para cada artigo
              <span className="block font-normal text-muted-foreground">
                Usa o modelo de imagem do Gemini, que é pago (cerca de US$ 0,04 por imagem) e exige faturamento ativo no projeto da sua chave. O robô gera até 2
                capas por rodada, também para os artigos dos últimos 60 dias que ainda não têm imagem. Sem a opção marcada, o site usa a capa de cores.
              </span>
            </span>
          </label>
          <Field label="Estilo visual das imagens" hint="Descreva o visual em poucas palavras. Ex.: ilustração digital editorial, cores vibrantes, sem texto">
            <textarea className={areaCls} rows={2} value={site.cover_style} onChange={(e) => set("cover_style", e.target.value)} />
          </Field>
          <Field label="Legenda sob a imagem do artigo" hint="Deixe vazio para não mostrar.">
            <input className={inputCls} value={site.cover_caption} onChange={(e) => set("cover_caption", e.target.value)} />
          </Field>
        </div>
      </Panel>

      <Panel title="Estrutura da página principal" actions={<button className={btnCls} onClick={saveSite}>Salvar</button>}>
        <ul className="space-y-2">
          {site.home_layout.map((b, i) => (
            <li key={b.type} className="flex flex-wrap items-center gap-3 border p-3">
              <div className="flex flex-col">
                <button onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp className="h-4 w-4" /></button>
                <button onClick={() => move(i, 1)} aria-label="Descer"><ArrowDown className="h-4 w-4" /></button>
              </div>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={b.enabled} onChange={(e) => patchBlock(i, { enabled: e.target.checked })} />
                {blockNames[b.type]}
              </label>
              {b.type === "latest" && (
                <div className="ml-auto flex gap-2">
                  <input className={`${inputCls} w-48`} value={b.title ?? ""} onChange={(e) => patchBlock(i, { title: e.target.value })} placeholder="Título da lista" />
                  <input className={`${inputCls} w-48`} value={b.sidebar_title ?? ""} onChange={(e) => patchBlock(i, { sidebar_title: e.target.value })} placeholder="Título da barra lateral" />
                </div>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <MfaPanel />
    </div>
  );
}

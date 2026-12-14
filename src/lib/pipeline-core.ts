/**
 * AI blog pipeline shared by the admin panel (browser) and the GitHub Actions robot (Node).
 * Must stay import-free so `node --experimental-strip-types` can run it directly.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DB = any;

export interface PipelineNiche {
  id: string;
  name: string;
  description: string;
  audience: string;
  tone: string;
  post_structure: string | null;
  extra_instructions: string;
  min_words: number;
  author_name: string;
  interval_days: number;
  publish_hour: number;
  default_tags: string[];
  require_review: boolean;
  sensitive?: boolean;
  /** Modo "Fontes de referência": reescreve páginas de outros blogs em vez de criar do zero. */
  source_mode?: boolean;
  sources?: string[];
  cite_sources?: boolean;
  /** auto (segue Configurações gerais) | none | stock (Pexels/Unsplash) | ai */
  image_source?: string;
  /** fixo = assinatura do nicho; rodar = sorteia um dos perfis vinculados (niche_authors). */
  author_mode?: "fixo" | "rodar";
}

export interface PipelineSettings {
  language: string;
  region: string;
  post_structure: string;
  site_name: string;
  timezone?: string;
  sensitive_disclaimer?: string;
}

export interface Gemini {
  apiKey: string;
  model: string;
}

export interface Ctx {
  db: DB;
  gemini: Gemini;
  niche: PipelineNiche;
  settings: PipelineSettings;
  source: "robot" | "admin";
  /** Perfil escolhido pelo rodízio (modo "rodar"); undefined = ainda não resolvido, null = assinatura do nicho. */
  author?: { id: string; name: string } | null;
  /** Só o robô (Node) sabe ler páginas de outros sites; o navegador é bloqueado por CORS. */
  fetchSources?: (c: Ctx) => Promise<SourceItem[]>;
  /** Chave do Pexels (só o robô tem): usada para a foto que ilustra um ponto do artigo. */
  pexels?: string | null;
  /** Revisor de imagem (só o robô tem): confirma que a foto não tem texto, marca nem ano errado. */
  checkPhoto?: (url: string) => Promise<{ ok: boolean; motivo?: string }>;
}

export class QuotaError extends Error {}
/** Falha passageira (Gemini sobrecarregado, internet, tempo esgotado, resposta cortada): vale tentar de novo. */
export class TransientError extends Error {}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Esperas entre as tentativas em um mesmo modelo (5 tentativas ao todo, ~2min). */
const retryDelays = [15000, 30000, 45000, 45000];
/** Modelos reservas: quando o principal fica em 503 (sobrecarga), tenta estes antes de desistir. */
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

/**
 * Uma chamada ao Gemini. Falhas passageiras são repetidas até 5 vezes no mesmo modelo (espera crescente,
 * ~2min). Se o modelo principal continuar em sobrecarga (503) ou tiver saído do ar (404), passa para o
 * próximo modelo reserva, para o robô não perder a publicação por causa de um pico.
 * Limite de uso (429) sobe como QuotaError; outros erros sobem direto.
 */
export async function callGemini<T>(g: Gemini, prompt: string, schema: object): Promise<T> {
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.9 },
  });
  const models = [g.model, ...FALLBACK_MODELS.filter((m) => m !== g.model)];
  let last: unknown;
  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    for (let attempt = 1; ; attempt++) {
      try {
        return await callGeminiOnce<T>(g, endpoint, body);
      } catch (e) {
        last = e;
        if (!(e instanceof TransientError) || attempt > retryDelays.length) break;
        await sleep(retryDelays[attempt - 1]);
      }
    }
    // Só troca de modelo em sobrecarga (503) ou modelo inexistente (404): erro de chave, 429 etc. sobem na hora.
    const msg = last instanceof Error ? last.message : "";
    const trocavel = (last instanceof TransientError && /503|UNAVAILABLE/.test(msg)) || /404|NOT_FOUND/.test(msg);
    if (!trocavel) throw last;
  }
  throw last;
}

async function callGeminiOnce<T>(g: Gemini, endpoint: string, body: string): Promise<T> {
  let res: Response;
  let text: string;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": g.apiKey },
      body,
      signal: AbortSignal.timeout(180_000),
    });
    text = await res.text();
  } catch (e) {
    throw new TransientError(`Falha de rede ou tempo esgotado ao chamar o Gemini: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (res.status === 429) throw new QuotaError(`Gemini: limite de uso atingido (429). ${text.slice(0, 300)}`);
  if (res.status >= 500) throw new TransientError(`Gemini respondeu ${res.status}: ${text.slice(0, 300)}`);
  if (!res.ok) throw new Error(`Gemini respondeu ${res.status}: ${text.slice(0, 500)}`);
  let out: string | undefined;
  let finish: string | undefined;
  try {
    const json = JSON.parse(text);
    finish = json?.candidates?.[0]?.finishReason;
    out = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  } catch {
    throw new TransientError("O Gemini devolveu uma resposta ilegível.");
  }
  if (!out) throw new TransientError(`Gemini não retornou conteúdo (${finish ?? "sem motivo"}).`);
  try {
    return JSON.parse(out) as T;
  } catch {
    throw new TransientError(`O Gemini devolveu um JSON inválido (${finish ?? "sem motivo"}); a resposta pode ter sido cortada.`);
  }
}

function context(c: Ctx) {
  const n = c.niche;
  return `Site: ${c.settings.site_name}
Idioma de escrita: ${c.settings.language} | Região/público: ${c.settings.region}
Nicho: ${n.name}
Descrição do nicho: ${n.description || "-"}
Público-alvo: ${n.audience || "-"}
Tom de voz: ${n.tone || "-"}
Instruções extras: ${n.extra_instructions || "-"}${n.sensitive ? "\nTEMA SENSÍVEL: não dê aconselhamento individual nem promessa de resultado; use linguagem prudente; não invente dados, estudos ou números; deixe claro que decisões importantes exigem um profissional qualificado." : ""}`;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function log(c: Ctx, step: string, status: "ok" | "error" | "skipped", message: string) {
  await c.db.from("pipeline_runs").insert({ niche_id: c.niche.id, step, status, message: message.slice(0, 2000), source: c.source });
}

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** Step 1 — 5 new ideas, never repeating anything already used in this niche. */
export async function brainstorm(c: Ctx) {
  const ideas = must<{ title: string }[]>(await c.db.from("ideas").select("title").eq("niche_id", c.niche.id).order("created_at", { ascending: false }).limit(400));
  const posts = must<{ title: string }[]>(await c.db.from("posts").select("title").eq("niche_id", c.niche.id).limit(400));
  const used = [...ideas, ...posts].map((x) => `- ${x.title}`).join("\n") || "(nenhuma ainda)";
  const prompt = `${context(c)}

Tarefa: gere exatamente 5 ideias NOVAS de artigos para este nicho, pensadas para busca de CAUDA LONGA no Google.

Regras:
- Cada "title" é a pergunta concreta que uma pessoa digitaria no Google, com um recorte que reduz a concorrência: público, situação, valor, prazo ou lugar. Exemplos do formato: "Quanto guardar do primeiro salário morando com os pais", "Reserva de emergência para autônomo: quanto e onde deixar", "Vale a pena sair da casa dos pais ganhando um salário mínimo?".
- Entre 35 e 60 caracteres, em linguagem de busca. Proibido tema de enciclopédia ("O que é reserva de emergência", "Como economizar dinheiro") e isca de clique ("segredo", "ninguém te conta", "guia definitivo", "tudo sobre").
- As 5 ideias devem cobrir recortes diferentes entre si (públicos ou situações diferentes), não 5 variações da mesma pergunta.
- "summary": em 1 frase, diga o recorte, para quem é e qual dúvida prática o artigo resolve.
- Não repita nem parafraseie nenhuma ideia da lista abaixo.
- Escreva no idioma ${c.settings.language}.

Ideias e artigos já usados:
${used}`;
  const ideasSchema = {
    type: "object",
    properties: { ideas: { type: "array", items: { type: "object", properties: { title: { type: "string" }, summary: { type: "string" } }, required: ["title", "summary"] } } },
    required: ["ideas"],
  };
  const key = (t: string) => slugify(t); // "Ideia X!" e "ideia x" contam como a mesma
  const existing = new Set([...ideas, ...posts].map((x) => key(x.title)));
  let rows: { niche_id: string; title: string; summary: string }[] = [];
  let rejected: string[] = [];
  for (let attempt = 1; attempt <= 2 && !rows.length; attempt++) {
    const retryNote =
      attempt === 1 ? "" : `\n\nATENÇÃO: as ideias da tentativa anterior foram recusadas por já existirem (${rejected.slice(0, 5).join("; ")}). Proponha temas realmente diferentes.`;
    const out = await callGemini<{ ideas: { title: string; summary: string }[] }>(c.gemini, prompt + retryNote, ideasSchema);
    const seen = new Set<string>();
    rows = out.ideas
      .filter((i) => {
        const k = i.title ? key(i.title) : "";
        if (!k || existing.has(k) || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 5)
      .map((i) => ({ niche_id: c.niche.id, title: i.title.trim(), summary: i.summary?.trim() ?? "" }));
    if (!rows.length) rejected = out.ideas.map((i) => i.title).filter(Boolean);
  }
  if (!rows.length) throw new Error("A IA só repetiu ideias já usadas neste nicho (2 tentativas).");
  const inserted = must<{ id: string; title: string }[]>(await c.db.from("ideas").insert(rows).select("id,title"));
  await log(c, "brainstorm", "ok", `${inserted.length} ideias: ${inserted.map((i) => i.title).join(" | ")}`);
  return inserted;
}

/** Step 2 — break one idea into 5 detailed topics. */
export async function expandIdea(c: Ctx, idea: { id: string; title: string; summary?: string }) {
  const subs = must<{ title: string }[]>(await c.db.from("subtopics").select("title").eq("niche_id", c.niche.id).limit(500));
  const prompt = `${context(c)}

Ideia principal: "${idea.title}"
${idea.summary ? `Resumo: ${idea.summary}` : ""}

Tarefa: destrinche esta ideia em exatamente 5 tópicos de artigo de CAUDA LONGA, cada um específico o bastante para virar um post completo e independente.
- "title": a pergunta exata que o leitor digitaria no Google, com recorte de público, situação, valor, prazo ou lugar (35 a 60 caracteres). Ex.: "Quanto custa manter um carro usado por mês?", "Como sair das dívidas ganhando um salário mínimo?".
- Proibido título genérico de enciclopédia ("O que é...", "Como funciona...") e isca de clique ("segredo", "ninguém te conta", "guia definitivo").
- Os 5 tópicos devem atacar dúvidas diferentes: uma decisão prática, um cálculo, um erro comum, um passo a passo e uma comparação. Nada de dois tópicos que respondam à mesma pergunta.
- "angle": em 1 frase, qual dúvida o artigo resolve e qual resposta prática ele entrega já no primeiro parágrafo.
Não repita estes tópicos já existentes:
${subs.map((s) => `- ${s.title}`).join("\n") || "(nenhum)"}
Escreva em ${c.settings.language}.`;
  const out = await callGemini<{ topics: { title: string; angle: string }[] }>(c.gemini, prompt, {
    type: "object",
    properties: { topics: { type: "array", items: { type: "object", properties: { title: { type: "string" }, angle: { type: "string" } }, required: ["title", "angle"] } } },
    required: ["topics"],
  });
  const rows = out.topics.slice(0, 5).map((t) => ({ idea_id: idea.id, niche_id: c.niche.id, title: t.title.trim(), angle: t.angle?.trim() ?? "" }));
  const inserted = must<{ id: string; title: string; angle: string }[]>(await c.db.from("subtopics").insert(rows).select("id,title,angle"));
  await c.db.from("ideas").update({ status: "expanded" }).eq("id", idea.id);
  await log(c, "expand", "ok", `"${idea.title}" → ${inserted.map((t) => t.title).join(" | ")}`);
  return inserted;
}

interface Draft {
  title: string;
  excerpt: string;
  content: string;
  /** Blocos originais: só para trocar a imagem do corpo pela foto do banco antes de salvar. */
  blocks?: Block[];
  /** Busca da foto de capa, em inglês. */
  photoKeyword?: string;
  /** Dados da faixa da head (números com fonte). */
  facts?: HeroFact[];
}

/** Bloco de artigo devolvido pelo Gemini. O texto vem em BLOCOS (e não numa string só) porque o Gemini, no modo JSON,
 *  às vezes "engole" as quebras de linha de textos longos e o Markdown vira um parágrafo único com ## soltos. */
interface Block {
  type: string;
  text?: string;
  items?: string[];
  /** Tabela: a primeira linha é o cabeçalho. */
  rows?: string[][];
  /** Imagem do corpo: busca em inglês (`keyword`), texto alternativo e legenda. */
  keyword?: string;
  alt?: string;
  caption?: string;
  /** Preenchido depois: o pipeline busca a foto e devolve o endereço final. */
  url?: string;
}
interface RawDraft {
  title: string;
  excerpt: string;
  blocks?: Block[];
  /** Busca da foto de capa, em inglês (modo pauta própria). */
  photo_keyword?: string;
  facts?: unknown;
}

/** Dado da faixa da head: número curto, explicação e fonte (ex.: "19,1%" / "dos lares têm só uma pessoa" / "IBGE, Censo 2022"). */
export interface HeroFact {
  value: string;
  label: string;
  source?: string;
}

/**
 * Só deixam de passar fatos que o próprio artigo sustenta: o número precisa aparecer no texto
 * e a fonte só fica se o órgão também for citado nele. Assim a head não exibe estatística
 * inventada nem fonte que o texto não assume.
 */
export function normalizeFacts(raw: unknown, content: string): HeroFact[] {
  if (!Array.isArray(raw)) return [];
  const numbers = new Set((content.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, "")));
  const haystack = content.toLowerCase();
  const out: HeroFact[] = [];
  for (const item of raw as Record<string, unknown>[]) {
    if (!item || typeof item !== "object") continue;
    const value = String(item.value ?? "").replace(/\s+/g, " ").trim();
    const label = String(item.label ?? "").replace(/\s+/g, " ").trim();
    if (!value || !label || value.length > 22) continue;
    const nums = value.match(/\d+(?:[.,]\d+)*/g) ?? [];
    if (!nums.every((n) => numbers.has(n.replace(/[.,]/g, "")))) continue;
    const source = String(item.source ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
    const word = source.split(/[\s,;:()/]+/).find((w) => w.length > 2) ?? "";
    const keepSource = !!word && haystack.includes(word.toLowerCase());
    if (out.some((f) => f.value === value)) continue;
    out.push({ value, label: label.slice(0, 90), ...(keepSource ? { source } : {}) });
    if (out.length === 3) break;
  }
  return out;
}

const blocksSchema = {
  type: "array",
  items: {
    type: "object",
    properties: {
      type: { type: "string", enum: ["h2", "h3", "p", "ul", "ol", "quote", "table", "image"] },
      text: { type: "string" },
      items: { type: "array", items: { type: "string" } },
      rows: { type: "array", items: { type: "array", items: { type: "string" } } },
      // Imagem do corpo: o modelo só escolhe o ponto e a busca; o robô acha a foto e o crédito.
      keyword: { type: "string" },
      alt: { type: "string" },
      caption: { type: "string" },
    },
    required: ["type"],
  },
};

const factsSchema = {
  type: "array",
  items: {
    type: "object",
    properties: {
      value: { type: "string" },
      label: { type: "string" },
      source: { type: "string" },
    },
    required: ["value", "label"],
  },
};

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * Profundidade e estrutura do artigo. Não bloqueia a publicação (a revisão é decisão do nicho),
 * mas vira aviso no histórico: sem isso, um texto "comprido" e raso passava despercebido.
 */
const VAGUE_HEADING = /^##\s+(?:introdu[çc][ãa]o|conclus[ãa]o|considera[çc][õo]es finais|o que ningu[ée]m te conta|saiba mais|pr[óo]ximos passos)\b/gim;

export function depthIssues(md: string): string[] {
  const h2 = (md.match(/^## /gm) ?? []).length;
  const hasList = /^(?:[-*] |\d+\. )/m.test(md);
  const hasTable = /^\|.*\|\s*$/m.test(md);
  const links = (md.match(/\]\(\/post\//g) ?? []).length;
  const vague = (md.match(VAGUE_HEADING) ?? []).length;
  const out: string[] = [];
  if (h2 < 4) out.push(`poucas seções (${h2} H2)`);
  if (vague > 0) out.push(`títulos genéricos (${vague})`);
  if (!hasList && !hasTable) out.push("sem lista nem tabela");
  if (links < 3) out.push(`poucos links internos (${links})`);
  return out;
}

/**
 * Assunto do título em palavras de conteúdo (sem acento, sem palavra vazia). Serve para detectar
 * título que junta dois temas — o defeito que gerou "Ordem dos Filmes... e Segredos do Sharingan".
 */
const TITLE_STOP = new Set([
  "para", "pelo", "pela", "pelos", "pelas", "como", "onde", "quando", "qual", "quais", "quem",
  "sobre", "entre", "depois", "antes", "mais", "menos", "muito", "todo", "toda", "todos", "todas",
  "este", "esta", "esse", "essa", "isso", "isto", "aquele", "aquela", "seu", "sua", "seus", "suas",
  "voce", "voces", "pode", "podem", "vale", "pena", "guia", "lista", "veja", "saiba", "tudo",
]);

export function contentWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !TITLE_STOP.has(w));
}

/**
 * Caracteres de alfabetos que não são o latino — o defeito que publicou
 * "set십 horas" no lugar de "sete horas". Cobre coreano (hangul), chinês,
 * japonês (hiragana/katakana), cirílico, grego, árabe, hebraico, armênio,
 * georgiano, tailandês/lao e escritas índicas, além de formas de largura
 * total (ex.: ｓｅｔｅ) e símbolos alfanuméricos matemáticos (ex.: 𝐬𝐞𝐭𝐞),
 * que são letras "disfarçadas" de outro conjunto. O alfabeto latino com
 * acentos do português (á, ç, ã...), dígitos, pontuação e símbolos comuns
 * (€, %, R$) NÃO entram aqui — passam limpos.
 */
const FOREIGN_RE =
  /[\u0370-\u03FF\u0400-\u052F\u0530-\u058F\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0E00-\u0E7F\u0E80-\u0EFF\u10A0-\u10FF\u1100-\u11FF\u13A0-\u13FF\u16A0-\u16FF\u1780-\u17FF\u1800-\u18AF\u3040-\u309F\u30A0-\u30FF\u3100-\u312F\u3130-\u318F\u31F0-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF\u{1D400}-\u{1D7FF}\u{20000}-\u{2A6DF}]/u;
const FOREIGN_RE_G = new RegExp(FOREIGN_RE.source, "gu");

/** Caracteres distintos de outro alfabeto encontrados no texto (no máximo 10). */
export function foreignChars(text: string): string[] {
  const found = new Set<string>();
  for (const m of String(text ?? "").matchAll(FOREIGN_RE_G)) found.add(m[0]);
  return [...found].slice(0, 10);
}

/** Palavras que misturam letras latinas com caracteres de outro alfabeto — o
 *  padrão exato do erro publicado ("set십"): a palavra parece portuguesa, mas
 *  carrega uma letra estrangeira no meio. */
export function foreignWords(text: string): string[] {
  const out: string[] = [];
  for (const token of String(text ?? "").split(/[\s,;:.!?()[\]{}"'«»“”‘’—–\-/|\\]+/)) {
    if (!token) continue;
    if (/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(token) && FOREIGN_RE.test(token)) out.push(token);
  }
  return [...new Set(out)].slice(0, 5);
}

/** Título com dois assuntos: "Ordem dos filmes X e Segredos do Y". Comparação não conta como mistura. */
export function mixedTitle(title: string): boolean {
  const t = (title ?? "").trim();
  if (!t) return false;
  // Título de comparação ("Naruto e Sasuke: quem é mais forte?") é UM assunto, mesmo com dois nomes.
  if (/\b(quem|melhor|mais forte|versus|vs\.?|ou\b|diferenca|diferencas|comparacao|comparar)\b/i.test(
    t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
  )) return false;
  const partes = t.split(/\s+(?:e|x|vs\.?|versus|&|\+)\s+/i).map((p) => p.trim()).filter(Boolean);
  if (partes.length !== 2) return false;
  const a = contentWords(partes[0]!);
  const b = contentWords(partes[1]!);
  // Cada lado precisa de pelo menos duas palavras de conteúdo: "Naruto e Sasuke" não é mistura de temas.
  if (a.length < 2 || b.length < 2) return false;
  return !a.some((w) => b.includes(w));
}

/** Monta o Markdown final a partir dos blocos (quebras de linha garantidas por nós, não pelo modelo). */
export function blocksToMarkdown(blocks: Block[]): string {
  const clean = (s?: string) => (s ?? "").replace(/\s*\n+\s*/g, " ").trim();
  const out: string[] = [];
  for (const b of blocks) {
    const text = clean(b.text);
    const items = (b.items ?? []).map(clean).filter(Boolean);
    if (b.type === "h2" || b.type === "h3") {
      const t = text.replace(/^#+\s*/, "");
      if (t) out.push(`${b.type === "h2" ? "##" : "###"} ${t}`);
    } else if (b.type === "ul" || b.type === "ol" || (!text && items.length)) {
      if (items.length) out.push(items.map((it, i) => (b.type === "ol" ? `${i + 1}. ` : "- ") + it).join("\n"));
    } else if (b.type === "quote") {
      if (text) out.push(`> ${text}`);
    } else if (b.type === "table") {
      const rows = (b.rows ?? []).map((r) => (r ?? []).map((cell) => clean(cell))).filter((r) => r.some(Boolean));
      if (rows.length >= 2) {
        const cols = Math.max(...rows.map((r) => r.length));
        const esc = (s: string) => s.replace(/\|/g, "\\|");
        const pad = (r: string[]) => [...r, ...Array(cols - r.length).fill("")].map(esc).join(" | ");
        out.push([`| ${pad(rows[0]!)} |`, `| ${Array(cols).fill("---").join(" | ")} |`, ...rows.slice(1).map((r) => `| ${pad(r)} |`)].join("\n"));
      } else if (rows.length === 1) {
        if (rows[0]!.length) out.push(rows[0]!.map((x) => `- ${x}`).join("\n"));
      }
    } else if (b.type === "image") {
      // Sem endereço (navegador sem chave do banco, busca vazia), a imagem simplesmente não entra.
      if (b.url) {
        const alt = clean(b.alt) || clean(b.caption) || "Imagem do artigo";
        const legenda = clean(b.caption).replace(/"/g, "'");
        out.push(`![${alt}](${b.url}${legenda ? ` "${legenda}"` : ""})`);
      }
    } else if (text) {
      out.push(text);
    }
  }
  return out.join("\n\n");
}

/**
 * Sinais de que a foto tem texto (placa, documento, calendário, letra) ou um ano errado.
 * A checagem local é barata e roda no navegador e no robô; no robô, a imagem ainda passa
 * por um revisor de visão antes de virar capa ou foto do corpo.
 */
const IMAGE_TEXT_HINTS =
  /\b(scrabble|alphabet|letter|letters|word|words|spelling|typography|calligraphy|handwriting|text|sign|signage|billboard|poster|banner|placard|calendar|newspaper|magazine|book|books|booklet|notebook|menu|label|labels|labeled|sticker|stickers|graffiti|receipt|receipts|invoice|document|documents|contract|headline|logo|logos|watermark|branding|brand name|brand logo|trademark|screen with text|website)\b/i;

const FOREIGN_MONEY = /\b(dollar|dollars|usd|euro|euros|eur|pound|pounds|sterling|yen|banknote|banknotes)\b/i;

/** Motivo para recusar a foto, ou "" quando ela está limpa. O ano sai do relógio (hoje, 2026). */
export function imageTextIssue(alt: string, keyword: string, currentYear = new Date().getFullYear()): string {
  const text = `${alt ?? ""} ${keyword ?? ""}`.trim();
  if (!text) return "";
  const ano = text.match(/\b(19\d{2}|20\d{2})\b/);
  if (ano && Number(ano[1]) !== currentYear) return `ano ${ano[1]}`;
  if (IMAGE_TEXT_HINTS.test(text)) return "texto/letra na imagem";
  if (FOREIGN_MONEY.test(text)) return "moeda estrangeira";
  return "";
}

/** Título (e slug) sempre no ano corrente: nada de 2023/2024/2025 em artigo de 2026. */
export function titleYear(text: string, currentYear = new Date().getFullYear()): string {
  const y = String(currentYear);
  return String(text ?? "")
    .replace(/\b(19\d{2}|20\d{2})\b/g, y)
    .replace(new RegExp(`\\b${y}\\s*[-–/]\\s*${y}\\b`, "g"), y);
}

/** Regras de ano e imagem comuns aos dois modos (o ano vem do relógio, não fica fixo no código). */
function yearAndImageRules(): string {
  const year = new Date().getFullYear();
  return `Ano e imagens:
- Estamos em ${year}. Nunca cite um ano passado no título, no resumo, nas tags ou no texto; se precisar de ano, use ${year}.
- Fotos de capa e do corpo: nenhuma palavra, letra, número, placa, cartaz, calendário, documento legível, logotipo ou marca d'água; nenhum ano diferente de ${year}; nada de moeda estrangeira. Prefira ambientes, objetos e pessoas sem texto.`;
}

/**
 * Foto que ilustra um ponto do artigo: o modelo escolhe ONDE (bloco "image") e o que buscar.
 * Aqui a busca vira endereço do Pexels e o crédito entra na legenda. Sem chave ou sem resultado,
 * o bloco sai do texto em vez de virar imagem quebrada. Uma foto por artigo, no máximo.
 */
async function resolveBodyImages(c: Ctx, blocks: Block[]): Promise<Block[]> {
  const out: Block[] = [];
  const currentYear = new Date().getFullYear();
  let fotos = 0;
  for (const b of blocks) {
    if (b.type !== "image") {
      out.push(b);
      continue;
    }
    const q = (b.keyword ?? "").trim();
    if (fotos >= 1 || !c.pexels || !q) continue;
    try {
      const res = await fetch(
        `https://api.pexels.com/v1/search?per_page=5&orientation=landscape&query=${encodeURIComponent(q)}`,
        { headers: { Authorization: c.pexels }, signal: AbortSignal.timeout(15_000) },
      );
      if (!res.ok) throw new Error(`Pexels respondeu ${res.status}`);
      const json = (await res.json()) as {
        photos?: { src?: { large?: string; large2x?: string }; alt?: string; photographer?: string }[];
      };
      let escolhida: { url: string; alt: string; photographer?: string } | null = null;
      for (const p of (json.photos ?? []).slice(0, 4)) {
        const url = p?.src?.large ?? p?.src?.large2x;
        if (!url) continue;
        if (imageTextIssue(p.alt ?? "", q, currentYear)) continue;
        // O revisor de visão (só no robô) confirma texto, marca d'água e ano na própria imagem.
        if (c.checkPhoto) {
          const check = await c.checkPhoto(url);
          if (!check.ok) continue;
        }
        escolhida = { url, alt: p.alt ?? "", photographer: p.photographer };
        break;
      }
      if (!escolhida) continue;
      const credito = `Foto: ${escolhida.photographer ?? "Pexels"} / Pexels`;
      const legenda = [b.caption?.trim(), credito].filter(Boolean).join(" — ");
      out.push({ ...b, url: escolhida.url, alt: b.alt?.trim() || escolhida.alt || q, caption: legenda });
      fotos++;
    } catch {
      // Banco fora do ar ou busca vazia: o artigo segue sem a foto.
    }
  }
  return out;
}

/** Markdown final, já com a foto do corpo resolvida. */
async function renderBlocks(c: Ctx, blocks: Block[]): Promise<string> {
  return blocksToMarkdown(await resolveBodyImages(c, blocks));
}

/** Artigo longo sem quebras de linha (texto "achatado"): o defeito que a reestruturação conserta. */
export function isFlatMarkdown(md: string): boolean {
  return md.length > 800 && (md.match(/\n/g) ?? []).length < 4;
}

/** Reestrutura, com o Gemini, um artigo achatado em blocos (sem mudar o conteúdo) e devolve o Markdown correto. */
export async function reformatFlatContent(g: Gemini, flat: string): Promise<string> {
  const prompt = `O texto abaixo é um artigo de blog em Markdown que perdeu as quebras de linha: títulos (## e ###), listas e parágrafos ficaram colados em uma linha só.
Reestruture-o em BLOCOS, na ordem original: "h2", "h3", "p", "ul" ou "ol" (com "items") e "quote".
Regras: preserve TODO o conteúdo, a ordem e as palavras (não resuma, não acrescente nada); separe os parágrafos onde uma frase termina e outra começa sem espaço; títulos viram blocos h2 ou h3 SEM os símbolos #; mantenha negrito, itálico e links [texto](/post/slug) como estão, dentro de "text".

TEXTO:
${flat}`;
  const out = await callGemini<{ blocks: Block[] }>(g, prompt, { type: "object", properties: { blocks: blocksSchema }, required: ["blocks"] });
  const md = blocksToMarkdown(out.blocks ?? []);
  if (wordCount(md) < wordCount(flat) * 0.85) throw new Error("A reestruturação perdeu texto; o original foi mantido.");
  return md;
}

/** Remove links internos ([texto](/post/slug)) para posts que não existem; mantém só o texto. */
async function fixInternalLinks(c: Ctx, md: string): Promise<{ text: string; removed: number }> {
  const norm = (s: string) => {
    try {
      return decodeURIComponent(s).replace(/\/+$/, "");
    } catch {
      return s.replace(/\/+$/, "");
    }
  };
  const slugs = [...new Set([...md.matchAll(/\]\(\/post\/([^)\s#?]+)/g)].map((m) => norm(String(m[1]))))];
  if (!slugs.length) return { text: md, removed: 0 };
  const found = must<{ slug: string }[]>(await c.db.from("posts").select("slug").eq("status", "published").in("slug", slugs));
  const ok = new Set(found.map((r) => r.slug));
  let removed = 0;
  const text = md.replace(/\[([^\]]+)\]\(\/post\/([^)\s#?]+)[^)]*\)/g, (full: string, label: string, slug: string) => {
    if (ok.has(norm(slug))) return full;
    removed++;
    return label;
  });
  return { text, removed };
}

/**
 * Regras de narrativa e copywriting comuns aos dois modos. O esqueleto de seções vem do nicho
 * (`post_structure`); aqui ficam a voz, o ritmo e o uso dos recursos visuais do corpo.
 */
const NARRATIVE_RULES = `Narrativa e copywriting:
- Abra com uma cena específica (um boleto na tela, uma decisão adiada, um erro que custou caro) e diga em uma frase o que o leitor leva embora. Proibido abrir com "no mundo de hoje", "nos dias atuais", "este artigo vai mostrar" ou definição de dicionário.
- Cada seção h2 responde à pergunta do título logo na primeira frase; só depois vêm a história, o exemplo e o mecanismo. O leitor nunca termina um parágrafo sem saber por que aquilo importa para ele.
- Alterne frases curtas (3 a 8 palavras) com frases médias. Uma ideia por parágrafo. Voz ativa, presente, "você" — nunca "o indivíduo" nem "as pessoas".
- Traga números, nomes e consequências concretas quando houver base para eles. Em vez de "gastos altos", escreva o efeito: "R$ 80 a mais por mês viram quase R$ 1.000 no ano".
- Antecipe a objeção ("mas eu ganho pouco", "e se o contrato proíbe") e responda na hora, sem tom defensivo.
- Feche cada seção com uma frase de ponte que puxe a próxima, não com um resumo do que acabou de ser dito.
- Proibido clichê de IA: "é importante ressaltar", "vale destacar", "em suma", "cenário desafiador", "mergulhe", "desvende", "segredo". Sem exclamações em série.
- O título promete algo específico e o texto entrega exatamente isso; o resumo repete a promessa com outras palavras.
- Acentuação do português é obrigatória no título, nos subtítulos e no texto: "não", "benefícios", "você" — nunca "nao", "beneficios", "voce".
- Recursos visuais: use "quote" (callout) no máximo 2 vezes, logo depois da seção que apresenta o conceito, com título curto em negrito (ex.: "**TL;DR**", "**Checkpoint**", "**Erro comum**"). Use "image" no máximo 1 vez, só quando a foto ambientar o tema melhor que uma frase (a casa, a mesa de contas, a mudança) — nunca no primeiro parágrafo; a legenda diz o que olhar e o robô acrescenta o crédito.`;

/**
 * Idioma — regra dura, sem exceção. Foi o defeito que publicou "set십 horas"
 * no lugar de "sete horas": o modelo misturou uma letra coreana no meio de
 * uma palavra portuguesa. Vale para título, resumo, seções, parágrafos,
 * listas, tabelas e tags. "photo_keyword" e "cover_description" continuam
 * em inglês, como já indicado em cada prompt — a regra vale para o texto
 * do artigo. A validação em `foreignChars` (abaixo) é a rede de segurança:
 * se mesmo assim algum caractere passar, o artigo é refeito e, persistindo,
 * vai para revisão em vez de publicar com o erro.
 */
const LANGUAGE_RULES = `Idioma — regra dura, sem exceção:
- O artigo inteiro (título, resumo, seções, parágrafos, listas, tabelas e tags) é em português brasileiro, só com o alfabeto latino e os acentos do português (á, é, í, ó, ú, â, ê, ô, ã, õ, ç).
- NUNCA use caracteres de outro alfabeto no meio do português: nada de coreano (ex.: 십), chinês, japonês, cirílico, árabe, hebraico, grego ou qualquer outro — nem uma letra só dentro de uma palavra portuguesa. Escrever "set십" no lugar de "sete" é erro grave.
- NUNCA troque letra por número ou símbolo parecido ("s3te", "s3t3", "set3", "troc4r"): escreva a palavra por extenso, com letras.
- Nomes próprios estrangeiros e termos consagrados mantêm a grafia original latina (ex.: "Sharingan", "Rasengan").`;

/** Steps 3 + 5 + 6 — write the article, optimise it for search and save/publish it. */
export async function writeAndPublish(c: Ctx, sub: { id: string; title: string; angle: string }) {
  if (c.author === undefined) c.author = await resolveAuthor(c);
  const byline = c.author?.name ?? c.niche.author_name;
  const structure = c.niche.post_structure?.trim() || c.settings.post_structure;
  const min = c.niche.min_words;
  const recent = must<{ title: string; slug: string }[]>(
    await c.db.from("posts").select("title,slug").eq("status", "published").order("published_at", { ascending: false }).limit(40),
  );
  const writePrompt = `${context(c)}

Escreva um artigo de blog completo e original em ${c.settings.language}.
Tópico: "${sub.title}"
Ângulo: ${sub.angle}
Autor (assinatura): ${byline}

Estrutura obrigatória:
${structure}

${NARRATIVE_RULES}

${LANGUAGE_RULES}

${yearAndImageRules()}

Regras:
- No mínimo ${min} palavras somando todos os blocos (conte com cuidado; é melhor passar do que ficar abaixo).
- O artigo é uma lista de BLOCOS no campo "blocks", na ordem de leitura. Cada bloco tem "type": "h2" (seção), "h3" (subseção), "p" (parágrafo, em "text"), "ul" ou "ol" (lista, em "items"), "quote" (callout, em "text") ou "image" (foto do corpo, com "keyword" em inglês, "alt" e "caption"). NÃO inclua o título (H1) nos blocos.
- Em "text" e em "items" use só formatação em linha de Markdown (**negrito**, *itálico*, [texto](/post/slug)); nunca use # nem quebras de linha dentro de um bloco.
- Parágrafos curtos (2 a 4 frases), exemplos concretos, dados apenas quando forem amplamente conhecidos (não invente estatísticas nem fontes).
- Responda à pergunta do título já nos dois primeiros parágrafos: a resposta direta em 1 a 2 frases e, depois, o porquê. Nada de rodeio antes da resposta.
- Use de 4 a 7 seções h2. Cada subtítulo deve parecer uma pergunta ou afirmação específica que alguém pesquisaria (ex.: "Em qual episódio...", "Quem é mais forte...", "Vale a pena assistir..."). Proibido títulos genéricos como "Introdução", "Conclusão", "O que ninguém te conta", "Saiba mais" e "Considerações finais".
- Inclua pelo menos uma lista E uma tabela. Quando comparar 3 ou mais personagens, jutsus, arcos ou obras, use uma tabela (bloco com "type": "table" e "rows"; a primeira linha é o cabeçalho).
- Inclua de 3 a 5 links internos distribuídos ao longo do texto (não só no fim), no formato [texto](/post/slug), usando SOMENTE os artigos da lista abaixo; a âncora deve descrever o destino, nunca "clique aqui".
- No último bloco h2, feche com um link para a página do assunto: [todos os artigos sobre ${c.niche.name}](/nicho/${c.niche.slug}).
- "excerpt": 1 a 2 frases instigantes (até 200 caracteres).
- "photo_keyword": 1 a 3 palavras em INGLÊS para buscar a foto de capa que combine com o tema, SEM texto, letras, placas, cartazes, calendários, documentos legíveis, telas com texto ou moeda estrangeira; prefira ambientes, objetos e pessoas sem palavras.
- "facts": os 3 dados da abertura (a faixa da head): "value" (número curto, ex.: "19,1%", "R$ 65,78/m²", "30%"), "label" (até 70 caracteres explicando o número) e "source" (órgão e ano, ex.: "IBGE, Censo 2022"). Use SOMENTE números que já aparecem no texto do artigo e o órgão que o próprio texto cita; sem número confiável, use uma regra prática do texto (ex.: "30%" do aluguel sobre a renda). Nunca invente estatística nem fonte.

Artigos existentes (para links internos):
${recent.map((r) => `- ${r.title} → /post/${r.slug}`).join("\n") || "(nenhum)"}`;
  const draftSchema = {
    type: "object",
    properties: {
      title: { type: "string" },
      excerpt: { type: "string" },
      blocks: blocksSchema,
      photo_keyword: { type: "string" },
      facts: factsSchema,
    },
    required: ["title", "excerpt", "blocks", "facts"],
  };
  const toDraft = (r: RawDraft): Draft => {
    const content = blocksToMarkdown(r.blocks ?? []);
    if (!content) throw new TransientError("O Gemini não devolveu o texto do artigo.");
    return { title: r.title, excerpt: r.excerpt, content, blocks: r.blocks ?? [], photoKeyword: r.photo_keyword ?? "", facts: normalizeFacts(r.facts, content) };
  };
  const words = wordCount;
  let draft = toDraft(await callGemini<RawDraft>(c.gemini, writePrompt, draftSchema));
  if (words(draft.content) < min * 0.9) {
    draft = toDraft(
      await callGemini<RawDraft>(
        c.gemini,
        `${writePrompt}\n\nO rascunho abaixo tem só ${words(draft.content)} palavras. Reescreva-o em blocos, expandindo as seções com mais profundidade até passar de ${min} palavras:\n\n${draft.content}`,
        draftSchema,
      ),
    );
  }
  // Idioma: se a versão veio com caracteres de outro alfabeto no meio do português
  // (ex.: "set십" no lugar de "sete"), pede uma reescrita apontando o erro — igual
  // ao retry de texto curto acima. Se a segunda versão ainda tiver, o artigo segue
  // para `finishPost`, que o manda para revisão em vez de publicar com o erro.
  let foreignRefetch = false;
  const foreignIn = (d: Draft) => foreignChars(`${d.title}\n${d.excerpt}\n${d.content}`);
  let foreign = foreignIn(draft);
  if (foreign.length) {
    const wordsFound = foreignWords(`${draft.title}\n${draft.excerpt}\n${draft.content}`);
    foreignRefetch = true;
    draft = toDraft(
      await callGemini<RawDraft>(
        c.gemini,
        `${writePrompt}\n\nATENÇÃO: a versão anterior continha caracteres de outro idioma no meio do português (${wordsFound.length ? `palavras com o erro: ${wordsFound.map((w) => `"${w}"`).join(", ")}` : `caracteres: ${foreign.join(" ")}`}) — por exemplo, "set십" no lugar de "sete". Reescreva o artigo inteiro em português brasileiro, só com o alfabeto latino e os acentos do português, sem nenhum caractere de outro alfabeto e sem trocar letras por números:\n\n${draft.content}`,
        draftSchema,
      ),
    );
    foreign = foreignIn(draft);
  }
  await log(c, "write", "ok", `"${draft.title}" — ${words(draft.content)} palavras${foreignRefetch ? (foreign.length ? ` | caracteres de outro idioma persistem (${foreign.join(" ")}): vai para revisão` : " | caracteres de outro idioma na 1ª versão, refeito") : ""}`);
  if (draft.blocks?.some((b) => b.type === "image")) {
    draft.content = await renderBlocks(c, draft.blocks);
  }
  return finishPost(c, draft, { subtopicId: sub.id, photoKeyword: draft.photoKeyword });
}

interface PostExtra {
  subtopicId?: string;
  sourceUrls?: string[];
  coverHint?: string;
  photoKeyword?: string;
  reviewReason?: string | undefined;
}

/** Steps 5 + 6 — SEO, salvar e publicar (comum aos dois modos). */
async function finishPost(c: Ctx, draft: Draft, extra: PostExtra) {
  const words = wordCount;
  const min = c.niche.min_words;
  const year = new Date().getFullYear();
  // Step 5 — SEO (só os metadados; o texto não é reescrito)
  const seoPrompt = `Você é especialista em SEO para blogs (${c.settings.language}, região ${c.settings.region}).
Crie os metadados do artigo abaixo, SEM reescrever o texto:
- O título, a meta descrição e as tags saem em português brasileiro, só com o alfabeto latino e os acentos do português — nunca use caracteres de outro alfabeto no meio do português (nada de coreano, chinês, japonês, cirílico etc., nem letra trocada por número).
- "title": título de cauda longa, de 40 a 65 caracteres, começando pela expressão que a pessoa digitaria no Google (dúvida concreta + recorte de público, situação, valor, prazo ou lugar). Mantenha o recorte específico do TÍTULO ATUAL; se ele já for específico, só ajuste tamanho e clareza. Proibido manchete vaga ("guia definitivo", "tudo sobre", "o que ninguém te conta") e dois assuntos unidos por "e".
- "meta_description": 140 a 160 caracteres, repetindo a dúvida principal e dizendo o que o leitor leva (cálculo, passo a passo, comparação, resposta direta). Sem "clique aqui".
- "slug": curto, minúsculo, com hífens, sem acentos.
- "tags": 3 a 6 tags curtas (1 a 3 palavras cada).
- Ano: estamos em ${year}; nunca use ano passado no título nem na meta descrição. Se precisar de ano, use ${year}.

TÍTULO ATUAL: ${draft.title}
RESUMO: ${draft.excerpt}
INÍCIO DO TEXTO:
${draft.content.slice(0, 3500)}`;
  const seo = await callGemini<{ title: string; meta_description: string; slug: string; tags: string[] }>(c.gemini, seoPrompt, {
    type: "object",
    properties: {
      title: { type: "string" },
      meta_description: { type: "string" },
      slug: { type: "string" },
      tags: { type: "array", items: { type: "string" } },
    },
    required: ["title", "meta_description", "slug", "tags"],
  });
  const chosen = draft.content;
  const { text: linked, removed } = await fixInternalLinks(c, chosen);
  let content = linked;
  if (c.niche.sensitive) {
    // Tema sensível: aviso padrão no fim do texto (editável em Configurações gerais).
    const disclaimer = c.settings.sensitive_disclaimer?.trim() || DEFAULT_SENSITIVE_DISCLAIMER;
    if (!content.includes(disclaimer)) content = `${content.trimEnd()}\n\n> **Aviso:** ${disclaimer}`;
  }
  await log(c, "seo", "ok", `slug: ${seo.slug} | tags: ${seo.tags.join(", ")}${removed ? ` | links internos inválidos removidos: ${removed}` : ""}`);

  // Step 6 — save / publish
  const safeTitle = titleYear(seo.title || draft.title, year);
  let slug = slugify(titleYear(seo.slug || seo.title || draft.title, year)) || slugify(safeTitle);
  const clash = must<{ slug: string }[]>(await c.db.from("posts").select("slug").like("slug", `${slug}%`));
  if (clash.some((x) => x.slug === slug)) slug = `${slug}-${clash.length + 1}`;
  // Portão de qualidade: com a revisão LIGADA no nicho, tudo espera aprovação. Com a revisão
  // DESLIGADA, texto curto, cópia e número fora da fonte viram aviso no log e o artigo vai ao ar;
  // só um texto claramente incompleto (menos de 40% do mínimo) continua barrado, porque aí a
  // geração falhou.
  const finalWords = words(content);
  const tooShort = finalWords < min * 0.8;
  const incomplete = finalWords < min * 0.4;
  // Rede de segurança do idioma: mesmo depois da retentativa, se título, resumo,
  // texto, meta descrição ou tags ainda trouxerem caracteres de outro alfabeto
  // (ex.: "set십"), o artigo NÃO publica — vai para revisão, com o motivo no aviso.
  const foreign = foreignChars([safeTitle, draft.excerpt, content, seo.meta_description, ...(seo.tags ?? [])].join("\n"));
  const foreignFound = foreignWords(content);
  const byline = c.author?.name ?? c.niche.author_name;
  const needsReview = c.niche.require_review || !!c.niche.sensitive || incomplete || foreign.length > 0;
  const avisos = [
    tooShort ? `texto curto (${finalWords} de ${min} palavras)` : "",
    extra.reviewReason ?? "",
    ...(mixedTitle(safeTitle) ? ["título com dois assuntos"] : []),
    ...(foreign.length
      ? [`caracteres de outro idioma: ${foreign.join(" ")}${foreignFound.length ? ` (ex.: "${foreignFound[0]}")` : ""}`]
      : []),
    ...depthIssues(content).map((x) => `estrutura: ${x}`),
  ].filter(Boolean).join("; ");
  const status = needsReview ? "pending" : "published";
  const post = must<{ id: string }>(
    await c.db
      .from("posts")
      .insert({
        niche_id: c.niche.id,
        subtopic_id: extra.subtopicId ?? null,
        title: safeTitle,
        slug,
        excerpt: draft.excerpt,
        content,
        meta_description: seo.meta_description,
        author_name: byline,
        ...(c.author ? { author_id: c.author.id } : {}),
        status,
        word_count: words(content),
        hero_facts: draft.facts ?? [],
        published_at: status === "published" ? new Date().toISOString() : null,
        ...(extra.sourceUrls ? { source_urls: extra.sourceUrls } : {}),
        ...(extra.coverHint ? { cover_hint: extra.coverHint.slice(0, 600) } : {}),
        ...(extra.photoKeyword ? { photo_keyword: extra.photoKeyword.slice(0, 80) } : {}),
      })
      .select("id")
      .single(),
  );
  // O post já está salvo: marca o tópico como usado AGORA, para uma falha nas tags não gerar post repetido.
  if (extra.subtopicId) await c.db.from("subtopics").update({ status: "used" }).eq("id", extra.subtopicId);
  try {
    const tagNames = [...new Set([...(c.niche.default_tags ?? []), ...seo.tags].map((t) => t.trim()).filter(Boolean))].slice(0, 8);
    if (tagNames.length) {
      const tagRows = tagNames.map((name) => ({ name, slug: slugify(name) })).filter((t) => t.slug);
      const tags = must<{ id: string }[]>(await c.db.from("tags").upsert(tagRows, { onConflict: "slug", ignoreDuplicates: false }).select("id"));
      const linked = await c.db.from("post_tags").insert(tags.map((t) => ({ post_id: post.id, tag_id: t.id })));
      if (linked.error) throw new Error(linked.error.message);
    }
  } catch (e) {
    await log(c, "tags", "error", `Post salvo, mas as tags falharam: ${e instanceof Error ? e.message : String(e)}`);
  }
  await log(
    c,
    "publish",
    "ok",
    status === "published"
      ? `Publicado: /post/${slug}${avisos ? ` | avisos: ${avisos}` : ""}`
      : `Aguardando revisão: ${slug}${c.niche.sensitive ? " — tema sensível (revisão obrigatória)" : ""}${incomplete ? ` — texto incompleto (${finalWords} de ${min} palavras)` : ""}${avisos ? ` — ${avisos}` : ""}`,
  );
  return { id: post.id, slug, status };
}

const DEFAULT_SENSITIVE_DISCLAIMER = "Este conteúdo tem caráter informativo e não substitui a orientação de um profissional qualificado.";

/** Fuso válido (nome IANA, ex.: America/Sao_Paulo); qualquer coisa inválida vira UTC. */
export function validTimeZone(tz?: string | null): string {
  const t = (tz ?? "").trim() || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: t });
    return t;
  } catch {
    return "UTC";
  }
}

/** Diferença (ms) entre a hora local do fuso e o UTC em um instante. */
function tzOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - Math.floor(date.getTime() / 1000) * 1000;
}

/** Próxima publicação: daqui a `interval_days` dias, às `publish_hour` horas NO FUSO informado (padrão UTC). */
export function nextRun(n: PipelineNiche, from = new Date(), timeZone = "UTC") {
  const tz = validTimeZone(timeZone);
  if (tz === "UTC") {
    const d = new Date(from);
    d.setUTCDate(d.getUTCDate() + n.interval_days);
    d.setUTCHours(n.publish_hour, 0, 0, 0);
    return d.toISOString();
  }
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(from);
  const num = (type: string) => Number(day.find((p) => p.type === type)?.value);
  // "dia local + intervalo, às N horas locais" lido como se fosse UTC; depois corrigido pelo deslocamento do fuso
  const wall = Date.UTC(num("year"), num("month") - 1, num("day") + n.interval_days, n.publish_hour, 0, 0);
  let ts = wall - tzOffsetMs(new Date(wall), tz);
  ts = wall - tzOffsetMs(new Date(ts), tz); // 2ª passada: acerta mudança de horário de verão
  return new Date(ts).toISOString();
}

/** Próximo tópico: o mais antigo pendente; sem nenhum, usa uma ideia pendente (ou gera 5 ideias novas) e a destrincha em 5 tópicos. */
async function nextSubtopic(c: Ctx) {
  let sub = must<{ id: string; title: string; angle: string }[]>(
    await c.db.from("subtopics").select("id,title,angle").eq("niche_id", c.niche.id).eq("status", "new").order("created_at").limit(1),
  )[0];
  if (!sub) {
    let idea = must<{ id: string; title: string; summary: string }[]>(
      await c.db.from("ideas").select("id,title,summary").eq("niche_id", c.niche.id).eq("status", "new").order("created_at").limit(1),
    )[0];
    if (!idea) idea = (await brainstorm(c))[0] as { id: string; title: string; summary: string };
    if (!idea) throw new Error("A IA não gerou ideias novas.");
    sub = (await expandIdea(c, idea))[0];
  }
  if (!sub) throw new Error("A IA não gerou tópicos.");
  return sub;
}

/** Full automatic cycle for one niche. */
export async function runNiche(c: Ctx) {
  if (c.niche.source_mode) return runFromSources(c);
  for (let i = 0; i < 10; i++) {
    const sub = await nextSubtopic(c);
    // Se uma execução anterior caiu depois de salvar o post, o tópico já tem post: só marca como usado e segue.
    const already = must<{ id: string }[]>(await c.db.from("posts").select("id").eq("subtopic_id", sub.id).limit(1));
    if (!already.length) return writeAndPublish(c, sub);
    await c.db.from("subtopics").update({ status: "used" }).eq("id", sub.id);
  }
  throw new Error("Os tópicos pendentes já tinham post; tentará de novo na próxima rodada.");
}

// ======================================================================= Modo "Fontes de referência"

export interface SourceItem {
  id: string;
  url: string;
  title: string;
  text: string;
  image_alt?: string;
}

/** Não há página nova nas fontes: não é falha (o robô só tenta de novo mais tarde). */
export class NothingNewError extends Error {}

const normWords = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Palavras com a grafia original (para saber o que é nome próprio e o que é frase comum). */
const casedWords = (s: string) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9]+/)
    .filter(Boolean);

/**
 * Trechos de `n` palavras seguidas do texto novo que são idênticos a algum texto original.
 * Nomes próprios não contam: "Might Guy abre o oitavo portão" é o nome do personagem e o fato,
 * não cópia. Só marcamos o trecho quando quase todas as palavras são comuns no original.
 */
export function copiedPhrases(written: string, originals: string[], n = 6): string[] {
  const grams = new Map<string, number>(); // trecho → quantas palavras eram comuns (minúsculas) no original
  for (const o of originals) {
    const w = normWords(o);
    const c = casedWords(o);
    for (let i = 0; i + n <= w.length; i++) {
      const g = w.slice(i, i + n).join(" ");
      const common = c.slice(i, i + n).filter((x) => x === x.toLowerCase()).length;
      if (common > (grams.get(g) ?? 0)) grams.set(g, common);
    }
  }
  const w = normWords(written);
  const out: string[] = [];
  for (let i = 0; i + n <= w.length; i++) {
    const g = w.slice(i, i + n).join(" ");
    if ((grams.get(g) ?? 0) >= n - 1) {
      out.push(g);
      i += n - 1;
    }
  }
  return out;
}

/** Números do texto novo que não aparecem em nenhum original (possíveis dados inventados). Ignora 0–10. */
export function inventedNumbers(written: string, originals: string[]): string[] {
  const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/[.,](?=\d{3}\b)/g, ""));
  const known = new Set(originals.flatMap(nums));
  return [...new Set(nums(written))].filter((x) => !known.has(x) && !(Number(x.replace(",", ".")) <= 10));
}

export function sourcePrompt(
  c: Ctx,
  items: SourceItem[],
  structure: string,
  feedback = "",
  existing: { title: string; slug: string }[] = [],
) {
  const byline = c.author?.name ?? c.niche.author_name;
  return `${context(c)}

Você é jornalista de SEO e redator profissional sênior. Receberá de 1 a ${items.length} textos de referência coletados da web.
O TEXTO [1] manda: o assunto, o ângulo, o título, o personagem e a imagem de capa vêm dele. Informe em "used_sources" o número do TEXTO [1] e, no máximo, de mais um texto — e só se ele responder à MESMA pergunta do TEXTO [1] (mesmo personagem, mesmo episódio/arco, mesmo golpe). Assunto vizinho não serve: "ordem dos filmes" e "segredos do Sharingan" são dois artigos diferentes. Na dúvida, use apenas o TEXTO [1] e escreva o artigo só com ele. Um artigo com dois assuntos no título é pior que um artigo de uma fonte só.
Depois escreva um artigo NOVO, 100% original, em ${c.settings.language}, com no mínimo ${c.niche.min_words} palavras, assinado por ${byline}.

Estrutura obrigatória:
${structure}

${NARRATIVE_RULES}

${LANGUAGE_RULES}

${yearAndImageRules()}

Diretrizes estritas:
1. Mantenha os fatos técnicos, dados reais e conceitos centrais dos textos escolhidos.
2. Proibido inventar dados. Números, estatísticas, preços, datas e nomes próprios DEVEM ser mantidos exatamente iguais aos do texto original. Altere apenas a estrutura textual ao redor deles. Não acrescente números, estudos ou citações que não estejam nos textos.
3. Se os textos discordarem, apresente as duas versões; nunca resolva a diferença inventando.
4. Mude completamente a estrutura dos parágrafos, o tom de voz, a introdução e a conclusão. Reescreva de memória: leia os textos, feche-os e escreva com suas próprias palavras, como se explicasse o assunto a um amigo. Nenhuma sequência de 4 palavras seguidas pode ser igual ao original. Não reaproveite frases de transição, comparações nem o ritmo das frases originais. Se o material for curto, aprofunde com análise, contexto e explicações do próprio tema — nunca encha o texto repetindo o original.
4b. Idioma das fontes: os textos de referência podem estar em inglês (ou em outro idioma). Leia e entenda no original e escreva TODO o artigo em ${c.settings.language}, traduzindo explicações, seções e exemplos. Mantenha no original somente nomes próprios, títulos de obras, golpes e termos consagrados quando forem conhecidos assim no Brasil (ex.: "Sharingan", "Rasengan", "The Last"). Datas, preços e unidades seguem o formato do idioma do site. O título, o resumo e as tags também saem em ${c.settings.language}.
5. Crie um título novo e chamativo, diferente dos originais. O título (e o H1 do site) precisa nomear o personagem ou o tema central do TEXTO [1], para que a capa mostre exatamente quem o artigo discute. Um assunto por título: nunca junte dois temas com "e" ("ordem dos filmes e segredos do Sharingan" vira dois artigos, não um). Se o TEXTO [1] misturar dois assuntos, escolha o que o título dele destaca e ignore o outro.
5b. Gancho entre seções: se, dentro do assunto, o texto mudar de foco (do filme para o poder, do personagem para o arco), a primeira frase da seção nova precisa explicar por que aquilo se liga ao que veio antes ("é justamente por isso que...", "nesse ponto entra...", "volte um passo e..."). Se não houver como ligar, corte a seção: duas metades sem ponte são dois artigos colados.
6. O artigo é uma lista de BLOCOS em "blocks" ("h2", "h3", "p" em "text", "ul"/"ol" em "items", "quote" em "text", "table" em "rows" com a primeira linha de cabeçalho e "image" com "keyword" em inglês, "alt" e "caption"); sem o título (H1); só Markdown em linha; sem quebras de linha dentro de um bloco.
7. "excerpt": 1 a 2 frases (até 200 caracteres).
8. "photo_keyword": 1 a 3 palavras em INGLÊS para buscar a foto de capa que combine com o tema, SEM texto, letras, placas, cartazes, calendários, documentos legíveis, telas com texto ou moeda estrangeira; prefira ambientes, objetos e pessoas sem palavras.
9. "cover_description": descrição em INGLÊS (até 60 palavras) de uma capa NOVA inspirada no tema${items.some((i) => i.image_alt) ? " e na descrição da imagem original" : ""}; sem texto, logotipos, marcas ou pessoas reais.
10. "related_topics": até 5 temas relacionados citados nos textos, para artigos futuros.
11. Use de 6 a 8 seções h2 no total (a estrutura acima já soma as fixas). Cada subtítulo deve parecer uma pergunta ou afirmação específica que alguém pesquisaria (ex.: "Em qual episódio...", "Quem é mais forte...", "Vale a pena assistir..."). Proibido títulos genéricos como "Introdução", "Conclusão", "O que ninguém te conta", "Saiba mais" e "Considerações finais".
12. Inclua pelo menos uma lista OU uma tabela. Quando comparar 3 ou mais personagens, jutsus, arcos ou obras, use uma tabela.
13. Inclua de 3 a 5 links internos distribuídos ao longo do texto (não só no fim), no formato [texto](/post/slug), usando SOMENTE os artigos listados abaixo; a âncora descreve o destino, nunca "clique aqui". Nunca invente slug.
14. No último bloco h2, feche com um link para a página do assunto: [todos os artigos sobre ${c.niche.name}](/nicho/${c.niche.slug}).${feedback}
15. "facts": os 3 dados da abertura (a faixa da head): "value" (número curto), "label" (até 70 caracteres explicando) e "source" (órgão e ano). Use SOMENTE números que já aparecem no artigo e que venham dos textos de referência; nunca invente estatística nem fonte.

Artigos já publicados neste blog (para os links internos):
${existing.map((r) => `- ${r.title} → /post/${r.slug}`).join("\n") || "(nenhum ainda)"}

${items
  .map((it, i) => `===== TEXTO [${i + 1}] — ${it.title}${it.image_alt ? `\n(Imagem original: ${it.image_alt})` : ""}\n${it.text.slice(0, 12000)}`)
  .join("\n\n")}`;
}

const sourceSchema = {
  type: "object",
  properties: {
    used_sources: { type: "array", items: { type: "integer" } },
    title: { type: "string" },
    excerpt: { type: "string" },
    blocks: blocksSchema,
    photo_keyword: { type: "string" },
    cover_description: { type: "string" },
    related_topics: { type: "array", items: { type: "string" } },
    facts: factsSchema,
  },
  required: ["used_sources", "title", "excerpt", "blocks", "facts"],
};

interface SourceDraft extends RawDraft {
  used_sources: number[];
  photo_keyword?: string;
  cover_description?: string;
  related_topics?: string[];
}

/** Ciclo do modo fontes: páginas novas → reescrita → checagens → SEO → publicação. */
export async function runFromSources(c: Ctx) {
  if (!c.fetchSources) throw new Error("O modo Fontes de referência só roda pelo robô automático (GitHub Actions), que consegue ler outros sites.");
  if (c.author === undefined) c.author = await resolveAuthor(c);
  const items = await c.fetchSources(c);
  if (!items.length) throw new NothingNewError("Nenhuma página nova nas fontes deste nicho.");
  const structure = c.niche.post_structure?.trim() || c.settings.post_structure;
  // Links internos: o robô precisa saber o que já existe para citar artigos irmãos no corpo do texto.
  const existing = must<{ title: string; slug: string }[]>(
    await c.db.from("posts").select("title,slug").eq("status", "published").order("published_at", { ascending: false }).limit(20),
  );
  const ask = async (feedback = "") => {
    const r = await callGemini<SourceDraft>(c.gemini, sourcePrompt(c, items, structure, feedback, existing), sourceSchema);
    const content = blocksToMarkdown(r.blocks ?? []);
    if (!content) throw new TransientError("O Gemini não devolveu o texto do artigo.");
    // No máximo duas fontes: o texto 1 manda, e a segunda só entra se for o mesmo assunto. Com três,
    // o modelo juntava dois temas no título ("ordem dos filmes" + "segredos do Sharingan").
    const idx = [...new Set((r.used_sources ?? []).map((n) => n - 1).filter((n) => n >= 0 && n < items.length))].slice(0, 2);
    const used = (idx.length ? idx : [0]).map((i) => items[i]).filter((x): x is SourceItem => !!x);
    return {
      r,
      content,
      used,
      copied: copiedPhrases(content, used.map((u) => u.text)),
      foreign: foreignChars(`${r.title}\n${r.excerpt}\n${content}`),
      foreignWordsFound: foreignWords(content),
    };
  };
  // Até 3 tentativas: o modelo varia muito de uma chamada para outra. Fica a versão que menos
  // se parece com o original. Nomes próprios e fatos com nome não contam como cópia; quando a
  // sobreposição ainda é grande, o artigo vai para revisão.
  const tooSimilar = (x: { copied: string[]; content: string }) => {
    const copiedWords = x.copied.join(" ").split(/\s+/).filter(Boolean).length;
    const total = x.content.split(/\s+/).filter(Boolean).length;
    return copiedWords / Math.max(1, total) > 0.06;
  };
  const tooShort = (x: { content: string }) => wordCount(x.content) < c.niche.min_words * 0.8;
  // Título com dois assuntos é o defeito mais visível do robô: o texto vira dois artigos colados.
  // A versão é refeita; se o modelo insistir, o artigo é publicado com aviso (revisão do nicho manda).
  const mixed = (x: { r: SourceDraft }) => mixedTitle(x.r.title ?? "");
  const hasForeign = (x: { foreign: string[] }) => x.foreign.length > 0;
  const ready = (x: { copied: string[]; content: string; r: SourceDraft; foreign: string[] }) =>
    !tooSimilar(x) && !tooShort(x) && !mixed(x) && !hasForeign(x);
  // Entre versões imperfeitas, fica a que não copia; depois a de um assunto só; depois a mais completa.
  // Versão com caracteres de outro idioma perde feio: se nenhuma versão ficar limpa, a rede de
  // segurança de finishPost manda o artigo para revisão em vez de publicar com o erro.
  const score = (x: { copied: string[]; content: string; r: SourceDraft; foreign: string[] }) =>
    (tooSimilar(x) ? 0 : 1_000_000) + (mixed(x) ? -500_000 : 0) + (hasForeign(x) ? -1_000_000 : 0) + wordCount(x.content);
  let out = await ask();
  for (let attempt = 2; attempt <= 3 && !ready(out); attempt++) {
    const notes: string[] = [];
    if (tooSimilar(out)) notes.push(`a versão anterior copiou ${out.copied.length} trechos do original (${out.copied.slice(0, 6).map((x) => `"${x}"`).join("; ")}); reescreva do zero, com outras frases e outra ordem`);
    if (tooShort(out)) notes.push(`o texto ficou com ${wordCount(out.content)} palavras e o mínimo é ${c.niche.min_words}: aprofunde cada seção com análise, contexto, comparações e perguntas frequentes`);
    if (mixed(out)) notes.push(`o título "${out.r.title}" junta dois assuntos; escolha um só, tire o outro do título e das seções, e no lugar dele aprofunde o assunto principal`);
    if (hasForeign(out)) notes.push(`a versão anterior continha caracteres de outro idioma no meio do português (${out.foreignWordsFound.length ? `ex.: "${out.foreignWordsFound[0]}"` : `caracteres: ${out.foreign.join(" ")}`}); reescreva tudo em português brasileiro, só com o alfabeto latino e os acentos do português, sem nenhum caractere de outro alfabeto e sem trocar letras por números`);
    const next = await ask(`\n\nATENÇÃO: ${notes.join(". ")}.`);
    if (score(next) > score(out)) out = next;
    if (ready(out)) break;
  }
  const reasons: string[] = [];
  if (tooSimilar(out)) reasons.push(`${out.copied.length} trechos iguais ao original`);
  if (mixed(out)) reasons.push(`título com dois assuntos ("${out.r.title}")`);
  if (hasForeign(out)) reasons.push(`caracteres de outro idioma: ${out.foreign.join(" ")}${out.foreignWordsFound.length ? ` (ex.: "${out.foreignWordsFound[0]}")` : ""}`);
  // A estrutura da casa também é referência: "30 segundos" no subtítulo não é dado inventado.
  const invented = inventedNumbers(out.content, [...out.used.map((u) => u.text), structure]);
  if (invented.length) reasons.push(`números que não estão nas fontes: ${invented.slice(0, 5).join(", ")}`);
  let content = out.content;
  if (out.r.blocks?.some((b) => b.type === "image")) content = await renderBlocks(c, out.r.blocks);
  if (c.niche.cite_sources !== false) {
    content += `\n\n**Fontes consultadas:** ${out.used.map((u) => `[${(u.title || u.url).replace(/[[\]]/g, "")}](${u.url})`).join(" · ")}`;
  }
  await log(
    c,
    "write",
    "ok",
    `"${out.r.title}" — ${wordCount(content)} palavras, a partir de ${out.used.length} fonte(s)${reasons.length ? ` | revisão: ${reasons.join("; ")}` : ""}${out.r.related_topics?.length ? ` | temas relacionados: ${out.r.related_topics.join(", ")}` : ""}`,
  );
  const r = await finishPost(c, { title: out.r.title, excerpt: out.r.excerpt, content, facts: normalizeFacts(out.r.facts, content) }, {
    sourceUrls: out.used.map((u) => u.url),
    coverHint: out.r.cover_description ?? "",
    photoKeyword: out.r.photo_keyword ?? "",
    reviewReason: reasons.join("; ") || undefined,
  });
  for (const u of out.used) await c.db.from("source_items").update({ status: "used", post_id: r.id }).eq("id", u.id);
  return r;
}

/** Sorteio ponderado do perfil; `fixo` devolve null para manter a assinatura do nicho. Usado por `resolveAuthor`. */
export function pickAuthor<T extends { id: string; weight?: number; active?: boolean }>(
  candidates: T[], mode: "fixo" | "rodar", recentAuthorIds: (string | null)[], rng: () => number = Math.random,
): T | null {
  if (mode === "fixo") return null;
  const eligible = candidates.filter((a) => a.active !== false && Number.isFinite(a.weight ?? 1) && (a.weight ?? 1) > 0);
  const pool = eligible.length > 1 ? eligible.filter((a) => a.id !== recentAuthorIds[0]) : eligible;
  if (!pool.length) return null;
  const total = pool.reduce((sum, a) => sum + (a.weight ?? 1), 0);
  let ticket = Math.min(1 - Number.EPSILON, Math.max(0, rng())) * total;
  for (const a of pool) {
    ticket -= a.weight ?? 1;
    if (ticket < 0) return a;
  }
  return pool[pool.length - 1] ?? null;
}

/**
 * Escolhe o perfil que assina a próxima publicação (modo "rodar"). Os pesos vêm de
 * `niche_authors`; o autor do último post do nicho não repete enquanto houver outra opção.
 * Devolve null no modo "fixo" ou quando não existe perfil ativo — aí vale a assinatura do nicho.
 * Perfil é opcional: se a consulta falhar, o artigo sai com o autor do nicho em vez de não sair.
 */
export async function resolveAuthor(c: Ctx, rng: () => number = Math.random): Promise<{ id: string; name: string } | null> {
  if ((c.niche.author_mode ?? "fixo") !== "rodar") return null;
  try {
    const links = must<{ author_id: string; weight: number }[]>(
      await c.db.from("niche_authors").select("author_id,weight").eq("niche_id", c.niche.id),
    );
    const ids = [...new Set(links.map((l) => l.author_id))];
    if (!ids.length) return null;
    const profiles = must<{ id: string; name: string; active: boolean }[]>(
      await c.db.from("authors").select("id,name,active").in("id", ids),
    );
    const byId = new Map(profiles.map((a) => [a.id, a]));
    const candidates: { id: string; name: string; weight: number; active: boolean }[] = [];
    for (const l of links) {
      const a = byId.get(l.author_id);
      if (!a || a.active === false || !a.name) continue;
      candidates.push({ id: a.id, name: a.name, weight: l.weight, active: true });
    }
    if (!candidates.length) return null;
    const recent = must<{ author_id: string | null }[]>(
      await c.db.from("posts").select("author_id").eq("niche_id", c.niche.id).not("author_id", "is", null).order("created_at", { ascending: false }).limit(1),
    );
    const picked = pickAuthor(candidates, "rodar", [recent[0]?.author_id ?? null], rng);
    return picked ? { id: picked.id, name: picked.name } : null;
  } catch (e) {
    console.warn(`  rodízio de autores indisponível: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

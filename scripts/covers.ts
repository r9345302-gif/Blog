/**
 * Capas ilustradas dos artigos. Só roda no robô (Node) — nunca no navegador.
 *
 * Com a chave da Cloudflare salva no banco (Configurações gerais → Capas ilustradas, tabela
 * secret_settings; secrets do GitHub só como fallback), o robô gera a capa
 * no Workers AI (FLUX.1 schnell, plano gratuito) sempre no estilo fixo do Pauta, recorta para 16:9,
 * envia ao Storage público "post-images" e grava capa, miniatura, alt e crédito "Ilustração: Pauta".
 * Se a Cloudflare não estiver configurada, falhar, estourar a cota ou devolver imagem inválida, a
 * capa cai para uma foto do Pexels (quando há chave) e o artigo publica normalmente: imagem nunca
 * bloqueia publicação. O fallback do Pexels é permanente e necessário — a troca automática abaixo
 * não o remove. Nas rodadas seguintes, a manutenção tenta substituir a foto do Pexels pela
 * ilustração (dentro dos mesmos tetos); se falhar de novo, a foto fica e tenta-se outro dia.
 * Sem os secrets da Cloudflare, o comportamento anterior é preservado
 * (Gemini/Pollinations conforme IMAGE_PROVIDER, Pexels nos nichos de banco gratuito).
 */
import { callGemini, QuotaError, type AiTelemetryEvent } from "../src/lib/pipeline-core.ts";

let coverTelemetry: ((e: AiTelemetryEvent & { neuronsEstimate?: number | null }) => void) | null = null;
/** Telemetria de IA das capas (Fase 1): o robô registra; testes/sem registro = sem efeito. */
export function setCoverTelemetry(fn: typeof coverTelemetry) { coverTelemetry = fn; }
function emitCover(e: AiTelemetryEvent & { neuronsEstimate?: number | null }) { try { coverTelemetry?.(e); } catch { /* nunca derruba a capa */ } }
import { searchPexels } from "./stock-photos.ts";

type DB = any;

const BUCKET = "post-images";
const BACKFILL_DAYS = 60; // só artigos recentes ganham capa retroativa
const MIN = 60_000;

export interface CoverOptions {
  db: DB;
  apiKey: string;
  textModel: string;
  imageModel: string;
  settings: { language?: string; cover_images?: boolean; cover_style?: string } | null;
  maxPerRun: number;
  maxPerDay: number;
  hasTime: () => boolean;
  /** Ambiente (secrets). Padrão: process.env. Injetável nos testes. */
  env?: Record<string, string | undefined>;
  /** fetch injetável nos testes (Cloudflare/Pexels mockados, sem rede). */
  fetchImpl?: typeof fetch;
  /** Chave do Pexels para o fallback quando a ilustração falha. */
  pexelsKey?: string | null;
  /** Account ID + token da Cloudflare salvos no banco (secret_settings). Vencem os secrets do ambiente. */
  cloudflare?: { accountId?: string | null; token?: string | null } | null;
  /** Manutenção: troca capas do Pexels já existentes pela ilustração padrão (sem fallback). */
  replacePexels?: boolean;
  /** Conferência visual pós-geração injetável nos testes: true = tem texto/letra/número. */
  checkCoverText?: (img: { data: Buffer; mime: string }) => Promise<boolean | null>;
}

interface Img {
  data: Buffer;
  type: string;
  ext: string;
}

/** Uma chamada ao modelo de imagem do Gemini; devolve os bytes da primeira imagem da resposta. */
async function generateImage(apiKey: string, model: string, prompt: string, withAspect = true, attempt = 1): Promise<{ data: Buffer; mime: string }> {
  const started = Date.now();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"], ...(withAspect ? { imageConfig: { aspectRatio: "16:9" } } : {}) },
  };
  let res: Response;
  let text: string;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    text = await res.text();
  } catch (e) {
    if (attempt < 2) return generateImage(apiKey, model, prompt, withAspect, attempt + 1);
    throw new Error(`Falha de rede ou tempo esgotado ao gerar a imagem: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (res.status === 429) {
    const hint = /limit"?\s*:\s*0|free.?tier/i.test(text) ? " A API de imagens do Gemini exige plano pago (faturamento ativado no projeto da chave)." : "";
    emitCover({ provider: "gemini", model, task: "capa", status: "quota", latencyMs: Date.now() - started, error: "429 imagem" }); throw new QuotaError(`Gemini: limite de uso atingido (429) na geração de imagem.${hint} ${text.slice(0, 200)}`);
  }
  if (res.status === 400 && withAspect) return generateImage(apiKey, model, prompt, false, attempt); // modelo sem imageConfig
  if (res.status >= 500 && attempt < 2) return generateImage(apiKey, model, prompt, withAspect, attempt + 1);
  if (!res.ok) throw new Error(`Gemini (imagem) respondeu ${res.status}: ${text.slice(0, 300)}`);
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("O Gemini devolveu uma resposta ilegível ao gerar a imagem.");
  }
  const parts: any[] = json?.candidates?.[0]?.content?.parts ?? [];
  const part = parts.find((p) => p?.inlineData?.data);
  if (!part) {
    const why = json?.candidates?.[0]?.finishReason ?? json?.promptFeedback?.blockReason ?? "sem motivo informado";
    throw new Error(`O Gemini não devolveu imagem (${why}).`);
  }
  emitCover({ provider: "gemini", model, task: "capa", status: "ok", latencyMs: Date.now() - started }); return { data: Buffer.from(part.inlineData.data, "base64"), mime: part.inlineData.mimeType || "image/png" };
}

/**
 * Estilo fixo das capas ilustradas do Pauta (o mesmo da ilustração de carteira aprovada pelo dono):
 * editorial flat, laranja queimado, creme e verde-azulado escuro, contorno preto grosso, grão sutil.
 * Fica no código, não na configuração, para toda capa nova sair com a mesma cara.
 */
export const PAUTA_COVER_STYLE =
  "flat editorial illustration, burnt orange background, cream and deep teal shapes, thick black outlines, " +
  "flat colors, subtle grain texture, small sparkle accents, dotted pattern detail, clean centered composition";

/**
 * Cena segura: objeto que normalmente carrega escrita (prédio de banco, placa, livro, tela,
 * calendário, documento, cartão, calculadora, moeda com símbolo) faz o modelo inventar letreiro
 * errado — foi assim que nasceram "BAANK" com "$" (consignado, 29/12) e "SALK MAW" (guia).
 * A troca é determinística, antes do prompt: a cena vira objeto simples de superfície lisa.
 */
const CENA_RISCO: [RegExp, string][] = [
  [/\bbank building\b|\bbank facade\b|\bbuilding facade\b|\bstorefront\b|\bshop front\b/gi, "a cozy home desk"],
  [/\bbank\b/gi, "a cozy home desk"],
  [/\bdollar signs?\b|\bcurrency symbols?\b|\bcoins? with symbols?\b/gi, "plain blank coins"],
  [/\bsignage\b|\bsigns?\b|\bbillboards?\b|\bposters?\b|\bbanners?\b|\bplacards?\b/gi, "a plain blank wall"],
  [/\bcalendars?\b|\bplanners?\b|\bagendas?\b/gi, "a plain blank sheet of paper"],
  [/\bbooks?\b|\bnotebooks?\b|\bnewspapers?\b|\bmagazines?\b|\bdocuments?\b|\bcontracts?\b|\binvoices?\b|\breceipts?\b|\bletters?\b/gi, "a plain blank sheet of paper"],
  [/\bsmartphone screens?\b|\bphone screens?\b|\bcomputer screens?\b|\bscreens?\b|\bapp interfaces?\b|\bwebsites?\b/gi, "a plain blank rounded rectangle"],
  [/\bcredit cards?\b|\bdebit cards?\b|\bbank cards?\b|\bcards?\b/gi, "a plain wallet"],
  [/\bcalculators?\b/gi, "a glass jar with plain blank coins"],
  [/\bprice tags?\b|\btags?\b|\blabels?\b/gi, "a plain ribbon"],
  [/\bcharts? with labels?\b|\bgraphs? with labels?\b/gi, "a simple rising shape"],
  [/\bclocks? with numbers?\b/gi, "a plain round clock with simple hands and no numbers"],
  // Assunto pode cair no título em português quando não há cover_hint/photo_keyword.
  [/\bprédio do banco\b|\bfachada\b|\bbanco\b/gi, "a cozy home desk"],
  [/\bplacas?\b|\bcartazes?\b|\bletreiros?\b/gi, "a plain blank wall"],
  [/\bcalendários?\b|\blivros?\b|\bdocumentos?\b|\bcontratos?\b|\bfaturas?\b|\bboletos?\b/gi, "a plain blank sheet of paper"],
  [/\btelas?\b|\bcelular\b|\bcomputador\b/gi, "a plain blank rounded rectangle"],
  [/\bcartões?\b|\bcartão\b/gi, "a plain wallet"],
  [/\bcalculadoras?\b/gi, "a glass jar with plain blank coins"],
];

export function cenaSeguraCapa(subject: string): string {
  let clean = String(subject ?? "")
    .replace(/["“”«»][^"“”«»]{1,80}["“”«»]/g, " ") // texto citado no assunto vira letreiro
    .replace(/[$€£¥%]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [re, troca] of CENA_RISCO) clean = clean.replace(re, troca);
  clean = clean.replace(/\s+/g, " ").replace(/\s+([,.;])/g, "$1").trim().slice(0, 600);
  return clean || "a wallet, plain blank coins and a small potted plant on a cozy desk at home";
}

/** Prompt final da capa ilustrada: cena segura + estilo fixo. Anti-texto repetido e explícito:
 * pedido único no fim não segurava o modelo quando a cena tinha superfície de escrita. */
export function buildIllustratedCoverPrompt(subject: string): string {
  const clean = cenaSeguraCapa(subject);
  return (
    `Blog cover illustration about: ${clean}. Style: ${PAUTA_COVER_STYLE}. ` +
    "Wide horizontal 16:9 composition, main subject centered, safe margins on all sides, " +
    "crisp clean vector shapes, sharp outlines, high detail, simple uncluttered scene. " +
    "Absolutely no writing of any kind anywhere in the image: no text, no letters, no alphabet, " +
    "no words, no numbers, no digits, no symbols, no currency signs, no logos, no signage, " +
    "no labels, no captions, no typography and no pseudo-text scribbles. Every surface is " +
    "completely blank and plain. No building facades, no signs, no books, no documents, " +
    "no calendars, no screens and no cards. No watermark, no real people, no celebrities."
  ).slice(0, 2000);
}

export interface CloudflareConfig { accountId: string; token: string }

/**
 * Credenciais da Cloudflare. Caminho principal: banco (secret_settings, salvo pelo painel admin,
 * igual Pexels/Unsplash). Fallback opcional: secrets do ambiente (CLOUDFLARE_ACCOUNT_ID +
 * CLOUDFLARE_API_TOKEN, alias antigo CLOUDFLARE_AI_TOKEN). Só vale par completo da mesma origem,
 * para nunca misturar Account ID de uma conta com token de outra.
 */
export function cloudflareConfig(
  env: Record<string, string | undefined> = process.env,
  fromDb?: { accountId?: string | null; token?: string | null } | null,
): CloudflareConfig | null {
  const dbAccountId = (fromDb?.accountId || "").trim();
  const dbToken = (fromDb?.token || "").trim();
  if (dbAccountId && dbToken) return { accountId: dbAccountId, token: dbToken };
  const accountId = (env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const token = (env.CLOUDFLARE_API_TOKEN || env.CLOUDFLARE_AI_TOKEN || "").trim();
  return accountId && token ? { accountId, token } : null;
}

/** Remove credenciais de uma mensagem antes de logar/gravar (a chave nunca vai para log nem banco de runs). */
export function redactSecrets(text: string, secrets: (string | null | undefined)[]): string {
  let out = String(text ?? "");
  for (const secret of secrets) {
    const v = (secret || "").trim();
    if (v.length >= 6) out = out.split(v).join("[oculto]");
  }
  return out;
}

/**
 * Geradores de capa:
 *  - cloudflare: Workers AI, FLUX.1 schnell. Chave no banco (painel) ou, como fallback, secrets;
 *    o plano gratuito dá 10.000 neurons/dia (dezenas de capas por dia, muito acima do ritmo do blog).
 *  - pollinations: sem chave, mas serviço comunitário sem garantia.
 *  - gemini: modelo de imagem do Gemini (pago).
 * IMAGE_PROVIDER força a escolha; sem forçar, Cloudflare configurada vence, senão o comportamento antigo.
 */
export function imageProvider(
  env: Record<string, string | undefined> = process.env,
  fromDb?: { accountId?: string | null; token?: string | null } | null,
): "gemini" | "cloudflare" | "pollinations" {
  const p = (env.IMAGE_PROVIDER || "").trim().toLowerCase();
  if (p === "gemini" || p === "cloudflare" || p === "pollinations") return p;
  return cloudflareConfig(env, fromDb) ? "cloudflare" : "gemini";
}

/** Dimensões lidas do cabeçalho (JPEG/PNG/WebP), sem depender do sharp. Null se não reconhecer. */
export function imageDimensions(data: Buffer): { width: number; height: number } | null {
  if (data.length >= 24 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  }
  if (data.length >= 4 && data[0] === 0xff && data[1] === 0xd8) {
    let i = 2;
    while (i + 9 < data.length) {
      if (data[i] !== 0xff) return null;
      const marker = data[i + 1]!;
      const len = data.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: data.readUInt16BE(i + 5), width: data.readUInt16BE(i + 7) };
      }
      if (len < 2) return null;
      i += 2 + len;
    }
    return null;
  }
  if (data.length >= 30 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") {
    const kind = data.toString("ascii", 12, 16);
    if (kind === "VP8X") {
      return { width: 1 + (data[24]! | (data[25]! << 8) | (data[26]! << 16)), height: 1 + (data[27]! | (data[28]! << 8) | (data[29]! << 16)) };
    }
    if (kind === "VP8L" && data.length >= 25) {
      const b = data.readUInt32LE(21);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
    }
    if (kind === "VP8 " && data.length >= 30) {
      return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
    }
  }
  return null;
}

/**
 * Valida a imagem gerada antes de subir: precisa ser JPEG/PNG/WebP de verdade (magic bytes),
 * ter tamanho mínimo e dimensões mínimas. Resposta de erro disfarçada (JSON/HTML em base64) é recusada.
 */
export function validateGeneratedImage(data: Buffer, mime = ""): { mime: string; width: number; height: number } {
  if (!data || data.length < 8_000) throw new Error(`imagem gerada pequena demais (${data?.length ?? 0} bytes)`);
  const dims = imageDimensions(data);
  if (!dims) throw new Error("imagem gerada não é JPEG, PNG ou WebP válido");
  if (dims.width < 512 || dims.height < 288) throw new Error(`imagem gerada pequena demais (${dims.width}x${dims.height})`);
  const detected =
    data[0] === 0xff && data[1] === 0xd8 ? "image/jpeg" : data[0] === 0x89 ? "image/png" : "image/webp";
  if (mime && mime.split(";")[0]!.trim() !== detected) {
    // O tipo declarado mente: vale o conteúdo, mas fica registrado no erro se for algo estranho.
    if (!/^image\/(jpeg|png|webp)$/.test(mime.split(";")[0]!.trim())) throw new Error(`tipo de imagem inesperado: ${mime}`);
  }
  return { mime: detected, width: dims.width, height: dims.height };
}

export async function generateCloudflare(
  prompt: string,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
  fromDb?: { accountId?: string | null; token?: string | null } | null,
): Promise<{ data: Buffer; mime: string }> {
  const cfg = cloudflareConfig(env, fromDb);
  if (!cfg) throw new Error("Faltam o Account ID e o token da Cloudflare (Configurações gerais → Capas ilustradas).");
  const started = Date.now();
  const cfModel = "@cf/black-forest-labs/flux-1-schnell";
  const cfFail = (e: Error): never => { emitCover({ provider: "cloudflare", model: cfModel, task: "capa", status: e instanceof QuotaError ? "quota" : "error", latencyMs: Date.now() - started, error: e.message }); throw e; };
  // FLUX.1 schnell no Workers AI aceita só prompt + steps (sem width/height) e devolve JPEG quadrado
  // em base64; o recorte 16:9 é feito depois, no optimize(). 8 steps é o máximo do modelo e cabe
  // na cota gratuita com folga no ritmo do blog (teto próprio de 20 capas/dia).
  const res = await fetchImpl(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 8 }),
      signal: AbortSignal.timeout(120_000),
    },
  );
  const text = await res.text();
  if (res.status === 429) return cfFail(new QuotaError("Cloudflare: limite diário gratuito atingido (429)."));
  if (!res.ok) return cfFail(new Error(`Cloudflare (imagem) respondeu ${res.status}: ${text.slice(0, 300)}`));
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    return cfFail(new Error("A Cloudflare devolveu uma resposta ilegível ao gerar a imagem."));
  }
  if (json?.success === false) {
    const detail = Array.isArray(json.errors) ? json.errors.map((e: any) => e?.message).filter(Boolean).join("; ") : "";
    return cfFail(new Error(`Cloudflare recusou a geração${detail ? `: ${detail.slice(0, 300)}` : ""}.`));
  }
  const img = json?.result?.image;
  if (!img || typeof img !== "string") return cfFail(new Error("A Cloudflare não devolveu imagem."));
  const data = Buffer.from(img, "base64");
  const valid = validateGeneratedImage(data, "image/jpeg");
  // Estimativa: ~59 neurons a 4 steps (10.000/dia ≈ 170 imagens); 8 steps ≈ 118.
  emitCover({ provider: "cloudflare", model: cfModel, task: "capa", status: "ok", latencyMs: Date.now() - started, neuronsEstimate: 118 });
  return { data, mime: valid.mime };
}

/**
 * Conferência visual pós-geração: o modelo de texto do Gemini (multimodal, mesma chave do robô)
 * olha a capa e diz se há texto/letra/número/símbolo. Prompt sozinho não é trava — "BAANK"
 * passou com "no text" no prompt. Melhor esforço: erro/cota na conferência devolve null e a
 * capa é aceita (imagem nunca bloqueia publicação); texto detectado regenera uma vez com cena
 * genérica segura e, persistindo, cai no fallback/ mantém a capa atual.
 */
export async function capaTemTexto(
  apiKey: string,
  model: string,
  img: { data: Buffer; mime: string },
  fetchImpl: typeof fetch = fetch,
): Promise<boolean | null> {
  if (!apiKey || !model) return null;
  const started = Date.now();
  try {
    const res = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: "Look at this illustration. Does it contain ANY text, letters, words, numbers, digits, currency symbols, logos, signage or pseudo-text scribbles anywhere, even small or distorted? Answer only with JSON." },
              { inlineData: { mimeType: img.mime, data: img.data.toString("base64") } },
            ],
          }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "object",
              properties: { has_text: { type: "boolean" }, evidence: { type: "string" } },
              required: ["has_text"],
            },
            temperature: 0,
          },
        }),
        signal: AbortSignal.timeout(60_000),
      },
    );
    if (!res.ok) { emitCover({ provider: "gemini", model, task: "conferencia_visual", status: res.status === 429 ? "quota" : "error", latencyMs: Date.now() - started, error: `conferência visual ${res.status}` }); return null; }
    const json: any = await res.json().catch(() => null);
    const text = json?.candidates?.[0]?.content?.parts?.find((p: any) => p?.text)?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    emitCover({ provider: "gemini", model, task: "conferencia_visual", status: "ok", latencyMs: Date.now() - started, inputTokens: json?.usageMetadata?.promptTokenCount ?? null, outputTokens: json?.usageMetadata?.candidatesTokenCount ?? null, totalTokens: json?.usageMetadata?.totalTokenCount ?? null });
    return typeof parsed?.has_text === "boolean" ? parsed.has_text : null;
  } catch {
    return null;
  }
}

async function generatePollinations(prompt: string, fetchImpl: typeof fetch = fetch): Promise<{ data: Buffer; mime: string }> {
  const res = await fetchImpl(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 1500))}?width=1280&height=720&nologo=true`, { signal: AbortSignal.timeout(120_000) });
  if (res.status === 429) throw new QuotaError("Pollinations: muitos pedidos (429).");
  if (!res.ok) throw new Error(`Pollinations respondeu ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  const valid = validateGeneratedImage(data, res.headers.get("content-type") || "image/jpeg");
  return { data, mime: valid.mime };
}

/** Recorta para 16:9 e reduz: capa WebP 1280x720 e miniatura WebP 480x270. Sem sharp, valida e usa a original. */
async function optimize(src: Buffer, mime: string): Promise<{ full: Img; thumb: Img | null }> {
  const valid = validateGeneratedImage(src, mime);
  try {
    const sharp = (await import("sharp")).default;
    const full = await sharp(src)
      .resize({ width: 1280, height: 720, fit: "cover", position: "centre" })
      .sharpen({ sigma: 0.6 })
      .webp({ quality: 84 })
      .toBuffer();
    const thumb = await sharp(src)
      .resize({ width: 480, height: 270, fit: "cover", position: "centre" })
      .sharpen({ sigma: 0.5 })
      .webp({ quality: 80 })
      .toBuffer();
    return { full: { data: full, type: "image/webp", ext: "webp" }, thumb: { data: thumb, type: "image/webp", ext: "webp" } };
  } catch (e) {
    console.warn(`  (sharp indisponível; enviando a imagem original: ${e instanceof Error ? e.message : e})`);
    const ext = valid.mime === "image/jpeg" ? "jpg" : valid.mime === "image/webp" ? "webp" : "png";
    return { full: { data: src, type: valid.mime, ext }, thumb: null };
  }
}

async function upload(db: DB, path: string, img: Img): Promise<string> {
  const { error } = await db.storage.from(BUCKET).upload(path, img.data, { contentType: img.type, upsert: true, cacheControl: "31536000" });
  if (error) throw new Error(`Falha ao enviar a imagem para o Storage: ${error.message}`);
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl as string;
}

/**
 * A capa atual é foto do Pexels (fallback ou banco gratuito)? Só essas entram na troca automática
 * pela ilustração. Capa ilustrada ("Ilustração: Pauta"), capa manual ou de outra origem nunca é
 * trocada — sem crédito/URL do Pexels, não é candidata.
 */
/** Capas com texto errado conhecido regeneram uma única vez na manutenção (URL -v2 marca o
 * feito e tira da fila), com cena sem superfície de escrita: guia em destaque tinha "SALK MAW"
 * (já regenerada, v2 limpa conferida em 29/12) e consignado saiu com "BAANK" e "$" no prédio. */
export const GUIA_DESTAQUE_SLUG = "primeiro-salario-como-organizar";
export const CAPAS_REGENERAR_UMA_VEZ: Record<string, string> = {
  [GUIA_DESTAQUE_SLUG]:
    "an open wallet with plain blank coins, a small potted plant and a plain blank sheet of paper, cozy desk at home",
  "emprestimo-consignado-vale-a-pena-para-quitar-cartao":
    "an open wallet with plain blank coins, a small potted plant and scissors cutting a plain unmarked ribbon, cozy desk at home",
};
export function capaPrecisaRegenerarUmaVez(post: { slug?: string; cover_url?: string | null }): boolean {
  return !!post.slug && post.slug in CAPAS_REGENERAR_UMA_VEZ && !String(post.cover_url ?? "").includes("-v2.");
}
export function capaGuiaPrecisaRegenerar(post: { slug?: string; cover_url?: string | null }): boolean {
  return post.slug === GUIA_DESTAQUE_SLUG && capaPrecisaRegenerarUmaVez(post);
}

export function isPexelsCover(post: { cover_url?: string | null; cover_credit?: string | null }): boolean {
  if (!String(post.cover_url ?? "").trim()) return false;
  return /pexels/i.test(String(post.cover_credit ?? "")) || /images\.pexels\.com/i.test(String(post.cover_url ?? ""));
}

/**
 * Gera a capa de até `maxPerRun` artigos (os mais novos primeiro): primeiro os sem capa, depois —
 * só com a Cloudflare configurada — os que ficaram com foto do Pexels pelo fallback, que a
 * manutenção substitui pela ilustração no estilo do Pauta. O fallback continua valendo na
 * publicação; a troca é posterior e, se falhar, a foto permanece. Devolve quantas foram geradas.
 */
export async function makeCovers(o: CoverOptions): Promise<number> {
  const since24h = new Date(Date.now() - 24 * 60 * MIN).toISOString();

  // Teto diário (proteção contra gasto inesperado)
  const { count: doneToday } = await o.db
    .from("pipeline_runs")
    .select("id", { count: "exact", head: true })
    .eq("step", "cover")
    .eq("status", "ok")
    .gte("created_at", since24h);
  let budget = Math.min(o.maxPerRun, o.maxPerDay - (doneToday ?? 0));
  if (budget <= 0) return 0;

  const env = o.env ?? process.env;
  const fetchImpl = o.fetchImpl ?? fetch;
  const provider = imageProvider(env, o.cloudflare);
  const illustrated = provider === "cloudflare";

  const recent = new Date(Date.now() - BACKFILL_DAYS * 24 * 60 * MIN).toISOString();
  const cols = "id,niche_id,title,slug,excerpt,cover_hint,photo_keyword,cover_url,cover_credit,niche:niches(name,image_source)";
  let posts: any[];
  if (o.replacePexels) {
    // Manutenção manual (dono pediu trocar todas): sem limite de idade, mais antigos primeiro.
    const { data } = await o.db
      .from("posts")
      .select(cols)
      .in("status", ["published", "pending"])
      .or("cover_url.eq.,cover_credit.ilike.%Pexels%,cover_url.ilike.%images.pexels.com%")
      .order("created_at", { ascending: true })
      .limit(budget + 6);
    posts = data ?? [];
  } else {
    // Rodada normal: artigo sem capa primeiro (publicação nunca espera imagem); sobrando orçamento
    // e com a Cloudflare configurada, capa que caiu no fallback do Pexels entra na fila de troca
    // pela ilustração — sem gastar cota à toa: mesmos tetos de rodada/dia e pausa de 24 h após
    // falha. Sem Cloudflare não há troca (a foto do Pexels segue como capa, como sempre foi).
    const { data: semCapa } = await o.db
      .from("posts")
      .select(cols)
      .in("status", ["published", "pending"])
      .eq("cover_url", "")
      .gte("created_at", recent)
      .order("created_at", { ascending: false })
      .limit(budget + 6);
    posts = semCapa ?? [];
    if (illustrated) {
      const { data: comPexels } = await o.db
        .from("posts")
        .select(cols)
        .in("status", ["published", "pending"])
        .or("cover_credit.ilike.%Pexels%,cover_url.ilike.%images.pexels.com%")
        .order("created_at", { ascending: false })
        .limit(budget + 6);
      const vistos = new Set(posts.map((p: any) => p.id));
      for (const p of comPexels ?? []) if (!vistos.has(p.id) && isPexelsCover(p)) posts.push(p);
      const { data: regenerar } = await o.db
        .from("posts")
        .select(cols)
        .in("status", ["published", "pending"])
        .in("slug", Object.keys(CAPAS_REGENERAR_UMA_VEZ))
        .limit(Object.keys(CAPAS_REGENERAR_UMA_VEZ).length);
      for (const p of regenerar ?? [])
        if (!vistos.has(p.id) && capaPrecisaRegenerarUmaVez(p)) posts.push(p);
    }
  }
  let made = 0;
  for (const p of posts ?? []) {
    if (budget <= 0 || !o.hasTime()) break;
    // Com a Cloudflare configurada, a capa ilustrada é o padrão do site (todos os nichos, menos
    // "none"); o Pexels vira só fallback. Sem Cloudflare, vale a regra antiga por nicho.
    const nm = Array.isArray(p.niche) ? p.niche[0] : p.niche;
    const src = nm?.image_source || "auto";
    if (src === "none" && !o.replacePexels) continue; // manutenção: dono pediu trocar todas as capas Pexels
    if (!illustrated && (src === "stock" || (src === "auto" && !o.settings?.cover_images))) continue;
    // Falhou nas últimas 24 h? Não insiste (evita gastar cota e dinheiro em loop).
    const { count: failed } = await o.db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "cover")
      .eq("status", "error")
      .like("message", `post ${p.id}:%`)
      .gte("created_at", since24h);
    if ((failed ?? 0) > 0 && !o.replacePexels) continue;
    try {
      let img: { data: Buffer; mime: string };
      let alt: string;
      if (illustrated) {
        // Assunto em inglês (cover_description do pipeline); estilo fixo do Pauta por cima.
        const subject =
          CAPAS_REGENERAR_UMA_VEZ[p.slug] ??
          String(p.cover_hint || p.photo_keyword || p.title || "").trim();
        const gerarConferindo = async (cena: string) => {
          const gerada = await generateCloudflare(buildIllustratedCoverPrompt(cena), env, fetchImpl, o.cloudflare);
          const temTexto = o.checkCoverText
            ? await o.checkCoverText(gerada)
            : await capaTemTexto(o.apiKey, o.textModel, gerada, fetchImpl);
          return { gerada, temTexto };
        };
        try {
          const primeira = await gerarConferindo(subject);
          img = primeira.gerada;
          if (primeira.temTexto === true) {
            console.warn(`  capa com texto detectado, regenerando com cena genérica segura: ${p.title}`);
            const segunda = await gerarConferindo(
              "a wallet, plain blank coins and a small potted plant on a cozy desk at home",
            );
            if (segunda.temTexto === true) throw new Error("capa gerada com texto/letra detectado duas vezes");
            img = segunda.gerada;
          }
        } catch (e1) {
          if (!o.replacePexels || e1 instanceof QuotaError) throw e1;
          if (e1 instanceof Error && /texto\/letra detectado/.test(e1.message)) throw e1;
          img = await generateCloudflare(buildIllustratedCoverPrompt(subject), env, fetchImpl, o.cloudflare);
        }
        alt = `Ilustração sobre ${String(p.title ?? "").trim()}`.slice(0, 200);
      } else {
        const style = o.settings?.cover_style?.trim() || PAUTA_COVER_STYLE;
        const nicheName = Array.isArray(p.niche) ? p.niche[0]?.name : p.niche?.name;
        const meta = await callGemini<{ prompt: string; alt: string }>(
          { apiKey: o.apiKey, model: o.textModel, nicheId: p.niche_id ?? null },
          `Você cria prompts para um gerador de imagens que ilustra artigos de blog.
Artigo: "${p.title}"
Resumo: ${p.excerpt}
Assunto do blog: ${nicheName ?? "geral"}
Estilo visual do site: ${style}${p.cover_hint ? `\nReferência (descrição sugerida a partir do artigo original; crie uma cena NOVA, nunca uma cópia): ${p.cover_hint}` : ""}

Escreva:
- "prompt": em INGLÊS, de 40 a 80 palavras, descrevendo UMA cena de capa horizontal (16:9) que represente o tema do artigo. Regras obrigatórias: sem texto, letras, números, legendas, logotipos nem marcas d'água; sem pessoas reais, celebridades ou rostos de pessoas conhecidas; sem personagens, marcas ou franquias existentes (se o tema for anime, jogo, filme ou série, crie cenas e personagens ORIGINAIS inspirados no gênero, nunca os personagens da obra); sem violência explícita. Termine citando o estilo visual.
- "alt": texto alternativo em ${o.settings?.language || "pt-BR"}, até 120 caracteres, descrevendo a imagem.`,
          { type: "object", properties: { prompt: { type: "string" }, alt: { type: "string" } }, required: ["prompt", "alt"] }, 0.9, "capa",
        );
        const finalPrompt = buildIllustratedCoverPrompt(meta.prompt);
        img = provider === "pollinations" ? await generatePollinations(finalPrompt, fetchImpl) : await generateImage(o.apiKey, o.imageModel, finalPrompt);
        alt = String(meta.alt ?? "").slice(0, 200);
      }
      const trocouPexels = isPexelsCover(p);
      const { full, thumb } = await optimize(img.data, img.mime);
      const versao = p.slug in CAPAS_REGENERAR_UMA_VEZ ? "-v2" : "";
      const coverUrl = await upload(o.db, `covers/${p.slug}${versao}.${full.ext}`, full);
      const thumbUrl = thumb ? await upload(o.db, `thumbs/${p.slug}${versao}.${thumb.ext}`, thumb) : "";
      await o.db
        .from("posts")
        .update({ cover_url: coverUrl, cover_thumb_url: thumbUrl, cover_alt: alt, cover_credit: "Ilustração: Pauta" })
        .eq("id", p.id);
      await o.db.from("pipeline_runs").insert({
        niche_id: p.niche_id,
        step: "cover",
        status: "ok",
        message: `post ${p.id}: ${p.slug} (${trocouPexels ? "capa do Pexels substituída por ilustração" : "capa ilustrada"} via ${provider})`,
        source: "robot",
      });
      console.log(`  🖼 ${trocouPexels ? "capa do Pexels substituída por ilustração" : "capa ilustrada"} (${provider}): ${p.title}`);
      made++;
      budget--;
    } catch (e) {
      const cfg = cloudflareConfig(env, o.cloudflare);
      const msg = redactSecrets(e instanceof Error ? e.message : String(e), [cfg?.token, cfg?.accountId, o.cloudflare?.token]);
      // Fallback obrigatório e mantido: ilustração falhou (sem secret, cota, erro ou imagem
      // inválida) -> foto do Pexels, e o artigo segue publicado; a troca pela ilustração é tentada
      // depois, na manutenção. Sem chave do Pexels, registra e segue sem capa. Quem já tem foto do
      // Pexels e falhou na troca mantém a foto (nunca troca foto por foto nem fica sem capa).
      let fellBack = false;
      if (illustrated && o.pexelsKey && !o.replacePexels && !String(p.cover_url ?? "").trim()) {
        try {
          const photos = await searchPexels(o.pexelsKey, String(p.photo_keyword || p.title || "personal finance"), fetchImpl);
          const photo = photos[0];
          if (photo) {
            await o.db
              .from("posts")
              .update({ cover_url: photo.full, cover_thumb_url: photo.thumb, cover_alt: "", cover_credit: photo.credit.slice(0, 200) })
              .eq("id", p.id);
            await o.db.from("pipeline_runs").insert({
              niche_id: p.niche_id,
              step: "cover",
              status: "ok",
              message: `post ${p.id}: ${p.slug} (fallback pexels: ${msg})`.slice(0, 2000),
              source: "robot",
            });
            console.log(`  📷 capa via Pexels (fallback, ilustração falhou: ${msg}): ${p.title}`);
            fellBack = true;
            made++;
            budget--;
          }
        } catch (fallbackError) {
          console.warn(`  fallback Pexels também falhou para "${p.title}": ${fallbackError instanceof Error ? fallbackError.message : fallbackError}`);
        }
      }
      if (fellBack) {
        if (e instanceof QuotaError) break; // cota da Cloudflare acabou: não tenta ilustrar os demais agora
        continue;
      }
      console.warn(`  não foi possível gerar a capa de "${p.title}": ${msg}`);
      await o.db.from("pipeline_runs").insert({ niche_id: p.niche_id, step: "cover", status: "error", message: `post ${p.id}: ${msg}`.slice(0, 2000), source: "robot" });
      if (e instanceof QuotaError) break; // sem cota/plano: não tenta os demais agora
    }
  }
  return made;
}

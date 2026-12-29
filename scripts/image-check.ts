/**
 * Revisor de visão das fotos de banco de imagens (Pexels/Unsplash). Só roda no robô (Node).
 *
 * A checagem local em `imageTextIssue` olha o texto alternativo; esta aqui olha a imagem:
 * o Gemini Flash recebe a foto e reprova qualquer palavra legível, marca d'água, logotipo,
 * documento, calendário ou ano diferente do atual. A regra do site: capa e foto do corpo
 * são visuais, sem palavras em outro idioma e sempre no ano corrente.
 */

let photoTelemetry: ((e: { provider: string; model: string; task: string; status: "ok" | "error" | "quota"; latencyMs?: number; error?: string; inputTokens?: number | null; outputTokens?: number | null; totalTokens?: number | null }) => void) | null = null;
/** Telemetria de IA do revisor de fotos (Fase 1). */
export function setPhotoTelemetry(fn: typeof photoTelemetry) { photoTelemetry = fn; }

export interface PhotoVerdict {
  ok: boolean;
  motivo?: string;
  /** O revisor não respondeu (serviço fora do ar): a foto foi aceita sem revisão, não reprovada. */
  unavailable?: boolean;
}

const SCHEMA = {
  type: "object",
  properties: { ok: { type: "boolean" }, motivo: { type: "string" } },
  required: ["ok", "motivo"],
};

/** Modelos com entrada de imagem: o modelo configurado no site vem primeiro; os reservas cobrem troca de versão. */
const VISION_FALLBACKS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-lite-latest"];

/**
 * Status de sobrecarga/instabilidade. Nestes casos a foto NÃO é reprovada: o revisor é tentado de novo
 * logo abaixo e, se continuar fora do ar, a foto é aceita sem revisão. Recusar por causa disso deixava
 * o blog sem nenhuma imagem sempre que o Gemini estava sobrecarregado (era o que acontecia em massa).
 */
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const REQUEST_TIMEOUT_MS = 20_000;
const RETRY_DELAY_MS = 1_200;
/** Depois de uma falha geral, as próximas fotos da mesma rodada seguem sem revisão (não insiste à toa). */
const COOLDOWN_MS = 5 * 60_000;
let unavailableUntil = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function makePhotoChecker(opts: {
  apiKey: string;
  language?: string;
  model?: string;
  currentYear?: number;
}) {
  const language = opts.language || "pt-BR";
  const year = opts.currentYear ?? new Date().getFullYear();
  const models = [...new Set([opts.model, ...VISION_FALLBACKS].filter(Boolean) as string[])];
  const prompt = `Você revisa fotos de banco de imagens para um blog escrito em ${language}. Analise a imagem e responda só o JSON.
Uma foto só é aprovada (ok=true) se NÃO houver NENHUM texto legível: nada de letras, palavras, números, datas, calendários, placas, cartazes, outdoors, documentos, recibos, notas, jornais, revistas, livros, menus, rótulos, adesivos, grafite, logotipos, marcas d'água ou telas com texto — nem ao fundo, mesmo pequeno ou desfocado.
Como a capa deve ser visual, texto em qualquer idioma reprova (inclusive português).
Também reprova se aparecer ano diferente de ${year} ou moeda estrangeira (dólar, euro etc.).
Se a imagem estiver limpa, responda {"ok":true,"motivo":"limpa"}. Caso contrário, {"ok":false,"motivo":"..."} com o motivo em até 10 palavras.`;

  return async function checkPhoto(url: string): Promise<PhotoVerdict> {
    if (Date.now() < unavailableUntil) {
      return { ok: true, unavailable: true, motivo: "sem revisão (revisor indisponível)" };
    }
    let res: Response;
    try {
      res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PautaBot/1.0; revisao de imagem)",
          Accept: "image/*",
        },
        signal: AbortSignal.timeout(25_000),
      });
    } catch {
      return { ok: false, motivo: "a imagem não abriu" };
    }
    if (!res.ok) return { ok: false, motivo: `a imagem respondeu ${res.status}` };
    const type = (res.headers.get("content-type") || "").split(";")[0]!.trim();
    if (!/^image\//i.test(type)) return { ok: false, motivo: "o endereço não é uma imagem" };
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) return { ok: false, motivo: "imagem vazia" };
    if (buf.length > 7_000_000) return { ok: false, motivo: "imagem grande demais para revisar" };

    const body = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType: type, data: buf.toString("base64") } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: SCHEMA,
        temperature: 0,
      },
    });

    let lastFailure = "revisor de imagem indisponível";
    for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        let r: Response;
        try {
          r = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": opts.apiKey },
              body,
              signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            },
          );
        } catch {
          lastFailure = `revisor indisponível (sem resposta)`;
          break; // rede/tempo esgotado: tenta o próximo modelo
        }
        if (r.status === 404) break; // modelo não existe nesta chave: tenta o reserva
        const text = await r.text();
        if (TRANSIENT_STATUS.has(r.status)) {
          lastFailure = `revisor indisponível (${r.status})`;
          if (attempt === 0) {
            await sleep(RETRY_DELAY_MS);
            continue;
          }
          break; // já tentou duas vezes neste modelo: tenta o próximo
        }
        if (!r.ok) {
          lastFailure = `revisor indisponível (${r.status})`;
          break;
        }
        try {
          const json = JSON.parse(text);
          try { photoTelemetry?.({ provider: "gemini", model, task: "conferencia_visual", status: "ok", inputTokens: json?.usageMetadata?.promptTokenCount ?? null, outputTokens: json?.usageMetadata?.candidatesTokenCount ?? null, totalTokens: json?.usageMetadata?.totalTokenCount ?? null }); } catch { /* telemetria nunca derruba a revisão */ }
          const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
          const raw = parts.map((p) => p.text ?? "").join("");
          const out = JSON.parse(raw) as { ok?: boolean; motivo?: string };
          return {
            ok: out?.ok === true,
            motivo:
              String(out?.motivo ?? "").slice(0, 120) ||
              (out?.ok ? "limpa" : "texto ou ano na imagem"),
          };
        } catch {
          lastFailure = "resposta ilegível do revisor";
          break;
        }
      }
    }
    // Nenhum modelo respondeu: a foto passa sem revisão (o filtro local de texto/ano/moeda já rodou)
    // e as próximas fotos da rodada não perdem tempo tentando de novo.
    unavailableUntil = Date.now() + COOLDOWN_MS;
    console.warn(`  ${lastFailure}; foto aceita sem revisão por ${COOLDOWN_MS / 60_000} min.`);
    return { ok: true, unavailable: true, motivo: "sem revisão (revisor indisponível)" };
  };
}

/**
 * Revisor de visão das fotos de banco de imagens (Pexels/Unsplash). Só roda no robô (Node).
 *
 * A checagem local em `imageTextIssue` olha o texto alternativo; esta aqui olha a imagem:
 * o Gemini Flash recebe a foto e reprova qualquer palavra legível, marca d'água, logotipo,
 * documento, calendário ou ano diferente do atual. A regra do site: capa e foto do corpo
 * são visuais, sem palavras em outro idioma e sempre no ano corrente.
 */

export interface PhotoVerdict {
  ok: boolean;
  motivo?: string;
}

const SCHEMA = {
  type: "object",
  properties: { ok: { type: "boolean" }, motivo: { type: "string" } },
  required: ["ok", "motivo"],
};

/** Modelos com entrada de imagem: o modelo configurado no site vem primeiro; os reservas cobrem troca de versão. */
const VISION_FALLBACKS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-lite-latest"];

export function makePhotoChecker(opts: { apiKey: string; language?: string; model?: string; currentYear?: number }) {
  const language = opts.language || "pt-BR";
  const year = opts.currentYear ?? new Date().getFullYear();
  const models = [...new Set([opts.model, ...VISION_FALLBACKS].filter(Boolean) as string[])];
  const prompt = `Você revisa fotos de banco de imagens para um blog escrito em ${language}. Analise a imagem e responda só o JSON.
Uma foto só é aprovada (ok=true) se NÃO houver NENHUM texto legível: nada de letras, palavras, números, datas, calendários, placas, cartazes, outdoors, documentos, recibos, notas, jornais, revistas, livros, menus, rótulos, adesivos, grafite, logotipos, marcas d'água ou telas com texto — nem ao fundo, mesmo pequeno ou desfocado.
Como a capa deve ser visual, texto em qualquer idioma reprova (inclusive português).
Também reprova se aparecer ano diferente de ${year} ou moeda estrangeira (dólar, euro etc.).
Se a imagem estiver limpa, responda {"ok":true,"motivo":"limpa"}. Caso contrário, {"ok":false,"motivo":"..."} com o motivo em até 10 palavras.`;

  return async function checkPhoto(url: string): Promise<PhotoVerdict> {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PautaBot/1.0; revisao de imagem)", Accept: "image/*" },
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
          parts: [{ text: prompt }, { inlineData: { mimeType: type, data: buf.toString("base64") } }],
        },
      ],
      generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0 },
    });

    for (const model of models) {
      let r: Response;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": opts.apiKey },
          body,
          signal: AbortSignal.timeout(60_000),
        });
      } catch {
        continue;
      }
      const text = await r.text();
      if (r.status === 404) continue; // modelo não existe nesta chave: tenta o reserva
      if (!r.ok) {
        console.warn(`  revisor de imagem (${model}) respondeu ${r.status}; foto recusada por segurança.`);
        return { ok: false, motivo: `revisor indisponível (${r.status})` };
      }
      try {
        const json = JSON.parse(text);
        const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
        const raw = parts.map((p) => p.text ?? "").join("");
        const out = JSON.parse(raw) as { ok?: boolean; motivo?: string };
        return { ok: out?.ok === true, motivo: String(out?.motivo ?? "").slice(0, 120) || (out?.ok ? "limpa" : "texto ou ano na imagem") };
      } catch {
        return { ok: false, motivo: "resposta ilegível do revisor" };
      }
    }
    return { ok: false, motivo: "revisor de imagem indisponível" };
  };
}

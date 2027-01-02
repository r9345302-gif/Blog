/**
 * Gemini FALSO: responde no formato que o pipeline espera, sem internet.
 * `behaviors` diz como se comportar, por nome de nicho (ou "*" para todos):
 *   ok | flaky (503 na 1ª tentativa de cada chamada) | err503 | quota (429) | kill (derruba a execução) |
 *   curto (texto abaixo do mínimo) | links (um link interno inventado e um válido) | dup1 (só repete ideias antigas) |
 *   perde (a reestruturação perde texto) | img429 | img400 | imgtext (recusa a imagem) |
 *   estrangeiro (1ª versão do artigo com caractere coreano, refeita limpa na 2ª) |
 *   estrangeiro-sempre (toda versão com caractere coreano: vai para revisão)
 */
// PNG 1024x576 de verdade (cor sólida), gerado na hora: a validação de capa recusa imagem
// pequena demais, então o falso precisa devolver dimensões de capa, como a API real.
import { deflateSync } from "node:zlib";
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const PNG_CAPA = (() => {
  const w = 1024, h = 576;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bits, RGB
  // Ruído determinístico: PNG sólido comprimiria para poucos KB e a validação recusaria.
  const raw = Buffer.alloc(h * (1 + w * 3));
  let seed = 42;
  for (let i = 0; i < raw.length; i++) {
    if (i % (1 + w * 3) === 0) continue;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    raw[i] = seed % 256;
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]).toString("base64");
})();
const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const reply = (status, text) => ({ status, ok: status < 300, text: async () => text });

export function createFakeGemini({ st, behaviors = {}, advance = () => {} }) {
  const tries = new Map();
  return async function fakeFetch(_url, init) {
    const req = JSON.parse(init.body);
    const prompt = req.contents[0].parts[0].text;
    const cfg = req.generationConfig || {};

    // ----- chamada de IMAGEM -----
    if (cfg.responseModalities && cfg.responseModalities.includes("IMAGE")) {
      const bi = behaviors["*"] ?? "ok";
      advance(8000);
      st.calls = (st.calls || 0) + 1;
      st.imageCalls = (st.imageCalls || 0) + 1;
      if (bi === "img429")
        return reply(
          429,
          '{"error":{"message":"Quota exceeded for metric generate_content_free_tier_requests, limit: 0"}}',
        );
      if (bi === "img400" && cfg.imageConfig)
        return reply(400, '{"error":{"message":"Unknown name imageConfig"}}');
      if (bi === "imgtext")
        return reply(
          200,
          JSON.stringify({
            candidates: [
              {
                content: { parts: [{ text: "Não posso gerar essa imagem." }] },
                finishReason: "STOP",
              },
            ],
          }),
        );
      return reply(
        200,
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "ok" }, { inlineData: { mimeType: "image/png", data: PNG_CAPA } }],
              },
              finishReason: "STOP",
            },
          ],
        }),
      );
    }

    // ----- chamadas de TEXTO (JSON) -----
    const step = prompt.startsWith("AUDITORIA FACTUAL.")
      ? "audit"
      : prompt.includes("textos de referência coletados da web")
        ? "sources"
        : prompt.includes("gere exatamente 5 ideias NOVAS")
          ? "brainstorm"
          : prompt.includes("destrinche esta ideia")
            ? "expand"
            : prompt.includes("Você cria prompts para um gerador de imagens")
              ? "imgprompt"
              : prompt.includes("perdeu as quebras de linha")
                ? "heal"
                : prompt.includes("Escreva um artigo de blog completo")
                  ? "write"
                  : prompt.startsWith("REPARO DE ESTRUTURA")
        ? "reparo-estrutura"
        : prompt.startsWith("REFORÇO DE DADOS")
                    ? "reforco"
                    : prompt.startsWith("Extraia EXATAMENTE 3 dados")
                      ? "facts"
                    : "seo";
    const niche =
      (/Nicho: (.*)/.exec(prompt) || [])[1] ?? (/TÍTULO ATUAL: (.*?) ::/.exec(prompt) || [])[1];
    const b = behaviors[niche] ?? behaviors["*"] ?? "ok";
    advance(20000);
    st.calls = (st.calls || 0) + 1;
    if (b === "kill") {
      advance(14 * 60000);
      process.exit(137);
    }
    if (b === "quota") return reply(429, '{"error":"quota"}');
    if (b === "err503") return reply(503, '{"error":"The model is overloaded"}');
    if (b === "flaky") {
      const k = niche + step;
      const n = (tries.get(k) || 0) + 1;
      tries.set(k, n);
      if (n % 2 === 1) return reply(503, '{"error":"The model is overloaded"}');
    }
    let obj;
    if (step === "reparo-estrutura") {
      const artigo = prompt.split("\n\nARTIGO:\n")[1] ?? "";
      const paragrafos = artigo.split(/\n{2,}/);
      const titulos = ["Primeira parte do plano", "O que conferir na prática", "Onde o plano costuma travar", "Como fechar o mês sem susto"];
      const saida = [];
      paragrafos.forEach((par, i) => {
        if (i > 0 && i % 2 === 0 && titulos.length) saida.push("## " + titulos.shift());
        saida.push(par);
      });
      while (titulos.length) saida.push("## " + titulos.shift(), "Texto de apoio do reparo.");
      obj = { content: saida.join("\n\n") };
      return reply(
        200,
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }],
        }),
      );
    }
    if (step === "reforco") {
      obj =
        b === "reforco-falha"
          ? { trecho: "Texto curto sem exemplo declarado e sem número útil para o leitor decidir.", facts: [] }
          : {
              trecho:
                "A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque e espera de 90 dias para uso do valor guardado, sem deixar a casa descoberta e usando o restante na dívida mais cara para reduzir o saldo com calma.",
              facts: [
                { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
                { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
                { value: "90 dias", label: "Espera para uso do valor guardado na reserva" },
              ],
            };
      return reply(
        200,
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }],
        }),
      );
    }
    if (step === "facts") {
      obj = {
        facts:
          b === "dois-dados"
            ? [
                { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
                { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
              ]
            : [
                { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
                { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
                { value: "90 dias", label: "Espera para uso do valor guardado na reserva" },
              ],
      };
      return reply(
        200,
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }],
        }),
      );
    }
    const goodSlug = (st.db.posts.find((x) => x.status === "published") || {}).slug;
    if (step === "audit") {
      if (b === "auditoria429") return reply(429, '{"error":"quota"}');
      const { unidades, evidencias } = JSON.parse(prompt.split("Dados:\n")[1]);
      const orientacoes = [];
      const comprovacoes = [];
      for (const u of unidades) {
        const nums = u.texto.match(/\d+(?:[.,]\d+)?\s*(?:meses|dias|horas|anos|%|reais)/gi) ?? [];
        const ev = nums.length && (u.campo === 3 || u.campo === 5)
          ? (evidencias ?? []).filter((e) => !/gov\.br|bcb|planalto|ibge|caixa/i.test(e.url)).find((e) => nums.every((n) => e.trecho.includes(n)))
          : null;
        const frase = ev?.trecho.split(/(?<=[.!?])\s+/).find((f) => nums.every((n) => f.includes(n)));
        if (ev && frase) comprovacoes.push({ id: u.id, url: ev.url, trecho: frase });
        else orientacoes.push(u.id);
      }
      if (b === "incompleta") orientacoes.pop();
      if (b === "duplicada") orientacoes[0] = orientacoes[1];
      obj = {
        aprovado: b !== "reprovar",
        pendencias: b === "reprovar" ? ["sem evidência"] : [],
        orientacoes,
        comprovacoes,
      };
    } else if (
      step === "brainstorm" &&
      b === "dup1" &&
      !prompt.includes("ATENÇÃO: as ideias da tentativa anterior")
    ) {
      obj = {
        ideas: [1, 2, 3, 4, 5].map((k) => ({ title: `${niche} ideia ${k}`, summary: "repetida" })),
      };
    } else if (step === "sources") {
      // "copia" = devolve o texto original (para testar o bloqueio de cópia); "inventa" = acrescenta um número que não está na fonte
      const orig = (prompt.split("===== TEXTO [1]")[1] || "").split("\n").slice(1).join(" ").trim();
      const blocks = [{ type: "h2", text: "Seção um" }];
      if (b === "copia") blocks.push({ type: "p", text: orig.slice(0, 2000) });
      for (let i = 0; i < 13; i++) {
        if (i > 0 && i % 3 === 0 && i <= 9) blocks.push({ type: "h2", text: ["Seção dois","Seção três","Seção quatro"][i/3-1] });
        blocks.push({ type: "p", text: "texto novo ".repeat(50).trim() });
      }
      blocks.push({
        type: "p",
        text:
          b === "inventa"
            ? "O preço é R$ 4.999 desde 2019."
            : b === "preco-blog"
              ? "O preço é R$ 1.299 desde 2019."
              : "Como comparar as opções antes da compra.",
      });
      blocks.push({
        type: "p",
        text: "A loja prevê garantia de 24 meses, bateria de 18 horas e espera de 6 meses no caminho de compra planejada, com calma e constância.",
      });
      obj = {
        used_sources: [1],
        title: `${niche} :: reescrito`,
        excerpt: "resumo",
        blocks,
        photo_keyword: "laptop",
        cover_description: "a desk with a laptop",
        related_topics: ["tema"],
        facts: [
          { value: "24 meses", label: "Garantia prevista pela loja para o aparelho analisado" },
          { value: "18 horas", label: "Bateria prevista pela loja para o aparelho analisado" },
          { value: "6 meses", label: "Espera no caminho de compra planejada da loja" },
        ],
      };
    } else if (step === "brainstorm") {
      const base = st.db.ideas.filter((i) => i.niche_id === "n-" + niche).length;
      obj = {
        ideas: [1, 2, 3, 4, 5].map((k) => ({
          title: `${niche} ideia ${base + k}`,
          summary: "resumo",
        })),
      };
    } else if (step === "expand") {
      const idea = /Ideia principal: "(.*)"/.exec(prompt)[1];
      obj = {
        topics: [1, 2, 3, 4, 5].map((j) => ({ title: `${idea} / tópico ${j}`, angle: "ângulo" })),
      };
    } else if (step === "write") {
      const topic = /Tópico: "(.*)"/.exec(prompt)[1];
      const target = b === "curto" ? 700 : 1300;
      const blocks = [{ type: "h2", text: "Seção um" }];
      for (let i = 0; i * 100 < target; i++) {
        if (i > 0 && i % 3 === 0 && i <= 9) blocks.push({ type: "h2", text: ["Seção dois","Seção três","Seção quatro"][i/3-1] });
        blocks.push({ type: "p", text: "palavra ".repeat(100).trim() });
      }
      if (b === "links")
        blocks.push({
          type: "p",
          text: `veja [ruim](/post/nao-existe) e ${goodSlug ? `[bom](/post/${goodSlug})` : "nada"}`,
        });
      if (b === "estrangeiro" || b === "estrangeiro-sempre") {
        const k = niche + step;
        const n = (tries.get(k) || 0) + 1;
        tries.set(k, n);
        if (b === "estrangeiro-sempre" || n === 1)
          blocks[0] = {
            type: "h2",
            text: "Por que o salário parece sumir em menos de set십 horas?",
          };
      }
      // Varia o esqueleto por tópico, como o modelo real deve fazer: a trava
      // de esqueleto idêntico ao artigo anterior reprova molde repetido.
      const variante = [...topic].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 3;
      if (variante === 0)
        blocks.push({ type: "ul", items: ["primeiro ponto da lista", "segundo ponto da lista"] });
      else if (variante === 1)
        blocks.push({
          type: "table",
          headers: ["Faixa", "Valor"],
          rows: [["inicial", "texto"], ["final", "texto"]],
        });
      else blocks.push({ type: "quote", text: "Frase de destaque do artigo de teste." });
      blocks.push({
        type: "p",
        text:
          b === "dois-dados"
            ? "A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque, com calma e constância."
            : "A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque e espera de 90 dias para uso do valor guardado, com calma e constância.",
      });
      obj = {
        title: `${niche} :: ${topic}`.replace(/\b\d+/g, (n) => "item" + n),
        excerpt: "resumo",
        blocks,
        facts:
          b === "dois-dados"
            ? [
                { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
                { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
              ]
            : [
                { value: "6 meses", label: "Cobertura de despesas essenciais da reserva de emergência" },
                { value: "7 dias", label: "Prazo para saque da reserva de emergência" },
                { value: "90 dias", label: "Espera para uso do valor guardado na reserva" },
              ],
      };
      if (b === "perda-inss")
        obj.excerpt = "Sem recolher, você perde a qualidade de segurado imediatamente.";
      if (b === "mei") blocks.push({ type: "p", text: "O DAS inteiro do MEI custa R$ 81,05." });
      if (b === "sem-prova") blocks.push({ type: "p", text: "O prazo é de 9 dias." });
      if (b === "estatistica")
        blocks.push({
          type: "p",
          text: "Estudos mostram que 80% dos adultos com TDAH relatam dificuldade com contas.",
        });
      if (b === "exemplo-ficticio")
        blocks.push({
          type: "p",
          text: "Exemplo fictício: quem ganha R$ 1.500 entra com 60% das contas e quem ganha R$ 1.200 entra com 40%.",
        });
      if (b === "titulo-sem-acento") obj.title = "Dividas e salario: como organizar o orcamento";
      if (b === "ano-antigo") obj.title += " em 2021";
      if (b === "fato-falso") {
        blocks.push({ type: "p", text: "A lista inclui 8 itens." });
        obj.facts = [{ value: "8", label: "Oito meses de carência do INSS" }];
      }
    } else if (step === "imgprompt") {
      obj = {
        prompt:
          "A wide cinematic illustration of a neon-lit city at night with original characters, vibrant colors, digital editorial style",
        alt: "Ilustração de uma cidade iluminada à noite",
      };
    } else if (step === "heal") {
      const flat = prompt.split("TEXTO:\n")[1] || "";
      const ws = flat.split(/\s+/).filter(Boolean);
      const keep = b === "perde" ? Math.floor(ws.length * 0.3) : ws.length;
      const blocks = [{ type: "h2", text: "Reestruturado" }];
      for (let i = 0, n = 0; i < keep; i += 100, n++) {
        if (n > 0 && n % 3 === 0 && n <= 9) blocks.push({ type: "h2", text: ["Parte dois","Parte três","Parte quatro"][n/3-1] });
        blocks.push({ type: "p", text: ws.slice(i, Math.min(i + 100, keep)).join(" ") });
      }
      obj = { blocks };
    } else {
      const title = /TÍTULO ATUAL: (.*)/.exec(prompt)[1].replaceAll("Financas", "Finanças");
      obj = {
        title,
        meta_description: b === "meta-errada" ? "Cheque especial a 12% ao mês" : "meta",
        slug: slug(title),
        tags: ["t1", "t2"],
      };
    }
    return reply(
      200,
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }],
      }),
    );
  };
}

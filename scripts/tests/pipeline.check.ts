/**
 * Testes do PIPELINE de IA (src/lib/pipeline-core.ts): funções puras, a chamada ao Gemini e o ciclo completo de um nicho,
 * com banco e Gemini falsos. Sem internet.
 * Rodar: node --experimental-strip-types --test scripts/tests/*.check.ts
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- banco e estado falsos de teste com estruturas dinâmicas */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blocksToMarkdown,
  callGemini,
  depthIssues,
  foreignChars,
  foreignWords,
  imageTextIssue,
  isFlatMarkdown,
  mixedTitle,
  nextRun,
  normalizeFacts,
  QuotaError,
  reformatFlatContent,
  runNiche,
  slugify,
  TransientError,
  validTimeZone,
} from "../../src/lib/pipeline-core.ts";
import { createFakeGemini } from "./support/fake-gemini.mjs";
import { createClient } from "./support/fake-supabase.mjs";
import { D, freshDb, iso, niche } from "./support/sim.ts";

const g = globalThis as any;

// ---------------------------------------------------------------- funções puras
test("slugify: sem acentos, minúsculo, com hífens e no máximo 80 caracteres", () => {
  assert.equal(
    slugify("Ações & Finanças: Guia Completo (2026)!"),
    "acoes-financas-guia-completo-2026",
  );
  assert.ok(slugify("palavra ".repeat(40)).length <= 80);
  assert.equal(slugify("  --Olá,   mundo--  "), "ola-mundo");
});

test("nextRun: próxima publicação no horário certo, em UTC e em outros fusos (inclusive horário de verão)", () => {
  const n = (d: number, h: number) => ({ interval_days: d, publish_hour: h }) as any;
  assert.equal(nextRun(n(1, 9), new Date("2026-10-16T11:05:00Z")), "2026-10-17T09:00:00.000Z");
  assert.equal(
    nextRun(n(1, 9), new Date("2026-10-16T11:05:00Z"), "America/Sao_Paulo"),
    "2026-10-17T12:00:00.000Z",
  );
  assert.equal(
    nextRun(n(1, 9), new Date("2026-10-16T11:05:00Z"), "Asia/Jakarta"),
    "2026-10-17T02:00:00.000Z",
  );
  assert.equal(
    nextRun(n(1, 9), new Date("2026-10-16T23:30:00Z"), "Asia/Jakarta"),
    "2026-10-18T02:00:00.000Z",
    "já é o dia seguinte no fuso",
  );
  assert.equal(
    nextRun(n(3, 9), new Date("2026-10-16T11:05:00Z"), "Europe/Lisbon"),
    "2026-10-19T08:00:00.000Z",
  );
  assert.equal(
    nextRun(n(1, 9), new Date("2026-10-31T20:00:00Z"), "America/New_York"),
    "2026-11-01T14:00:00.000Z",
    "fim do horário de verão",
  );
  assert.equal(
    nextRun(n(1, 9), new Date("2026-10-16T11:05:00Z"), "Marte/Olympus"),
    "2026-10-17T09:00:00.000Z",
    "fuso inválido vira UTC",
  );
});

test("validTimeZone", () => {
  assert.equal(validTimeZone("  "), "UTC");
  assert.equal(validTimeZone(undefined), "UTC");
  assert.equal(validTimeZone("America/Sao_Paulo"), "America/Sao_Paulo");
  assert.equal(validTimeZone("Marte/Olympus"), "UTC");
});

test("blocksToMarkdown: títulos, parágrafos, listas e citações viram Markdown com quebras de linha garantidas", () => {
  const md = blocksToMarkdown([
    { type: "h2", text: "Seção" },
    { type: "p", text: "Um parágrafo." },
    { type: "h3", text: "## Sub" },
    { type: "ul", items: ["a", "b"] },
    { type: "ol", items: ["x", "y"] },
    { type: "quote", text: "Citação" },
  ]);
  assert.equal(md, "## Seção\n\nUm parágrafo.\n\n### Sub\n\n- a\n- b\n\n1. x\n2. y\n\n> Citação");
  assert.equal(
    blocksToMarkdown([{ type: "p", text: "linha 1\n\nlinha 2" }]),
    "linha 1 linha 2",
    "quebras dentro de um bloco viram espaço",
  );
  assert.equal(
    blocksToMarkdown([
      { type: "p", text: "  " },
      { type: "h2" },
      { type: "ul", items: [] },
      { type: "p", text: "ok" },
    ]),
    "ok",
  );
  assert.equal(blocksToMarkdown([{ type: "p", items: ["um", "dois"] }]), "- um\n- dois");
  assert.equal(blocksToMarkdown([{ type: "zzz", text: "texto" }]), "texto");
});

test("blocksToMarkdown: tabela ganha cabeçalho, separador e colunas alinhadas", () => {
  assert.equal(
    blocksToMarkdown([
      { type: "table", rows: [["Personagem", "Poder"], ["Naruto", "100"], ["Sasuke"]] },
    ]),
    "| Personagem | Poder |\n| --- | --- |\n| Naruto | 100 |\n| Sasuke |  |",
  );
  assert.equal(
    blocksToMarkdown([{ type: "table", rows: [["a|b", "c"]] }]),
    "- a|b\n- c",
    "tabela de uma linha só vira lista",
  );
});

test("profundidade: acusa poucas seções, falta de lista/tabela e poucos links", () => {
  assert.deepEqual(depthIssues("## Um\n\ntexto"), [
    "poucas seções (1 H2)",
    "sem lista nem tabela",
    "poucos links internos (0)",
  ]);
  const bom = "## A\n\n## B\n\n## C\n\n## D\n\n- item\n\n[a](/post/a) [b](/post/b) [c](/post/c)";
  assert.deepEqual(depthIssues(bom), []);
  assert.deepEqual(
    depthIssues(
      "## A\n\n## B\n\n## C\n\n## D\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n[a](/post/a) [b](/post/b) [c](/post/c)",
    ),
    [],
  );
  assert.deepEqual(
    depthIssues(
      "## Introdução\n\n## B\n\n## C\n\n## D\n\n- item\n\n[a](/post/a) [b](/post/b) [c](/post/c)",
    ),
    ["títulos genéricos (1)"],
    "título vago vira aviso mesmo com o resto certo",
  );
  assert.deepEqual(
    depthIssues(
      "## O que ninguém te conta\n\n## Conclusão\n\n## C\n\n## D\n\n- item\n\n[a](/post/a) [b](/post/b) [c](/post/c)",
    ),
    ["títulos genéricos (2)"],
  );
});

test("normalizeFacts: só passa número que aparece no texto e fonte que o texto cita", () => {
  const md =
    "O aluguel médio em São Paulo é R$ 65,78 por m², segundo o FipeZap. Cerca de 19,1% dos lares têm uma só pessoa, diz o IBGE, e a moradia deve caber em 30% da renda.";
  assert.deepEqual(
    normalizeFacts(
      [
        { value: "R$ 65,78", label: "o metro quadrado em São Paulo", source: "FipeZap, 2026" },
        { value: "19,1%", label: "dos lares têm só uma pessoa", source: "IBGE, Censo 2022" },
        { value: "19,1%", label: "repetido, fica de fora" },
        { value: "99%", label: "número que não está no texto" },
        { value: "30%", label: "é o teto da moradia sobre a renda", source: "Instituto X" },
      ],
      md,
    ),
    [
      { value: "R$ 65,78", label: "o metro quadrado em São Paulo", source: "FipeZap, 2026" },
      { value: "19,1%", label: "dos lares têm só uma pessoa", source: "IBGE, Censo 2022" },
      // número conferido, mas o órgão não é citado no texto: fica sem a fonte
      { value: "30%", label: "é o teto da moradia sobre a renda" },
    ],
  );
  assert.deepEqual(normalizeFacts("nada", md), []);
  assert.deepEqual(normalizeFacts([{ value: "", label: "x" }, null], md), []);
  const muitos = Array.from({ length: 6 }, (_, i) => ({ value: `${30 + i}%`, label: `dado específico número ${i} do texto` }));
  assert.equal(normalizeFacts(muitos, "30% 31% 32% 33% 34% 35%").length, 3, "no máximo três dados");
});

test("isFlatMarkdown: só artigo longo e sem quebras de linha conta como achatado", () => {
  assert.equal(isFlatMarkdown("palavra ".repeat(300)), true);
  assert.equal(isFlatMarkdown(("palavra ".repeat(40) + "\n\n").repeat(10)), false);
  assert.equal(isFlatMarkdown("texto curto"), false);
});

// ---------------------------------------------------------------- chamada ao Gemini
const apiReply = (status: number, body: unknown) => ({
  status,
  ok: status < 300,
  text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
});
const okBody = (obj: unknown) => ({
  candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }],
});

async function withFetch<T>(
  replies: Array<(url?: string) => unknown>,
  fn: (calls: () => number) => Promise<T>,
): Promise<T> {
  const realFetch = g.fetch;
  const realTimeout = g.setTimeout;
  let n = 0;
  g.fetch = async (url?: string) =>
    (replies[Math.min(n++, replies.length - 1)] as (url?: string) => unknown)(url);
  g.setTimeout = (cb: () => void) => {
    queueMicrotask(cb);
    return 0;
  }; // sem esperar de verdade entre as tentativas
  try {
    return await fn(() => n);
  } finally {
    g.fetch = realFetch;
    g.setTimeout = realTimeout;
  }
}
const gem = { apiKey: "k", model: "m" };

test("callGemini: devolve o JSON da resposta", async () => {
  await withFetch([() => apiReply(200, okBody({ a: 1 }))], async () => {
    assert.deepEqual(await callGemini(gem, "oi", {}), { a: 1 });
  });
});

test("callGemini: tenta de novo quando o Gemini está sobrecarregado (503) e acaba funcionando", async () => {
  await withFetch(
    [
      () => apiReply(503, "overloaded"),
      () => apiReply(503, "overloaded"),
      () => apiReply(200, okBody({ ok: true })),
    ],
    async (calls) => {
      assert.deepEqual(await callGemini(gem, "oi", {}), { ok: true });
      assert.equal(calls(), 3);
    },
  );
});

test("callGemini: desiste depois de 5 tentativas em cada modelo, quando todos seguem em 503", async () => {
  await withFetch([() => apiReply(503, "overloaded")], async (calls) => {
    await assert.rejects(() => callGemini(gem, "oi", {}), TransientError);
    assert.equal(calls(), 15, "5 tentativas no principal + 5 em cada um dos 2 modelos reservas");
  });
});

test("callGemini: modelo que saiu do ar (404) passa para o modelo reserva", async () => {
  const visto: string[] = [];
  await withFetch(
    [
      (url?: string) => {
        visto.push(String(url));
        return (url ?? "").includes("flash-lite")
          ? apiReply(200, okBody({ ok: true }))
          : apiReply(404, "no longer available");
      },
    ],
    async () => {
      assert.deepEqual(await callGemini(gem, "oi", {}), { ok: true });
    },
  );
  assert.equal(visto.filter((u) => u.includes("flash-lite")).length, 1);
  assert.equal(visto.length, 2, "não repete o 404: troca de modelo na hora");
});

test("callGemini: quando o modelo principal segue em 503, usa o modelo reserva", async () => {
  const visto: string[] = [];
  await withFetch(
    [
      (url?: string) => {
        visto.push(String(url));
        return (url ?? "").includes("flash-lite")
          ? apiReply(200, okBody({ ok: true }))
          : apiReply(503, "overloaded");
      },
    ],
    async () => {
      assert.deepEqual(await callGemini(gem, "oi", {}), { ok: true });
    },
  );
  assert.equal(visto.filter((u) => u.includes("flash-lite")).length, 1);
});
test("callGemini: limite de uso (429) vira QuotaError na hora, sem repetir", async () => {
  await withFetch([() => apiReply(429, "quota")], async (calls) => {
    await assert.rejects(() => callGemini(gem, "oi", {}), QuotaError);
    assert.equal(calls(), 1);
  });
});

test("callGemini: resposta com JSON inválido ou vazia é tratada como falha passageira", async () => {
  await withFetch(
    [
      () =>
        apiReply(200, {
          candidates: [{ content: { parts: [{ text: "{quebrado" }] }, finishReason: "MAX_TOKENS" }],
        }),
    ],
    async () => {
      await assert.rejects(() => callGemini(gem, "oi", {}), TransientError);
    },
  );
  await withFetch([() => apiReply(200, { candidates: [] })], async () => {
    await assert.rejects(() => callGemini(gem, "oi", {}), TransientError);
  });
});

test("callGemini: erro de chave ou de pedido (400/403) sobe direto, sem repetir", async () => {
  await withFetch([() => apiReply(403, "API key not valid")], async (calls) => {
    await assert.rejects(
      () => callGemini(gem, "oi", {}),
      (e: Error) =>
        !(e instanceof TransientError) && !(e instanceof QuotaError) && /403/.test(e.message),
    );
    assert.equal(calls(), 1);
  });
});

// ---------------------------------------------------------------- ciclo completo de um nicho (banco e Gemini falsos)
async function inWorld<T>(
  opts: {
    niche?: Record<string, unknown>;
    settings?: Record<string, unknown>;
    gem?: Record<string, string>;
    seed?: (db: Record<string, any[]>) => void;
    env?: Record<string, string>;
  },
  fn: (w: { st: any; ctx: any }) => Promise<T>,
): Promise<T> {
  const db = freshDb(opts.settings);
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(0, 9)), created_at: iso(D(-5, 9)), ...opts.niche }),
  );
  opts.seed?.(db);
  const st: any = { now: D(0, 9), db, idc: 0, lock: 0, calls: 0 };
  const realFetch = g.fetch;
  const realTimeout = g.setTimeout;
  const savedEnv: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(opts.env ?? {})) {
    savedEnv[k] = process.env[k];
    process.env[k] = v;
  }
  g.__SIM = { st };
  g.fetch = createFakeGemini({ st, behaviors: opts.gem ?? {} });
  g.setTimeout = (cb: () => void) => {
    queueMicrotask(cb);
    return 0;
  };
  try {
    const ctx = {
      db: createClient(),
      gemini: gem,
      niche: db.niches[0],
      settings: db.site_settings[0],
      source: "robot" as const,
    };
    return await fn({ st, ctx });
  } finally {
    g.fetch = realFetch;
    g.setTimeout = realTimeout;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("ciclo completo: ideias, tópicos, artigo em seções, tags e tópico marcado como usado", async () => {
  await inWorld({}, async ({ st, ctx }) => {
    const r = await runNiche(ctx);
    assert.equal(r.status, "published");
    const post = st.db.posts[0];
    assert.match(post.content, /^## Seção um\n\n/, "começa com um título de seção");
    assert.ok((post.content.match(/\n\n/g) ?? []).length >= 10, "parágrafos separados");
    assert.equal(st.db.ideas.length, 5);
    assert.equal(st.db.subtopics.filter((s: any) => s.status === "used").length, 1);
    assert.equal(st.db.post_tags.length, 2);
    assert.ok(post.word_count >= 1200);
  });
});

test("links internos: o inventado é removido (fica só o texto) e o válido continua", async () => {
  await inWorld({ gem: { "*": "links" } }, async ({ st, ctx }) => {
    await runNiche(ctx); // 1º artigo: nenhum link válido ainda
    await runNiche(ctx); // 2º artigo: pode linkar o 1º
    const [primeiro, segundo] = st.db.posts;
    assert.ok(
      !primeiro.content.includes("/post/nao-existe") &&
        !segundo.content.includes("/post/nao-existe"),
    );
    assert.ok(segundo.content.includes(`](/post/${primeiro.slug}/)`), "link válido sai com barra final canônica");
    assert.ok(segundo.content.includes("veja ruim e "), "o texto do link inventado ficou");
  });
});

test("idioma: caracteres de outro alfabeto são detectados; português com acentos, números e R$ passa limpo", () => {
  // O erro real que chegou a publicar: "set십" no lugar de "sete".
  assert.deepEqual(foreignChars("Por que o salário parece sumir em menos de set십 horas?"), ["십"]);
  assert.deepEqual(foreignWords("Por que o salário parece sumir em menos de set십 horas?"), [
    "set십",
  ]);
  assert.deepEqual(foreignChars("Привет"), ["П", "р", "и", "в", "е", "т"], "cirílico");
  assert.deepEqual(foreignChars("こんにちは"), ["こ", "ん", "に", "ち", "は"], "japonês");
  assert.deepEqual(
    foreignChars("ｓｅｔｅ"),
    ["ｓ", "ｅ", "ｔ"],
    "largura total (letra disfarçada)",
  );
  assert.deepEqual(
    foreignChars("São Paulo — R$ 65,78 (19,1%) em 2026. Orçamento, aluguel e dívidas."),
    [],
  );
  assert.deepEqual(foreignChars(""), []);
  // Limite conhecido: trocar letra por dígito ("s3te") não é detectável por regex sem
  // barrar termos legítimos ("2026", "R$ 1.299", "4K") — isso fica só no prompt, proibido.
  assert.deepEqual(foreignChars("s3te"), []);
});

test("idioma: artigo com caractere de outro idioma é refeito e publica limpo", async () => {
  await inWorld({ gem: { "*": "estrangeiro" } }, async ({ st, ctx }) => {
    assert.equal((await runNiche(ctx)).status, "published");
    const post = st.db.posts[0];
    assert.ok(
      !post.content.includes("십") && !post.title.includes("십"),
      "nenhum caractere coreano no ar",
    );
    assert.ok(
      st.db.pipeline_runs.some((x: any) => /outro idioma na 1ª versão, refeito/.test(x.message)),
      "a retentativa fica registrada",
    );
  });
});

test("idioma: se o modelo insistir no caractere estrangeiro, o artigo espera revisão e não publica com o erro", async () => {
  await inWorld({ gem: { "*": "estrangeiro-sempre" } }, async ({ st, ctx }) => {
    assert.equal((await runNiche(ctx)).status, "pending");
    assert.equal(st.db.posts[0].status, "pending");
    assert.ok(
      st.db.posts[0].content.includes("십"),
      "o texto fica salvo para revisão humana, não some",
    );
    assert.ok(
      st.db.pipeline_runs.some((x: any) => /caracteres de outro idioma/.test(x.message)),
      "o motivo fica registrado",
    );
  });
});

test("portão de qualidade: texto curto publica com aviso quando a revisão está desligada", async () => {
  await inWorld({ gem: { "*": "curto" } }, async ({ st, ctx }) => {
    const r = await runNiche(ctx);
    assert.equal(r.status, "published", r.motivo);
    assert.equal(st.db.posts[0].status, "published");
    assert.ok(
      st.db.pipeline_runs.some((x: any) => /texto curto \(\d+ de/.test(x.message)),
      "o aviso fica registrado",
    );
  });
});

test("portão de qualidade: texto incompleto (menos de 40% do mínimo) espera revisão mesmo com a revisão desligada", async () => {
  await inWorld({ niche: { min_words: 3000 }, gem: { "*": "curto" } }, async ({ st, ctx }) => {
    assert.equal((await runNiche(ctx)).status, "pending");
    assert.equal(st.db.posts[0].status, "pending");
  });
});

test("tema sensível: sempre revisão, com o aviso configurado no fim (sem repetir)", async () => {
  await inWorld(
    { niche: { sensitive: true }, settings: { sensitive_disclaimer: "Procure um profissional." } },
    async ({ st, ctx }) => {
      assert.equal((await runNiche(ctx)).status, "pending");
      const post = st.db.posts[0];
      assert.ok(post.content.trimEnd().endsWith("> **Aviso:** Procure um profissional."));
      assert.equal(post.content.split("Procure um profissional.").length - 1, 1);
    },
  );
});

test("nicho com 'revisar antes de publicar' nunca publica sozinho", async () => {
  await inWorld({ niche: { require_review: true } }, async ({ ctx }) => {
    assert.equal((await runNiche(ctx)).status, "pending");
  });
});

test("sem repetir: se uma execução anterior salvou o post e caiu, o tópico é só marcado como usado e passa-se ao próximo", async () => {
  await inWorld({}, async ({ st, ctx }) => {
    await runNiche(ctx); // cria ideias, tópicos e o 1º post
    const primeiro = st.db.subtopics.find((s: any) => s.status === "used");
    // simula a queda: o tópico seguinte já tem post, mas continuou "new"
    const seguinte = st.db.subtopics.find((s: any) => s.status === "new");
    st.db.posts.push({
      id: "pOrfao",
      niche_id: "n-Financas",
      subtopic_id: seguinte.id,
      title: "x",
      slug: "x",
      excerpt: "x",
      status: "published",
      content: "x",
      word_count: 1,
    });
    await runNiche(ctx);
    assert.equal(st.db.subtopics.find((s: any) => s.id === seguinte.id).status, "used");
    const porTopico: Record<string, number> = {};
    for (const p of st.db.posts)
      if (p.subtopic_id) porTopico[p.subtopic_id] = (porTopico[p.subtopic_id] ?? 0) + 1;
    assert.ok(
      Object.values(porTopico).every((n) => n === 1),
      "nenhum tópico com dois posts",
    );
    assert.ok(primeiro);
  });
});

test("falha ao gravar as tags não derruba o post (ele fica salvo e o tópico, usado)", async () => {
  await inWorld({ env: { SIM_FAIL_TAGS: "1" } }, async ({ st, ctx }) => {
    assert.equal((await runNiche(ctx)).status, "published");
    assert.equal(st.db.posts.length, 1);
    assert.equal(st.db.subtopics.filter((s: any) => s.status === "used").length, 1);
    assert.ok(st.db.pipeline_runs.some((r: any) => r.step === "tags" && r.status === "error"));
  });
});

test("ideias repetidas: o pipeline tenta de novo pedindo temas diferentes", async () => {
  const seed = (db: Record<string, any[]>) => {
    db.ideas = [1, 2, 3, 4, 5].map((k) => ({
      id: "i" + k,
      niche_id: "n-Financas",
      title: `Financas ideia ${k}`,
      summary: "",
      status: "used",
      created_at: iso(D(-3, 9)),
    }));
  };
  await inWorld({ gem: { "*": "dup1" }, seed }, async ({ st, ctx }) => {
    assert.equal((await runNiche(ctx)).status, "published");
    assert.ok(st.db.ideas.length > 5);
  });
});

test("reestruturação de artigo achatado: devolve Markdown com quebras; se perder texto, mantém o original (erro)", async () => {
  const flat = "palavra ".repeat(1500).trim();
  await inWorld({}, async () => {
    const md = await reformatFlatContent(gem, flat);
    assert.ok((md.match(/\n/g) ?? []).length >= 4);
    assert.ok(md.split(/\s+/).filter(Boolean).length >= 1500 * 0.85);
  });
  await inWorld({ gem: { "*": "perde" } }, async () => {
    await assert.rejects(() => reformatFlatContent(gem, flat), /perdeu texto/);
  });
});

test("mixedTitle: título com dois assuntos é detectado; comparação e nome duplo não", () => {
  assert.equal(mixedTitle("Ordem dos Filmes de Naruto Shippuden e Segredos do Sharingan"), true);
  assert.equal(
    mixedTitle("Deidara e a Akatsuki: quem é o membro mais subestimado?"),
    false,
    "comparação/um assunto",
  );
  assert.equal(mixedTitle("Naruto e Sasuke: diferenças de poder"), false, "comparação explícita");
  assert.equal(mixedTitle("Naruto Shippuden: guia de episódios canônicos"), false, "um assunto");
  assert.equal(
    mixedTitle("O Deus Voador do Trovão e o Sharingan"),
    false,
    "lados curtos demais para serem dois temas",
  );
  assert.equal(mixedTitle("Itachi: o preço do Mangekyo Sharingan"), false);
  assert.equal(mixedTitle(""), false);
});

test("imageTextIssue: recusa texto, ano errado e moeda estrangeira; aprova foto limpa", () => {
  assert.equal(
    imageTextIssue("Scrabble tiles spelling 'Enero 2025' on a yellow background", "", 2026),
    "ano 2025",
  );
  assert.equal(
    imageTextIssue("A person writing on a document at a tidy desk", "financial planning", 2026),
    "texto/letra na imagem",
  );
  assert.equal(
    imageTextIssue("Poster with a quote on the wall", "living room", 2026),
    "texto/letra na imagem",
  );
  assert.equal(
    imageTextIssue(
      "Spacious modern studio apartment with open kitchen",
      "studio apartment interior",
      2026,
    ),
    "",
  );
  assert.equal(imageTextIssue("", "", 2026), "");
  assert.equal(imageTextIssue("Folded banknotes on a table", "money", 2026), "moeda estrangeira");
  assert.equal(
    imageTextIssue("Notebook and pen 2026", "planning", 2026),
    "texto/letra na imagem",
    "ano certo não salva o texto",
  );
});

test("auditoria: rejeição genérica e ano divergente continuam segurando a publicação", async () => {
  for (const behavior of ["reprovar", "ano-antigo"]) {
    await inWorld({ gem: { "*": behavior } }, async ({ st, ctx }) => {
      const result = await runNiche(ctx);
      assert.equal(result.status, "pending", behavior);
      const post = st.db.posts[0];
      assert.equal(post.published_at, null);
      assert.equal(post.hero_facts.length, 3);
      if (behavior === "ano-antigo") assert.match(post.title, /2021/);
    });
  }
});

test("autocorreção: afirmação pontual sem prova é saneada, reaudita e publica", async () => {
  for (const behavior of ["meta-errada", "perda-inss", "mei", "sem-prova", "estatistica"]) {
    await inWorld({ gem: { "*": behavior } }, async ({ st, ctx }) => {
      const result = await runNiche(ctx);
      assert.equal(result.status, "published", behavior);
      const post = st.db.posts[0];
      assert.equal(post.hero_facts.length, 3, behavior);
      assert.doesNotMatch(post.content, /80\s*%|prazo é de 9 dias|DAS inteiro do MEI custa/, behavior);
      assert.doesNotMatch(post.meta_description, /12\s*%/);
      assert.doesNotMatch(post.excerpt, /perde a qualidade de segurado imediatamente/);
    });
  }
});

test("destaque falso no bloco de números é auditado e segura a publicação", async () => {
  await inWorld({ gem: { "*": "fato-falso" } }, async ({ st, ctx }) => {
    const result = await runNiche(ctx);
    assert.equal(result.status, "pending");
    assert.equal(st.db.posts[0].hero_facts.length, 3);
  });
});

test("auditoria tecnicamente indisponível + determinístico limpo publica com aviso e causa", async () => {
  for (const behavior of ["auditoria429", "incompleta", "duplicada"]) {
    await inWorld({ gem: { "*": behavior } }, async ({ st, ctx }) => {
      const result = await runNiche(ctx);
      assert.equal(result.status, "published", behavior);
      assert.ok(
        st.db.pipeline_runs.some((x: any) =>
          /publicado sem auditoria do modelo \(indisponível:/.test(x.message),
        ),
        `${behavior}: aviso com causa registrada`,
      );
    });
  }
});

test("exemplo fictício declarado não bloqueia e título sem acento é corrigido", async () => {
  await inWorld({ gem: { "*": "exemplo-ficticio" } }, async ({ st, ctx }) => {
    const r = await runNiche(ctx);
    assert.equal(
      r.status,
      "published",
      `${r.motivo} | ${st.db.pipeline_runs.map((x: any) => x.message).join(" || ")}`,
    );
    assert.match(st.db.posts[0].content, /Exemplo fictício/);
    assert.match(st.db.posts[0].content, /R\$ 1\.500/);
  });
  await inWorld({ gem: { "*": "titulo-sem-acento" } }, async ({ st, ctx }) => {
    assert.equal((await runNiche(ctx)).status, "published");
    assert.equal(st.db.posts[0].title, "Dívidas e salário: como organizar o orçamento");
  });
});

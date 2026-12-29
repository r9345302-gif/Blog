import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildIllustratedCoverPrompt,
  capaPrecisaRegenerarUmaVez,
  capaTemTexto,
  cenaSeguraCapa,
  cloudflareConfig,
  generateCloudflare,
  imageProvider,
  capaGuiaPrecisaRegenerar,
  GUIA_DESTAQUE_SLUG,
  isPexelsCover,
  makeCovers,
  PAUTA_COVER_STYLE,
  redactSecrets,
  validateGeneratedImage,
} from "../covers.ts";

/** JPEG de verdade (1024x1024) via sharp; sem sharp, cabeçalho JPEG válido + enchimento. */
async function fakeJpeg(): Promise<Buffer> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp({
      create: { width: 1024, height: 1024, channels: 3, background: { r: 217, g: 72, b: 15 } },
    })
      .jpeg()
      .toBuffer();
  } catch {
    const head = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x00, 0x04, 0x00, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
    return Buffer.concat([head, Buffer.alloc(9000, 1)]);
  }
}

function fakeDb(posts: Record<string, unknown>[]) {
  const runs: Record<string, unknown>[] = [];
  const uploads: string[] = [];
  class Q {
    mode = "select";
    payload: any = null;
    head = false;
    table: string;
    eqs: [string, unknown][] = [];
    ors: string[] = [];
    constructor(table: string) { this.table = table; }
    select(_c?: string, o: any = {}) { this.head = !!o.head; return this; }
    eq(col: string, val: unknown) { this.eqs.push([col, val]); return this; }
    or(expr: string) { this.ors.push(expr); return this; }
    in() { return this; }
    gte() { return this; }
    like() { return this; }
    order() { return this; }
    limit() { return this; }
    update(v: any) { this.mode = "update"; this.payload = v; return this; }
    insert(v: any) { this.mode = "insert"; this.payload = v; return this; }
    matches(p: any) {
      for (const [col, val] of this.eqs) if (col in p && p[col] !== val) return false;
      for (const expr of this.ors) {
        const ok = expr.split(",").some((part) => {
          if (part === "cover_url.eq.") return !p.cover_url;
          if (part.startsWith("cover_credit.ilike.")) return /pexels/i.test(String(p.cover_credit ?? ""));
          if (part.startsWith("cover_url.ilike.")) return /images\.pexels\.com/i.test(String(p.cover_url ?? ""));
          return true;
        });
        if (!ok) return false;
      }
      return true;
    }
    then(resolve: any) {
      if (this.mode === "update") {
        for (const p of posts) if (this.matches(p)) Object.assign(p, this.payload);
        return resolve({ data: null, error: null });
      }
      if (this.mode === "insert") {
        runs.push(this.payload);
        return resolve({ data: null, error: null });
      }
      if (this.head) return resolve({ data: null, count: 0, error: null });
      return resolve({ data: this.table === "posts" ? posts.filter((p) => this.matches(p)) : [], error: null });
    }
  }
  return {
    runs,
    uploads,
    from: (t: string) => new Q(t),
    storage: {
      from: () => ({
        upload: async (path: string) => { uploads.push(path); return { data: { path }, error: null }; },
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/post-images/${path}` } }),
      }),
    },
  };
}

const post = () => ({
  id: "p1",
  niche_id: "n1",
  title: "Reserva de emergência sem aperto",
  slug: "reserva-de-emergencia",
  excerpt: "Como montar a reserva.",
  cover_hint: "glass jar with coins and a small plant growing",
  photo_keyword: "savings jar coins",
  cover_url: "",
  niche: { name: "Bolso", image_source: "stock" },
});

const baseOpts = (db: any, extra: Record<string, unknown> = {}) => ({
  db,
  apiKey: "gemini-test",
  textModel: "gemini-test",
  imageModel: "gemini-test-image",
  settings: { language: "pt-BR", cover_images: true },
  maxPerRun: 2,
  maxPerDay: 20,
  hasTime: () => true,
  pexelsKey: "pexels-test",
  ...extra,
});

const pexelsOk = async () =>
  new Response(
    JSON.stringify({ photos: [{ src: { large2x: "https://images.pexels.com/a.jpg", medium: "https://images.pexels.com/a-thumb.jpg" }, alt: "jar", photographer: "Ana" }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );

test("prompt da capa: estilo fixo do Pauta, assunto em inglês e sem texto na imagem", () => {
  const prompt = buildIllustratedCoverPrompt("glass jar with coins and a small plant");
  assert.ok(prompt.includes(PAUTA_COVER_STYLE));
  assert.ok(prompt.includes("burnt orange"));
  assert.ok(prompt.includes("thick black outlines"));
  assert.ok(prompt.includes("glass jar with coins"));
  assert.ok(prompt.includes("no text, no letters"));
  assert.ok(prompt.includes("no numbers, no digits"));
});

test("secrets da Cloudflare: nome oficial CLOUDFLARE_API_TOKEN e alias antigo aceito", () => {
  assert.deepEqual(cloudflareConfig({ CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" }), { accountId: "acc", token: "tok" });
  assert.deepEqual(cloudflareConfig({ CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_AI_TOKEN: "old" }), { accountId: "acc", token: "old" });
  assert.equal(cloudflareConfig({ CLOUDFLARE_ACCOUNT_ID: "acc" }), null);
  assert.equal(imageProvider({ CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" }), "cloudflare");
  assert.equal(imageProvider({}), "gemini");
});

test("validação: erro disfarçado, imagem pequena e dimensões mínimas são recusados", async () => {
  assert.throws(() => validateGeneratedImage(Buffer.from(JSON.stringify({ error: "nope" }).repeat(500)), "image/jpeg"));
  assert.throws(() => validateGeneratedImage(Buffer.alloc(100, 1), "image/jpeg"));
  const ok = validateGeneratedImage(await fakeJpeg(), "image/jpeg");
  assert.equal(ok.mime, "image/jpeg");
  assert.ok(ok.width >= 512 && ok.height >= 288);
});

test("sucesso: Cloudflare gera, sobe pro Storage e grava crédito Ilustração: Pauta", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const jpeg = await fakeJpeg();
  let seenUrl = "";
  let seenBody: any = null;
  const fetchImpl = async (url: any, init: any) => {
    if (String(url).includes("generativelanguage")) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ has_text: false }) }] } }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    seenUrl = String(url);
    seenBody = JSON.parse(init.body);
    assert.equal(init.headers.Authorization, "Bearer tok");
    return new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.ok(seenUrl.includes("/accounts/acc/ai/run/@cf/black-forest-labs/flux-1-schnell"));
  assert.ok(seenBody.prompt.includes("burnt orange"));
  assert.equal(seenBody.steps, 8); // máximo do FLUX schnell, cabe na cota gratuita
  assert.equal(seenBody.width, undefined); // FLUX schnell não aceita width/height
  assert.ok(db.uploads.some((u) => u.startsWith("covers/reserva-de-emergencia.")));
  assert.ok(String((posts[0] as any).cover_url).includes("covers/reserva-de-emergencia."));
  assert.equal((posts[0] as any).cover_credit, "Ilustração: Pauta");
  assert.ok(String((posts[0] as any).cover_alt).includes("Reserva de emergência"));
  assert.ok(db.runs.some((r: any) => String(r.message).includes("capa ilustrada via cloudflare")));
});

test("fallback sem secret: IMAGE_PROVIDER=cloudflare sem chave cai pro Pexels e publica", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const fetchImpl = async (url: any) => {
    assert.ok(String(url).includes("api.pexels.com"));
    return pexelsOk();
  };
  const made = await makeCovers(baseOpts(db, { env: { IMAGE_PROVIDER: "cloudflare" }, fetchImpl }) as any);
  assert.equal(made, 1);
  assert.equal((posts[0] as any).cover_url, "https://images.pexels.com/a.jpg");
  assert.equal((posts[0] as any).cover_credit, "Foto: Ana / Pexels");
  assert.ok(db.runs.some((r: any) => String(r.message).includes("fallback pexels")));
});

test("fallback com erro da Cloudflare: 500 vira foto do Pexels, sem quebrar", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const fetchImpl = async (url: any) =>
    String(url).includes("api.cloudflare.com")
      ? new Response("boom", { status: 500 })
      : pexelsOk();
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.equal((posts[0] as any).cover_credit, "Foto: Ana / Pexels");
});

test("fallback com imagem inválida da Cloudflare: JSON disfarçado não vira capa", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const junk = Buffer.from(JSON.stringify({ error: "not an image" }).repeat(600)).toString("base64");
  const fetchImpl = async (url: any) =>
    String(url).includes("api.cloudflare.com")
      ? new Response(JSON.stringify({ success: true, result: { image: junk } }), { status: 200 })
      : pexelsOk();
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.equal((posts[0] as any).cover_url, "https://images.pexels.com/a.jpg");
  await assert.rejects(
    generateCloudflare("x", { CLOUDFLARE_ACCOUNT_ID: "a", CLOUDFLARE_API_TOKEN: "t" }, (async () =>
      new Response(JSON.stringify({ success: false, errors: [{ message: "quota" }] }), { status: 200 })) as any),
    /Cloudflare recusou/,
  );
});

test("sem Pexels e Cloudflare fora: registra erro, não lança e artigo fica sem capa", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const fetchImpl = async () => new Response("boom", { status: 503 });
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
    pexelsKey: null,
  }) as any);
  assert.equal(made, 0);
  assert.equal((posts[0] as any).cover_url, "");
  assert.ok(db.runs.some((r: any) => r.status === "error"));
});

test("chave no banco vence secret do ambiente; par incompleto não mistura origens", () => {
  const db = { accountId: "acc-banco", token: "tok-banco" };
  const env = { CLOUDFLARE_ACCOUNT_ID: "acc-env", CLOUDFLARE_API_TOKEN: "tok-env" };
  assert.deepEqual(cloudflareConfig(env, db), { accountId: "acc-banco", token: "tok-banco" });
  assert.deepEqual(cloudflareConfig(env, { accountId: "acc-banco" }), { accountId: "acc-env", token: "tok-env" });
  assert.deepEqual(cloudflareConfig({}, db), { accountId: "acc-banco", token: "tok-banco" });
  assert.equal(cloudflareConfig({}, { token: "tok-banco" }), null);
  assert.equal(imageProvider({}, db), "cloudflare");
  assert.equal(imageProvider({}, null), "gemini");
});

test("sucesso lendo a chave do banco, sem nenhum secret no ambiente", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const jpeg = await fakeJpeg();
  let seenUrl = "";
  const fetchImpl = async (url: any, init: any) => {
    if (String(url).includes("generativelanguage")) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ has_text: false }) }] } }] }), { status: 200 });
    }
    seenUrl = String(url);
    assert.equal(init.headers.Authorization, "Bearer " + "tok-banco-secreto");
    return new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const made = await makeCovers(baseOpts(db, {
    env: {},
    cloudflare: { accountId: "acc-banco", token: "tok-banco-secreto" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.ok(seenUrl.includes("/accounts/acc-banco/ai/run/@cf/black-forest-labs/flux-1-schnell"));
  assert.equal((posts[0] as any).cover_credit, "Ilustração: Pauta");
  assert.ok(!JSON.stringify(db.runs).includes("tok-banco-secreto"));
});

test("erro da Cloudflare com chave do banco: fallback Pexels e token fora do log", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const fetchImpl = async (url: any) =>
    String(url).includes("api.cloudflare.com")
      ? new Response("falhou com tok-banco-secreto na mensagem", { status: 500 })
      : pexelsOk();
  const made = await makeCovers(baseOpts(db, {
    env: {},
    cloudflare: { accountId: "acc-banco", token: "tok-banco-secreto" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.equal((posts[0] as any).cover_credit, "Foto: Ana / Pexels");
  assert.ok(!JSON.stringify(db.runs).includes("tok-banco-secreto"));
  assert.equal(redactSecrets("a tok-banco-secreto b", ["tok-banco-secreto"]), "a [oculto] b");
});

test("isPexelsCover: só foto do Pexels é candidata; ilustrada/manual/vazia nunca", () => {
  assert.equal(isPexelsCover({ cover_url: "https://images.pexels.com/a.jpg", cover_credit: "Foto: Ana / Pexels" }), true);
  assert.equal(isPexelsCover({ cover_url: "https://x.supabase.co/covers/a.webp", cover_credit: "Foto: Ana / Pexels" }), true);
  assert.equal(isPexelsCover({ cover_url: "https://x.supabase.co/covers/a.webp", cover_credit: "Ilustração: Pauta" }), false);
  assert.equal(isPexelsCover({ cover_url: "https://x.supabase.co/covers/manual.jpg", cover_credit: "Foto: Augusto" }), false);
  assert.equal(isPexelsCover({ cover_url: "", cover_credit: "Foto: Ana / Pexels" }), false);
});

const postPexels = () => ({
  ...post(),
  cover_url: "https://images.pexels.com/consignado.jpg",
  cover_credit: "Foto: Ana / Pexels",
});

test("troca automática: capa do fallback Pexels vira ilustração na manutenção", async () => {
  const posts = [postPexels()];
  const db = fakeDb(posts);
  const jpeg = await fakeJpeg();
  const fetchImpl = async (url: any) => {
    assert.ok(String(url).includes("api.cloudflare.com"), "troca não chama o Pexels de novo");
    return new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.ok(String((posts[0] as any).cover_url).includes("covers/reserva-de-emergencia."));
  assert.equal((posts[0] as any).cover_credit, "Ilustração: Pauta");
  assert.ok(db.runs.some((r: any) => String(r.message).includes("capa do Pexels substituída por ilustração")));
});

test("troca que falha de novo mantém a foto do Pexels (nunca fica sem capa)", async () => {
  const posts = [postPexels()];
  const db = fakeDb(posts);
  const fetchImpl = async (url: any) => {
    assert.ok(!String(url).includes("api.pexels.com"), "não troca foto por foto");
    return new Response("boom", { status: 500 });
  };
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 0);
  assert.equal((posts[0] as any).cover_url, "https://images.pexels.com/consignado.jpg");
  assert.equal((posts[0] as any).cover_credit, "Foto: Ana / Pexels");
  assert.ok(db.runs.some((r: any) => r.status === "error"));
});

test("fallback mantido: cota da Cloudflare estourada cai pro Pexels e publica", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const fetchImpl = async (url: any) =>
    String(url).includes("api.cloudflare.com") ? new Response("quota", { status: 429 }) : pexelsOk();
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.equal((posts[0] as any).cover_credit, "Foto: Ana / Pexels");
  assert.ok(db.runs.some((r: any) => String(r.message).includes("fallback pexels")));
});

test("capa ilustrada e capa manual não são trocadas nem gastam cota", async () => {
  const posts = [
    { ...post(), id: "p1", cover_url: "https://x.supabase.co/covers/a.webp", cover_credit: "Ilustração: Pauta" },
    { ...post(), id: "p2", slug: "manual", cover_url: "https://x.supabase.co/covers/manual.jpg", cover_credit: "Foto: Augusto" },
  ];
  const db = fakeDb(posts);
  const fetchImpl = async () => { throw new Error("não deveria chamar rede"); };
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
  }) as any);
  assert.equal(made, 0);
  assert.equal((posts[0] as any).cover_credit, "Ilustração: Pauta");
  assert.equal((posts[1] as any).cover_credit, "Foto: Augusto");
});

test("capa do guia em destaque regenera uma vez (URL v2 tira da fila)", () => {
  assert.equal(capaGuiaPrecisaRegenerar({ slug: GUIA_DESTAQUE_SLUG, cover_url: "https://x/covers/guia.webp" }), true);
  assert.equal(capaGuiaPrecisaRegenerar({ slug: GUIA_DESTAQUE_SLUG, cover_url: "https://x/covers/guia-v2.webp" }), false);
  assert.equal(capaGuiaPrecisaRegenerar({ slug: "outro", cover_url: "https://x/covers/outro.webp" }), false);
});

test("cena segura: superfície de escrita sai da cena antes do prompt (BAANK/SALK MAW)", () => {
  const cena = cenaSeguraCapa('a bank building with a "BAANK" sign, calculator, credit card and dollar sign coins');
  assert.ok(!/bank|sign|calculator|credit card|dollar|BAANK/i.test(cena), cena);
  const pt = cenaSeguraCapa("prédio do banco com placa, fatura e cartão");
  assert.ok(!/banco|placa|fatura|cartão/i.test(pt), pt);
  const prompt = buildIllustratedCoverPrompt("bank building facade with signage and a calendar");
  assert.ok(!/bank building|signage|calendar/i.test(prompt.split("Absolutely")[0]!), prompt);
  assert.ok(prompt.includes("Absolutely no writing of any kind"));
  assert.ok(prompt.includes("pseudo-text scribbles"));
  assert.ok(prompt.includes("Every surface is completely blank"));
});

test("conferência visual: has_text do Gemini; erro vira null e não bloqueia", async () => {
  const img = { data: Buffer.alloc(9000, 1), mime: "image/jpeg" };
  const sim = async () =>
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ has_text: true, evidence: "BAANK" }) }] } }] }), { status: 200 });
  assert.equal(await capaTemTexto("k", "m", img, sim as any), true);
  const erro = async () => new Response("boom", { status: 500 });
  assert.equal(await capaTemTexto("k", "m", img, erro as any), null);
  assert.equal(await capaTemTexto("", "m", img, sim as any), null);
});

test("texto detectado na capa regenera uma vez com cena genérica segura", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const jpeg = await fakeJpeg();
  let geracoes = 0;
  const prompts: string[] = [];
  const fetchImpl = async (url: any, init: any) => {
    assert.ok(String(url).includes("api.cloudflare.com"));
    geracoes++;
    prompts.push(JSON.parse(init.body).prompt);
    return new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), { status: 200 });
  };
  let conferencias = 0;
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
    checkCoverText: async () => ++conferencias === 1,
  }) as any);
  assert.equal(made, 1);
  assert.equal(geracoes, 2);
  assert.ok(prompts[1]!.includes("plain blank coins"));
  assert.equal((posts[0] as any).cover_credit, "Ilustração: Pauta");
});

test("texto detectado duas vezes cai no fallback Pexels, nunca publica a capa errada", async () => {
  const posts = [post()];
  const db = fakeDb(posts);
  const jpeg = await fakeJpeg();
  const fetchImpl = async (url: any) =>
    String(url).includes("api.cloudflare.com")
      ? new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), { status: 200 })
      : pexelsOk();
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" },
    fetchImpl,
    checkCoverText: async () => true,
  }) as any);
  assert.equal(made, 1);
  assert.equal((posts[0] as any).cover_credit, "Foto: Ana / Pexels");
});

test("consignado com BAANK regenera uma vez; guia v2 limpa fica fora da fila", () => {
  const slug = "emprestimo-consignado-vale-a-pena-para-quitar-cartao";
  assert.equal(capaPrecisaRegenerarUmaVez({ slug, cover_url: `https://x/covers/${slug}.webp` }), true);
  assert.equal(capaPrecisaRegenerarUmaVez({ slug, cover_url: `https://x/covers/${slug}-v2.webp` }), false);
  assert.equal(capaPrecisaRegenerarUmaVez({ slug: GUIA_DESTAQUE_SLUG, cover_url: "https://x/covers/guia-v2.webp" }), false);
  assert.equal(capaPrecisaRegenerarUmaVez({ slug: "outro", cover_url: "https://x/covers/outro.webp" }), false);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildIllustratedCoverPrompt,
  cloudflareConfig,
  generateCloudflare,
  imageProvider,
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
    constructor(table: string) { this.table = table; }
    select(_c?: string, o: any = {}) { this.head = !!o.head; return this; }
    eq() { return this; }
    in() { return this; }
    gte() { return this; }
    like() { return this; }
    order() { return this; }
    limit() { return this; }
    update(v: any) { this.mode = "update"; this.payload = v; return this; }
    insert(v: any) { this.mode = "insert"; this.payload = v; return this; }
    then(resolve: any) {
      if (this.mode === "update") {
        for (const p of posts) Object.assign(p, this.payload);
        return resolve({ data: null, error: null });
      }
      if (this.mode === "insert") {
        runs.push(this.payload);
        return resolve({ data: null, error: null });
      }
      if (this.head) return resolve({ data: null, count: 0, error: null });
      return resolve({ data: this.table === "posts" ? posts : [], error: null });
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
  assert.ok(prompt.includes("No text, no letters, no numbers"));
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
    seenUrl = String(url);
    seenBody = JSON.parse(init.body);
    assert.equal(init.headers.Authorization, "Bearer tok-test");
    return new Response(JSON.stringify({ success: true, result: { image: jpeg.toString("base64") } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const made = await makeCovers(baseOpts(db, {
    env: { CLOUDFLARE_ACCOUNT_ID: "acc-test", CLOUDFLARE_API_TOKEN: "tok-test" },
    fetchImpl,
  }) as any);
  assert.equal(made, 1);
  assert.ok(seenUrl.includes("/accounts/acc-test/ai/run/@cf/black-forest-labs/flux-1-schnell"));
  assert.ok(seenBody.prompt.includes("burnt orange"));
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

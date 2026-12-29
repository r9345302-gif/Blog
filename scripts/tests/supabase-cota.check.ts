import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { jobIdempotencyKey } from "../../src/lib/operacao.ts";
import { localCoverPath, localizarCapas, storageUrlsIn } from "../localizar-capas.ts";

const URL_CAPA =
  "https://abc123.supabase.co/storage/v1/object/public/post-images/covers/exemplo-v2.webp";
const URL_THUMB =
  "https://abc123.supabase.co/storage/v1/object/public/post-images/thumbs/exemplo-v2.webp";

test("manutenção espaçada: mesma chave dentro da janela, outra na seguinte", () => {
  const t0 = new Date("2026-12-30T00:10:00Z");
  const t1 = new Date("2026-12-30T05:50:00Z");
  const t2 = new Date("2026-12-30T06:10:00Z");
  assert.equal(jobIdempotencyKey("completar_fatos", t0), jobIdempotencyKey("completar_fatos", t1));
  assert.notEqual(jobIdempotencyKey("completar_fatos", t0), jobIdempotencyKey("completar_fatos", t2));
  assert.equal(jobIdempotencyKey("radar", t0), jobIdempotencyKey("radar", t1));
  // Capas: janela de 3 h.
  assert.notEqual(
    jobIdempotencyKey("capas", t0),
    jobIdempotencyKey("capas", new Date("2026-12-30T03:10:00Z")),
  );
});

test("capas locais: URLs do Storage viram arquivos do Pages e HTML é reescrito", async () => {
  assert.deepEqual(storageUrlsIn(`<img src="${URL_CAPA}"><img src="${URL_CAPA}">`), [URL_CAPA]);
  assert.equal(localCoverPath(URL_THUMB), "capas-local/thumbs/exemplo-v2.webp");

  const out = mkdtempSync(join(tmpdir(), "pauta-capas-"));
  mkdirSync(join(out, "post", "exemplo"), { recursive: true });
  writeFileSync(
    join(out, "index.html"),
    `<meta property="og:image" content="${URL_CAPA}"><img src="${URL_THUMB}">`,
  );
  writeFileSync(join(out, "post", "exemplo", "index.html"), `<img src="${URL_CAPA}">`);

  const fetchFake = async () =>
    new Response(new Uint8Array([1, 2, 3]), { status: 200 }) as never;
  const r = await localizarCapas(out, "https://pautablog.com.br", fetchFake);
  assert.equal(r.baixadas, 2);
  assert.equal(r.falhas, 0);
  const home = readFileSync(join(out, "index.html"), "utf8");
  assert.ok(home.includes("https://pautablog.com.br/capas-local/covers/exemplo-v2.webp"));
  assert.ok(home.includes("https://pautablog.com.br/capas-local/thumbs/exemplo-v2.webp"));
  assert.ok(!home.includes("supabase.co/storage"));
  assert.equal(readFileSync(join(out, "capas-local", "covers", "exemplo-v2.webp")).length, 3);
});

test("capas locais: falha de download mantém a URL original e não derruba", async () => {
  const out = mkdtempSync(join(tmpdir(), "pauta-capas-"));
  writeFileSync(join(out, "index.html"), `<img src="${URL_CAPA}">`);
  const fetchFake = async () => new Response("erro", { status: 500 }) as never;
  const r = await localizarCapas(out, "https://pautablog.com.br", fetchFake);
  assert.equal(r.baixadas, 0);
  assert.equal(r.falhas, 1);
  assert.ok(readFileSync(join(out, "index.html"), "utf8").includes(URL_CAPA));
});

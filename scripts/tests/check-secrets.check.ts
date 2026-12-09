import assert from "node:assert/strict";
import { test } from "node:test";
import { findSecrets, isScannedFile } from "../check-secrets.ts";

// Os valores de teste são montados por pedaços de propósito: se o teste
// contivesse uma chave literal, o próprio check-secrets o sinalizaria.

test("detecta um JWT (formato das chaves do Supabase)", () => {
  const fakeJwt = ["eyJhbGciOi", "InRlc3QiOiJ2YWxvciIsImV4cCI6MX0", "YXNzaW5hdHVyYQ"].join(".");
  const found = findSecrets("src/lib/exemplo.ts", `const key = "${fakeJwt}";`);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.pattern, "jwt");
  assert.equal(found[0]?.line, 1);
});

test("detecta chave do Google montada por pedaços", () => {
  const fake = "AIza" + "A".repeat(35);
  const found = findSecrets("scripts/exemplo.ts", `const k = "${fake}";`);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.pattern, "chave-google");
});

test("detecta atribuição de segredo conhecido com valor", () => {
  const line = "SUPABASE_SERVICE_ROLE_KEY" + " = " + '"' + "x".repeat(20) + '"';
  const found = findSecrets(".github/workflows/exemplo.yml", line);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.pattern, "atribuicao-de-segredo");
});

test("não sinaliza referências a secrets (sem valor)", () => {
  const content = [
    "SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}",
    "const key = process.env.SUPABASE_SERVICE_ROLE_KEY;",
    "grant all on public.posts to service_role;",
  ].join("\n");
  assert.equal(findSecrets("src/lib/exemplo.ts", content).length, 0);
});

test("não sinaliza placeholders curtos nem exemplos", () => {
  const content = 'const k = "AIza...";\nconst api_key = "troque-aqui";';
  assert.equal(findSecrets("docs/exemplo.md", content).length, 0);
});

test("pula .env, imagens e lockfiles", () => {
  assert.equal(isScannedFile(".env"), false);
  assert.equal(isScannedFile(".env.local"), false);
  assert.equal(isScannedFile("public/og-pauta.png"), false);
  assert.equal(isScannedFile("bun.lock"), false);
  assert.equal(isScannedFile("src/lib/api.ts"), true);
  const fakeJwt = ["eyJh", "Yg", "Yw"].join(".");
  assert.equal(findSecrets("public/capa.png", `x "${fakeJwt}"`).length, 0);
});

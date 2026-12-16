// Verificação de segredos em arquivos versionados.
//
// Roda na CI (job "segredos" em .github/workflows/ci.yml) e localmente:
//   node --experimental-strip-types scripts/check-secrets.ts
//
// Procura padrões que parecem chave de verdade (JWT do Supabase, chave do
// Google, chave "sk-...", atribuição de segredo com valor) nos arquivos que
// o git acompanha. Referências a secrets (ex.: ${{ secrets.X }} ou
// process.env.X) não são valores e não disparam. Arquivos .env* já são
// ignorados pelo git e também são pulados aqui.
//
// NUNCA imprime o valor encontrado: só arquivo, linha e o nome do padrão.
// Saída: 0 = limpo, 1 = possíveis segredos encontrados.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface SecretFinding {
  file: string;
  line: number;
  pattern: string;
}

// Nome do padrão -> expressão que casa com o VALOR (nunca com referências).
const PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  // Chaves do Supabase são JWTs (três partes em base64 separadas por ponto).
  ["jwt", /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/],
  // Chave de API do Google/Gemini: "AIza" + 35 caracteres.
  ["chave-google", /AIza[0-9A-Za-z_-]{35}/],
  // Chaves estilo OpenAI/Anthropic: "sk-..." / "sk-ant-...".
  ["chave-sk", /\bsk-(?:ant-)?[A-Za-z0-9]{16,}/],
  // Atribuição de um segredo conhecido com valor entre aspas, ex.:
  // SUPABASE_SERVICE_ROLE_KEY = "...." — referências sem valor não casam.
  [
    "atribuicao-de-segredo",
    /(SUPABASE_SERVICE_ROLE_KEY|GEMINI_API_KEY|PEXELS_API_KEY|UNSPLASH_ACCESS_KEY|CLOUDFLARE_API_TOKEN|CLOUDFLARE_AI_TOKEN|CLOUDFLARE_ACCOUNT_ID|ALERT_WEBHOOK_URL)\s*[:=]\s*['"][^'"]{8,}['"]/,
  ],
  // Atribuição genérica ("api_key": "valor-longo") — pega o que os padrões
  // acima não cobrem. O valor precisa ter 12+ caracteres para não pegar
  // placeholders e exemplos curtos.
  [
    "segredo-generico",
    /['"](?:api[_-]?key|secret|passwd|password)['"]\s*[:=]\s*['"][^'"]{12,}['"]/i,
  ],
];

const SKIP_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".gz",
  ".zip",
  ".lock",
]);

export function isScannedFile(file: string): boolean {
  const base = file.split("/").pop() ?? file;
  if (base.startsWith(".env")) return false;
  const dot = base.lastIndexOf(".");
  if (dot >= 0 && SKIP_EXTENSIONS.has(base.slice(dot).toLowerCase())) return false;
  return true;
}

export function findSecrets(file: string, content: string): SecretFinding[] {
  if (!isScannedFile(file)) return [];
  const findings: SecretFinding[] = [];
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    for (const [name, pattern] of PATTERNS) {
      if (pattern.test(line)) {
        findings.push({ file, line: i + 1, pattern: name });
        pattern.lastIndex = 0;
      }
      pattern.lastIndex = 0;
    }
  }
  return findings;
}

function main(): number {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  let files: string[];
  try {
    files = execFileSync("git", ["ls-files"], { encoding: "utf8", cwd: repoRoot })
      .split("\n")
      .map((f) => f.trim())
      .filter(Boolean);
  } catch {
    console.error("check-secrets: não foi possível listar os arquivos com 'git ls-files'.");
    return 2;
  }
  const findings: SecretFinding[] = [];
  for (const file of files) {
    if (!isScannedFile(file)) continue;
    let content: string;
    try {
      content = readFileSync(join(repoRoot, file), "utf8");
    } catch {
      continue; // binário ou ilegível: pula em vez de quebrar a verificação.
    }
    findings.push(...findSecrets(file, content));
  }
  if (findings.length === 0) {
    console.log(`check-secrets: limpo — ${files.length} arquivos versionados verificados.`);
    return 0;
  }
  // Só arquivo, linha e padrão: o valor nunca é impresso.
  for (const f of findings) console.log(`${f.file}:${f.line} (${f.pattern})`);
  console.log(
    `check-secrets: ${findings.length} possível(is) segredo(s) — remova antes de enviar.`,
  );
  return 1;
}

if (/\/check-secrets\.ts$/.test(process.argv[1] ?? "")) {
  process.exit(main());
}

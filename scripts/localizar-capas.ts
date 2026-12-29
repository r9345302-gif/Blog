/**
 * Capas servidas pelo GitHub Pages, não pelo Supabase Storage
 * (30/12/2026: egress do plano Free estourou em 174%).
 *
 * O Storage servia cada capa/miniatura a cada visita com
 * `Cache-Control: private, no-cache` (conferido ao vivo), ou seja, sem
 * cache de CDN nem de navegador: home com ~20 miniaturas = ~250 KB de
 * egress por visita, fora robôs e conferências. No deploy, baixamos cada
 * imagem pública do Storage UMA vez, gravamos em `capas-local/` na saída
 * e reescrevemos as URLs no HTML/feeds. Visitante passa a baixar do
 * Pages (sem cota de egress para nós); o Supabase só paga 1 download por
 * imagem por deploy (~3 MB), independente do tráfego.
 *
 * Falha ao baixar uma imagem não derruba o deploy: a URL original fica.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const STORAGE_URL =
  /https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/post-images\/([A-Za-z0-9._/-]+)/g;

/** URLs públicas do Storage encontradas num texto (sem duplicar). */
export function storageUrlsIn(text: string): string[] {
  return [...new Set([...text.matchAll(STORAGE_URL)].map((m) => m[0]))];
}

/** Caminho local determinístico para uma URL do Storage. */
export function localCoverPath(url: string): string {
  const path = url.split("/post-images/")[1] ?? url;
  return `capas-local/${path.replace(/[^A-Za-z0-9._/-]/g, "-")}`;
}

function walkTextFiles(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walkTextFiles(p, acc);
    else if (/\.(html|xml|txt|json)$/.test(e.name)) acc.push(p);
  }
  return acc;
}

export async function localizarCapas(
  outDir: string,
  base: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ baixadas: number; reaproveitadas: number; falhas: number }> {
  const files = existsSync(outDir) ? walkTextFiles(outDir) : [];
  const urls = new Set<string>();
  for (const f of files) for (const u of storageUrlsIn(readFileSync(f, "utf8"))) urls.add(u);
  if (!urls.size) return { baixadas: 0, reaproveitadas: 0, falhas: 0 };

  const replacements = new Map<string, string>();
  let baixadas = 0;
  let falhas = 0;
  for (const url of urls) {
    const local = localCoverPath(url);
    const dest = join(outDir, local);
    try {
      const res = await fetchImpl(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!bytes.length) throw new Error("imagem vazia");
      mkdirSync(join(dest, ".."), { recursive: true });
      writeFileSync(dest, bytes);
      baixadas++;
      replacements.set(url, base ? `${base}/${local}` : `/${local}`);
    } catch (e) {
      falhas++;
      console.warn(`capas locais: falha ao baixar ${url}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (!replacements.size) return { baixadas, reaproveitadas: 0, falhas };

  let reaproveitadas = 0;
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    let next = text;
    for (const [url, local] of replacements) {
      const parts = next.split(url);
      if (parts.length > 1) {
        reaproveitadas += parts.length - 1;
        next = parts.join(local);
      }
    }
    if (next !== text) writeFileSync(f, next);
  }
  return { baixadas, reaproveitadas, falhas };
}

// Valores monetários em centavos. O segundo participante recebe o resíduo de arredondamento.
export function centavos(raw: string) {
  const normalized = raw.trim().replace(/^R\$\s*/i, "");
  if (!/^(?:\d{1,9}|\d{1,3}(?:\.\d{3}){1,2})(?:,\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized.replaceAll(".", "").replace(",", ".")) * 100);
}

export function dividir(a: number, b: number, total: number) {
  if (a + b <= 0) return null;
  const parte = Math.round((a / (a + b)) * total);
  return [parte, total - parte] as const;
}

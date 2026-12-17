/**
 * Links internos do corpo do artigo vêm do banco (texto gerado pelo robô) e já
 * vieram trocados: slug de artigo embaixo de /nicho/ (ex.:
 * /nicho/automatizar-contas-fixas-morando-sozinho), o que derrubava o prerender
 * inteiro com 404. Aqui o destino é corrigido na leitura: /nicho/<slug> que não
 * é assunto conhecido vira /post/<slug>, e /post/<assunto> vira /nicho/<assunto>.
 * Link para assunto de verdade e link de artigo comum passam intactos.
 */
export function corrigirLinksInternos(md: string, nichoSlugs: Iterable<string>): string {
  const nichos = new Set(nichoSlugs);
  return md.replace(
    /\]\(\/(post|nicho)\/([a-z0-9-]+)(\/?(?:[?#][^)]*)?)\)/gi,
    (full: string, tipo: string, slug: string, resto: string) => {
      const ehNicho = nichos.has(slug);
      if (tipo === "nicho" && !ehNicho) return `](/post/${slug}${resto || "/"})`;
      if (tipo === "post" && ehNicho) return `](/nicho/${slug}${resto || "/"})`;
      return full;
    },
  );
}

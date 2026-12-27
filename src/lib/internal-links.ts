/**
 * Links internos do corpo do artigo vêm do banco (texto gerado pelo robô) e já
 * vieram trocados: slug de artigo embaixo de /nicho/ (ex.:
 * /nicho/automatizar-contas-fixas-morando-sozinho), o que derrubava o prerender
 * inteiro com 404. Aqui o destino é corrigido na leitura: /nicho/<slug> que não
 * é assunto conhecido vira /post/<slug>, e /post/<assunto> vira /nicho/<assunto>.
 * Todo link interno sai com barra final, que é a URL canônica servida pelo
 * Pages: sem isso o Google via a mesma página com e sem barra dividindo as
 * impressões no Search Console (contraproposta: 9 sem barra + 5 com barra em
 * 19/12/2026), mesmo com canonical e sitemap já usando a barra.
 */
export function corrigirLinksInternos(md: string, nichoSlugs: Iterable<string>): string {
  const nichos = new Set(nichoSlugs);
  return md.replace(
    /\]\(\/(post|nicho)\/([a-z0-9-]+)(\/?(?:[?#][^)]*)?)\)/gi,
    (_full: string, tipo: string, slug: string, resto: string) => {
      const ehNicho = nichos.has(slug);
      const destino = tipo === "nicho" && !ehNicho ? "post" : tipo === "post" && ehNicho ? "nicho" : tipo;
      const fim = resto.startsWith("/") ? resto : `/${resto}`;
      return `](/${destino}/${slug}${fim})`;
    },
  );
}

/**
 * Comentário HTML no corpo nunca chega ao leitor (27/12/2026): o marcador
 * interno "<!-- pauta-links-alvo -->" vazou como texto visível nos artigos
 * de 26/12 porque o react-markdown sem rehype-raw renderiza HTML cru como
 * texto. A manutenção limpa o banco e o robô não insere mais marcador;
 * aqui é a última linha de defesa na leitura.
 */
export function removerComentariosHtml(md: string): string {
  return String(md ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\n{3,}/g, "\n\n");
}

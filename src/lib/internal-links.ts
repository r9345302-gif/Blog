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

/**
 * Links contextuais para as páginas que já têm impressão no Google
 * (CTR etapa 4, 02/01/2027): primeiro salário e desconto no holerite
 * concentram as consultas reais de salário/INSS. A âncora diz o que o
 * leitor ganha ao abrir, sem isca. Idempotente: se o corpo já linka o
 * destino, nada é acrescentado; leitura apenas, banco intacto.
 */
const LINKS_CONTEXTO: Record<string, { slug: string; frase: string }> = {
  "primeiro-salario-como-organizar": {
    slug: "desconto-no-holerite-salario-liquido",
    frase:
      "Antes de dividir o valor, entenda o [desconto no holerite: o que é e como funciona o INSS](/post/desconto-no-holerite-salario-liquido/) para saber quanto é o seu salário líquido de verdade.",
  },
  "segunda-parcela-13-salario-o-que-fazer": {
    slug: "desconto-no-holerite-salario-liquido",
    frase:
      "A segunda parcela vem menor pelos mesmos descontos do mês: veja o [desconto no holerite: o que é e como funciona o INSS](/post/desconto-no-holerite-salario-liquido/) antes de comprometer o valor.",
  },
  "cartao-de-credito-primeiro-emprego": {
    slug: "primeiro-salario-como-organizar",
    frase:
      "O limite do cartão cabe no que sobra depois das contas: organize o [primeiro salário: o que fazer e quanto guardar](/post/primeiro-salario-como-organizar/) antes de parcelar qualquer compra.",
  },
};

export function linkContextual(slug: string, md: string): string {
  const link = LINKS_CONTEXTO[slug];
  if (!link || md.includes(`/post/${link.slug}/`)) return md;
  return `${md.trimEnd()}\n\n${link.frase}\n`;
}

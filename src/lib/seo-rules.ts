/**
 * Regras de SEO sem dependências (usadas pelo site e por scripts/build-sitemap.ts).
 * Não importe nada aqui: o arquivo também roda direto no Node pelo GitHub Actions.
 */

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;
/** Tags com menos artigos publicados que isso ficam fora do Google (noindex) e do sitemap. */
export const THIN_TAG_MIN = 3;
export const ARTICLE_ROBOTS = "index,follow,max-image-preview:large";

/** Corta o texto no limite, terminando em frase completa. Nunca acrescenta reticências.
 *  1) tenta o fim de frase (". ", "! ", "? ") depois da metade do limite;
 *  2) senão, corta na última palavra inteira antes do limite.
 */
export function clampText(text: string, max: number): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if ([...t].length <= max) return t;
  const chars = [...t].slice(0, max).join("");
  const fimFrase = Math.max(
    chars.lastIndexOf(". "),
    chars.lastIndexOf("! "),
    chars.lastIndexOf("? "),
  );
  if (fimFrase > max * 0.5) return chars.slice(0, fimFrase + 1).trim();
  const space = chars.lastIndexOf(" ");
  const cut = space > max * 0.4 ? chars.slice(0, space) : chars;
  return cut.replace(/[\s.,;:!?—–-]+$/u, "");
}

/** A marca é opcional; não corte a pergunta do leitor para caber em 60. */
export function buildTitle(title: string, siteName: string, bare = false): string {
  const t = (title ?? "").trim();
  if (bare || !siteName) return t;
  const full = `${t} — ${siteName}`;
  return [...full].length <= TITLE_MAX ? full : t;
}

export const isThinTag = (publishedCount: number) => publishedCount < THIN_TAG_MIN;

/** "Atualizado em" e dateModified só aparecem se a atualização veio 24h ou mais depois da publicação. */
export function wasUpdated(published?: string | null, updated?: string | null): boolean {
  if (!published || !updated) return false;
  const a = Date.parse(published);
  const b = Date.parse(updated);
  return Number.isFinite(a) && Number.isFinite(b) && b - a >= 24 * 3600 * 1000;
}

/** Slugs das tags com pelo menos THIN_TAG_MIN posts publicados. */
export function indexableTagSlugs(
  tags: { id: string; slug: string }[],
  postTags: { post_id: string; tag_id: string }[],
  publishedPostIds: Iterable<string>,
): string[] {
  const published = new Set(publishedPostIds);
  const count = new Map<string, number>();
  for (const pt of postTags)
    if (published.has(pt.post_id)) count.set(pt.tag_id, (count.get(pt.tag_id) ?? 0) + 1);
  return tags.filter((t) => !isThinTag(count.get(t.id) ?? 0)).map((t) => t.slug);
}

/** Data de publicação mais recente de cada nicho (e do site todo em "*").
 *  Só published_at: updated_at é tocado por manutenção (bloco de dados, capa,
 *  correção pontual) e virar lastmod ensina o Google a ignorar a data. */
export function latestByNiche(
  posts: { niche_id?: string | null; published_at?: string | null; updated_at?: string | null }[],
): Map<string, string> {
  const out = new Map<string, string>();
  const keep = (k: string, d: string) => {
    const cur = out.get(k);
    if (!cur || Date.parse(d) > Date.parse(cur)) out.set(k, d);
  };
  for (const p of posts) {
    const d = p.published_at;
    if (!d || !Number.isFinite(Date.parse(d))) continue;
    keep("*", d);
    if (p.niche_id) keep(p.niche_id, d);
  }
  return out;
}

/**
 * Acentuação determinística de palavras inequívocas. O robô corrige o que sabe
 * com certeza antes do SEO; o que continua duvidoso vira aviso, não trava a fila.
 * "aluguel" não entra: já está correto sem acento.
 */
const ACENTOS_INEQUIVOCOS: Record<string, string> = {
  aliquota: "alíquota",
  analise: "análise",
  aposentadoria: "aposentadoria",
  assistencia: "assistência",
  automatica: "automática",
  automatico: "automático",
  automacao: "automação",
  basico: "básico",
  beneficio: "benefício",
  beneficios: "benefícios",
  calculo: "cálculo",
  cartao: "cartão",
  consequencia: "consequência",
  consciencia: "consciência",
  contribuicao: "contribuição",
  credito: "crédito",
  declaracao: "declaração",
  dividas: "dívidas",
  educacao: "educação",
  emergencia: "emergência",
  existencia: "existência",
  experiencia: "experiência",
  familia: "família",
  familias: "famílias",
  financas: "finanças",
  frequencia: "frequência",
  historia: "história",
  independencia: "independência",
  inicio: "início",
  instituicao: "instituição",
  isencao: "isenção",
  legislacao: "legislação",
  liquidez: "liquidez",
  logica: "lógica",
  memoria: "memória",
  mudanca: "mudança",
  negociacao: "negociação",
  negocio: "negócio",
  numero: "número",
  operacao: "operação",
  orcamento: "orçamento",
  organizacao: "organização",
  paciencia: "paciência",
  pratico: "prático",
  pratica: "prática",
  preferencia: "preferência",
  previdencia: "previdência",
  previdenciaria: "previdenciária",
  previdenciario: "previdenciário",
  "pro-labore": "pró-labore",
  proporcao: "proporção",
  protecao: "proteção",
  proximo: "próximo",
  publico: "público",
  referencia: "referência",
  relacao: "relação",
  renegociacao: "renegociação",
  residencia: "residência",
  salario: "salário",
  salarios: "salários",
  saude: "saúde",
  sequencia: "sequência",
  servico: "serviço",
  simulacao: "simulação",
  situacao: "situação",
  transacao: "transação",
  tributacao: "tributação",
  ultimo: "último",
  unico: "único",
  urgencia: "urgência",
  variavel: "variável",
  automaticas: "automáticas",
  automaticos: "automáticos",
  cartoes: "cartões",
  cerebro: "cérebro",
  dificil: "difícil",
  divida: "dívida",
  facil: "fácil",
  imovel: "imóvel",
  imoveis: "imóveis",
  instavel: "instável",
  irmao: "irmão",
  irmaos: "irmãos",
  mae: "mãe",
  maes: "mães",
  mao: "mão",
  maos: "mãos",
  mes: "mês",
  minima: "mínima",
  minimas: "mínimas",
  minimo: "mínimo",
  minimos: "mínimos",
  nao: "não",
  nivel: "nível",
  possivel: "possível",
  responsavel: "responsável",
  saudavel: "saudável",
  tambem: "também",
  util: "útil",
  voce: "você",
  voces: "vocês",
  debito: "débito",
  debitos: "débitos",
  domestica: "doméstica",
  domestico: "doméstico",
  duvida: "dúvida",
  duvidas: "dúvidas",
  economica: "econômica",
  economico: "econômico",
  estrategia: "estratégia",
  habito: "hábito",
  habitos: "hábitos",
  indice: "índice",
  media: "média",
  medio: "médio",
  metodo: "método",
  periodo: "período",
  psicologico: "psicológico",
  preguica: "preguiça",
  justica: "justiça",
  policia: "polícia",
  noticia: "notícia",
  noticias: "notícias",
  farmacia: "farmácia",
  audiencia: "audiência",
  seguranca: "segurança",
  vitoria: "vitória",
  vitorias: "vitórias",
  comecar: "começar",
  silencio: "silêncio",
};

/**
 * Terminações que em português sempre levam acento: -ção/-ções (oscilação,
 * ação, proteção), -são/-sões (decisão, pensão), -ência(s) (emergência,
 * agência) e -ância(s) (importância, distância). Sem isso, cada palavra nova
 * do modelo precisava entrar no dicionário uma a uma — foi assim que
 * "oscilacao" foi ao ar no título de 18/12/2026.
 */
const TERMINACOES_ACENTUADAS: [RegExp, string][] = [
  [/coes$/, "ções"],
  [/cao$/, "ção"],
  [/soes$/, "sões"],
  [/sao$/, "são"],
  [/encias$/, "ências"],
  [/encia$/, "ência"],
  [/ancias$/, "âncias"],
  [/ancia$/, "ância"],
];

function corrigirPalavra(palavra: string): string {
  const minuscula = palavra.toLowerCase();
  let corrigida = ACENTOS_INEQUIVOCOS[minuscula];
  if (!corrigida && /^[a-z]+$/.test(minuscula)) {
    for (const [padrao, fim] of TERMINACOES_ACENTUADAS) {
      const casamento = minuscula.match(padrao);
      if (casamento && minuscula.length > casamento[0].length) {
        corrigida = minuscula.replace(padrao, fim);
        break;
      }
    }
  }
  if (!corrigida || corrigida === minuscula) return palavra;
  if (palavra === palavra.toUpperCase()) return corrigida.toUpperCase();
  if (palavra[0] === palavra[0]?.toUpperCase())
    return corrigida[0]!.toUpperCase() + corrigida.slice(1);
  return corrigida;
}

export function corrigirAcentos(texto: string): string {
  // "Divida o pagamento" é verbo (imperativo de dividir), não o substantivo
  // "dívida": acentuar trocava o sentido e publicou "Dívida o pagamento"
  // (material escolar, 2026-12-23). O verbo em início de frase/item fica.
  const protegido = String(texto ?? "").replace(
    /(^|[\n.!?;:]\s+|\d+\.\s+)([Dd])ivida(?=\s+(?:o|a|os|as|esse|essa|este|esta)\s)/g,
    "$1$2\uE000ivida",
  );
  return protegido
    .replace(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ]+)*/g, corrigirPalavra)
    .replace(/\uE000/g, "");
}

/**
 * Mesma correção no corpo do artigo (título, meta e âncoras internas saíam
 * sem acento: "plano de acao", "reserva de emergencia"), sem tocar em URL de
 * link/imagem, endereço solto nem código — acentuar um slug quebraria o link.
 */
export function corrigirAcentosConteudo(markdown: string): string {
  const protegido =
    /(```[\s\S]*?```|`[^`\n]+`|\]\([^)]*\)|https?:\/\/\S+|<[^>\n]+>)/g;
  return String(markdown ?? "")
    .split(protegido)
    .map((parte, i) => (i % 2 === 1 ? parte : corrigirAcentos(parte)))
    .join("");
}


/**
 * Descrição/meta sem fórmula na leitura pública (estoque antigo, 23/12/2026):
 * ~40 metas abriam com "Descubra/Aprenda/Confira". Mesma regra do robô
 * (metaSemFormula em pipeline-core), aqui import-free para o site aplicar
 * sem reescrever o banco: troca pelo resumo limpo ou remove a fórmula.
 */
const FORMULA_ABERTURA =
  /^\s*(descubra|aprenda|confira|veja como|entenda|saiba)\b/iu;
export function limparFormulaDescricao(descricao: string, resumo = ""): string {
  const limpa = (descricao ?? "").replace(/\s+/g, " ").trim();
  if (!FORMULA_ABERTURA.test(limpa)) return limpa;
  const r = (resumo ?? "").replace(/\s+/g, " ").trim();
  if (r && !FORMULA_ABERTURA.test(r)) return clampText(r, 160);
  const sem = limpa
    .replace(/^\s*(?:descubra|aprenda|confira|veja como|entenda|saiba)\s+(?:a\s+|como\s+)?/iu, "")
    .trim();
  const cap = sem ? sem[0]!.toUpperCase() + sem.slice(1) : limpa;
  return clampText(cap, 160);
}

/**
 * Títulos diferenciados dos artigos que canibalizavam a mesma consulta
 * (TDAH, pró-labore, reserva, casamento — auditoria SEO 23/12/2026).
 * Só exibição (title/SEO/feed); slug e URL intactos.
 */
export const TITULOS_DIFERENCIADOS: Record<string, string> = {
  "como-organizar-as-contas-tdah":
    "Contas com TDAH: automação para não depender da memória",
  "como-organizar-o-dinheiro-com-tdah":
    "Dinheiro com TDAH: um sistema simples para o mês inteiro",
  "calcular-teto-piso-pro-labore":
    "Pró-labore: como calcular teto e piso sem sufocar o caixa",
  "separar-contas-casa-empresa-pro-labore":
    "Casa e empresa separadas: o pró-labore na prática",
  "pro-labore-autonomo-fluxo-de-caixa":
    "Pró-labore com renda irregular: quanto tirar em mês fraco e forte",
  "reserva-de-emergencia-morando-sozinho":
    "Reserva morando sozinho: quanto guardar sem rede de apoio",
  "reserva-de-emergencia-pais-idosos":
    "Reserva para pais idosos: quanto guardar e como dividir entre irmãos",
  "erros-ao-juntar-dinheiro-para-casar":
    "Juntar dinheiro para casar: os erros que atrasam a festa",
  "como-organizar-contas-automaticas":
    "Contas no automático: débitos e reserva sem pensar todo mês",
  "automatizar-contas-fixas-morando-sozinho":
    "Morando sozinho: automatizar as contas fixas sem perder o controle",
};

/** Metas desencontradas do título, corrigidas na leitura (sem inventar dado). */
export const METAS_CORRIGIDAS: Record<string, string> = {
  "conversas-dificeis-dinheiro-saude-casal":
    "Conversar sobre dinheiro sem virar briga: roteiro para o casal falar de contas, medo e planos com calma e acordo claro.",
};
export function tituloExibicao(slug: string, titulo: string): string {
  return TITULOS_DIFERENCIADOS[slug] ?? titulo;
}
export function metaExibicao(slug: string, meta: string, resumo = ""): string {
  return METAS_CORRIGIDAS[slug] ?? limparFormulaDescricao(meta, resumo);
}

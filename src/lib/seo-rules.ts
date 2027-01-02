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
  proxima: "próxima",
  proximos: "próximos",
  proximas: "próximas",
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
  ultima: "última",
  ultimos: "últimos",
  ultimas: "últimas",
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
  fisica: "física",
  praticas: "práticas",
  auxilios: "auxílios",
  auxilio: "auxílio",
  basica: "básica",
  basicas: "básicas",
  estrategias: "estratégias",
  tres: "três",
  formulas: "fórmulas",
  magicas: "mágicas",
  magica: "mágica",
  email: "e-mail",
  dossie: "dossiê",
  neurocompativeis: "neurocompatíveis",
  compativel: "compatível",
  compativeis: "compatíveis",
  // 27/12/2026: "exemplo ficticio" e "Alem disso" foram ao ar no artigo de
  // dívida em casal porque estas palavras não estavam no dicionário.
  // 28/12/2026: "sem panico" no título e "emprestimo" na meta foram ao ar.
  panico: "pânico",
  panicos: "pânicos",
  emprestimo: "empréstimo",
  emprestimos: "empréstimos",
  titulo: "título",
  titulos: "títulos",
  otimo: "ótimo",
  maximo: "máximo",
  intimo: "íntimo",
  legitimo: "legítimo",
  merito: "mérito",
  exito: "êxito",
  modulo: "módulo",
  vinculo: "vínculo",
  obstaculo: "obstáculo",
  capitulo: "capítulo",
  simbolo: "símbolo",
  critico: "crítico",
  tipico: "típico",
  classico: "clássico",
  logico: "lógico",
  fisico: "físico",
  tecnico: "técnico",
  historico: "histórico",
  musica: "música",
  tecnica: "técnica",
  critica: "crítica",
  ficticio: "fictício",
  ficticia: "fictícia",
  ficticios: "fictícios",
  ficticias: "fictícias",
  alem: "além",
  // 29/12/2026: "Diferenca"/"graca"/"Conheca" nos títulos e metas de 28/12 —
  // cedilha não tinha família no detector de suspeitas nem entrada aqui.
  diferenca: "diferença",
  diferencas: "diferenças",
  graca: "graça",
  conheca: "conheça",
  autonomo: "autônomo",
  autonoma: "autônoma",
  autonomos: "autônomos",
  autonomas: "autônomas",
  presenca: "presença",
  doenca: "doença",
  doencas: "doenças",
  sentenca: "sentença",
  licenca: "licença",
  crenca: "crença",
  // 02/01/2027: meta nova saiu com "ate trinta por cento da renda liquida"
  // e outra com "patrimonio" — palavras centrais do nicho fora do dicionário
  // e fora das famílias do detector (-ida/-io não eram suspeitas).
  ate: "até",
  patrimonio: "patrimônio",
  patrimonios: "patrimônios",
  rapido: "rápido",
  rapida: "rápida",
  rapidos: "rápidos",
  rapidas: "rápidas",
  solido: "sólido",
  solida: "sólida",
  orgao: "órgão",
  orgaos: "órgãos",
  criterio: "critério",
  criterios: "critérios",
  exercicio: "exercício",
  domicilio: "domicílio",
  municipio: "município",
  predio: "prédio",
  remedio: "remédio",
  remedios: "remédios",
  subsidio: "subsídio",
  convenio: "convênio",
  inventario: "inventário",
  calendario: "calendário",
  horario: "horário",
  horarios: "horários",
  necessario: "necessário",
  necessaria: "necessária",
  necessarios: "necessários",
  necessarias: "necessárias",
  obrigatorio: "obrigatório",
  obrigatoria: "obrigatória",
  temporario: "temporário",
  temporaria: "temporária",
  bancario: "bancário",
  bancaria: "bancária",
  tributario: "tributário",
  tributaria: "tributária",
  timida: "tímida",
  timido: "tímido",
  rigida: "rígida",
  rigido: "rígido",
  lucida: "lúcida",
  lucido: "lúcido",
  umida: "úmida",
  umido: "úmido",
  arida: "árida",
  arido: "árido",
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

// Verbos que terminam em -encia sem acento: a regra de terminação
// transformava "o boleto que antes vencia" em "vência" (bets, 26/12/2026).
const EXCECOES_TERMINACAO = new Set(["vencia", "vencias", "venciam"]);

function corrigirPalavra(palavra: string): string {
  const minuscula = palavra.toLowerCase();
  if (EXCECOES_TERMINACAO.has(minuscula)) return palavra;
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
  const protegido = String(texto ?? "")
    .replace(
      /(^|[\n.!?;:]\s+|\d+\.\s+)([Dd])ivida(?=\s+(?:o|a|os|as|esse|essa|este|esta)\s)/g,
      "$1$2\uE000ivida",
    )
    // "Analise esses números" é imperativo de analisar, não o substantivo
    // "análise": o corretor publicou "Análise esses números" (consignado,
    // 27/12/2026). Imperativo + demonstrativo fica sem acento.
    .replace(
      /(^|[\n.!?;:]\s+|\d+\.\s+)([Aa])nalise(?=\s+(?:esse|essa|esses|essas|este|esta|estes|estas|o|a|os|as)\s)/g,
      "$1$2\uE000nalise",
    )
    // "liquida/liquido" só acentua como adjetivo do substantivo financeiro
    // ("renda liquida", "salario liquido", 02/01/2027); como verbo
    // ("ele liquida a dívida") fica sem acento.
    .replace(
      /\b(renda|sobra|parcela|quantia|receita|margem)\s+liquida(s)?\b/giu,
      (_m, nome: string, plural: string) =>
        `${nome} líquida${plural ?? ""}`,
    )
    .replace(
      /\b(salario|salário|valor|lucro|patrimonio|patrimônio|rendimento|resultado)\s+liquido(s)?\b/giu,
      (_m, nome: string, plural: string) =>
        `${nome} líquido${plural ?? ""}`,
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
 * Resíduo de bastidor em inglês (CPF, 28/12/2026: rótulo "Tempo necessário
 * para realizar o processo (Text excerpt)" e "Checkpoint : Nunca utilize
 * computadores públicos..." no meio do parágrafo). A correção de 29/12
 * limpava título/meta/corpo/resumo na manutenção, mas NÃO hero_facts, e o
 * regex de Checkpoint exigia início de linha sem espaço antes dos dois
 * pontos — o resíduo real escapou dos dois. Limpeza determinística e
 * inequívoca: placeholder entre parênteses/colchetes ou solto sai; rótulo
 * Checkpoint/Warning/Note vira português em qualquer posição de frase.
 * Compartilhada entre robô (saneamento/manutenção) e leitura pública,
 * para o leitor nunca ver o resíduo mesmo se o banco ainda o tiver.
 */
export function limparResiduoIngles(texto: string): string {
  return String(texto ?? "")
    .replace(
      /\s*[([]\s*(?:text excerpt|excerpt|placeholder|lorem ipsum|checkpoint|warning|note)\s*[)\]]/giu,
      "",
    )
    .replace(/\b(?:text excerpt|placeholder|lorem ipsum)\b\s*:?\s*/giu, "")
    .replace(/\*\*\s*(?:checkpoint|warning)\s*\*\*\s*:\s*/gimu, "**Atenção:** ")
    .replace(/\*\*\s*note\s*\*\*\s*:\s*/gimu, "**Nota:** ")
    // Formato real do abono (01/01/2027): callout "> Checkpoint O dinheiro
    // do abono não cai..." — sem negrito e SEM dois pontos, porque o prompt
    // sugeria "**Checkpoint**" como título. Rótulo solto no início de
    // linha/callout/frase vira português do mesmo jeito.
    .replace(
      /(^|\n|>\s*|[.!?;]\s+)(?:\*\*\s*)?(checkpoint|warning|note)(?:\s*\*\*)?(?=\s+(?:[A-ZÀ-Ú0-9]|$))/gimu,
      (_m, prefixo: string, rotulo: string) =>
        `${prefixo}**${rotulo.toLowerCase() === "note" ? "Nota" : "Atenção"}:**`,
    )
    .replace(/(^|[\n.!?;]\s+|>\s*|\*\*\s*)(?:checkpoint|warning)\s*:\s*/gimu, "$1Atenção: ")
    .replace(/(^|[\n.!?;]\s+|>\s*|\*\*\s*)note\s*:\s*/gimu, "$1Nota: ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1");
}

/** Mesma limpeza nos destaques (value/label/source), sem inventar dado. */
export function limparResiduoFatos<T>(heroFacts: T): T {
  if (!Array.isArray(heroFacts)) return heroFacts;
  return heroFacts.map((fato) => {
    if (!fato || typeof fato !== "object") return fato;
    const saida: Record<string, unknown> = { ...(fato as Record<string, unknown>) };
    for (const campo of ["value", "label", "source"] as const)
      if (typeof saida[campo] === "string")
        saida[campo] = limparResiduoIngles(saida[campo] as string).trim();
    return saida;
  }) as T;
}


/** Acentuação determinística nos destaques (value/label/source). */
export function corrigirAcentosFatos<T>(heroFacts: T): T {
  if (!Array.isArray(heroFacts)) return heroFacts;
  return heroFacts.map((fato) => {
    if (!fato || typeof fato !== "object") return fato;
    const saida: Record<string, unknown> = { ...(fato as Record<string, unknown>) };
    for (const campo of ["value", "label", "source"] as const)
      if (typeof saida[campo] === "string")
        saida[campo] = corrigirAcentos(saida[campo] as string).trim();
    return saida;
  }) as T;
}

/**
 * Palavra provavelmente sem acento que o dicionário ainda não conhece
 * (28/12/2026: "panico" escapou porque a trava só reconhecia palavra
 * corrigível pelo dicionário — cada proparoxítona nova passava). Famílias
 * -ico/-ica, -imo/-ima e -ulo/-ula com 5+ letras são quase sempre
 * proparoxítonas acentuadas; verbos comuns em -ica/-ico (indica, explica,
 * publica...) e palavras curtas corretas (rico, pico, dica) ficam fora.
 * Só DETECTA (segura para reescrita/revisão); quem corrige é o dicionário,
 * para o detector nunca acentuar verbo por engano.
 */
const EXCECOES_SUSPEITAS = new Set([
  "indica", "explica", "aplica", "dedica", "complica", "publica",
  "indico", "explico", "aplico", "dedico", "complico",
  "estimo", "animo", "burrico", "macarico", "clima", "estima",
  // Falsos positivos dos logs de 31/12/2026: descartes por palavra CORRETA
  // tratada como proparoxítona ("acima" -ima, "significa" -ica, "calcula"
  // -ula) queimaram reparos e janelas. Verbos/adverbios paroxítonos comuns
  // das mesmas famílias ficam fora; forma ambígua verbo/substantivo
  // ("pratica/prática", "formula/fórmula") NÃO entra: segue suspeita.
  "acima", "aproxima", "confirma", "afirma", "legitima", "subestima",
  "significa", "verifica", "identifica", "justifica", "classifica",
  "modifica", "qualifica", "certifica", "notifica", "simplifica",
  "unifica", "amplifica", "fica", "duplica", "replica", "implica",
  "calcula", "simula", "regula", "acumula", "estimula", "manipula",
  "circula", "articula", "anula", "vincula", "desvincula",
  // -ida correta (paroxítona): a família entra por "liquida/rapida" sem
  // acento (02/01/2027), mas substantivo/particípio comum fica fora.
  "partida", "partidas", "medida", "medidas", "avenida", "avenidas",
  "comida", "comidas", "bebida", "bebidas", "ferida", "feridas",
  "subida", "subidas", "descida", "descidas", "corrida", "corridas",
  "saida", "saidas", "vida", "vidas", "ainda", "liquida", "valida",
]);
export function palavrasSuspeitasSemAcento(texto: string): string[] {
  const palavras = String(texto ?? "").toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  return [
    ...new Set(
      palavras.filter(
        (w) =>
          w.length >= 5 &&
          /^[a-z]+$/.test(w) &&
          !EXCECOES_SUSPEITAS.has(w) &&
          corrigirAcentos(w) === w &&
          // -ença(s) idem: "diferenca/presenca/doenca" sem cedilha escaparam
          // em 28/12/2026 porque a família não existia no detector.
          /(?:icos|icas|ico|ica|ices|ice|imos|imas|imo|ima|ulos|ulas|ulo|ula|encas|enca|aveis|iveis|avel|ivel)$/.test(w),
      ),
    ),
  ];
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
 * Meta de busca sem isca de clique em qualquer posição (26/12/2026): a
 * limpeza de 23/12 só pegava a abertura, e o estoque seguiu com
 * "Descubra o passo a passo… Clique e confira!" no meio/fim da meta —
 * exatamente o texto que o Google mostra para quem ainda não clicou.
 * Remove a frase de isca inteira e mantém as frases informativas;
 * "Veja quanto custa nas alíquotas de 11% e 20%" fica, porque informa.
 */
const FRASE_ISCA =
  /^(?:clique\b|descubra\b|aprenda\b|confira\b|entenda\b|saiba\b|veja\s+(?:o\s+passo\s+a\s+passo|como\b|regras\b|dicas\b))/iu;
export function limparMetaBusca(descricao: string): string {
  const limpa = (descricao ?? "").replace(/\s+/g, " ").trim();
  if (!limpa) return limpa;
  const frases = limpa.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [limpa];
  const mantidas = frases
    .map((f) => f.trim())
    .filter((f) => f && !FRASE_ISCA.test(f) && !/\bclique\s+(?:aqui|e\s+confira|e\s+veja)\b/iu.test(f));
  if (!mantidas.length) return limparFormulaDescricao(limpa);
  let out = mantidas.join(" ").replace(/\s+/g, " ").trim();
  out = out.replace(/!+$/u, ".");
  if (!/[.!?]$/.test(out)) out += ".";
  return clampText(out, DESCRIPTION_MAX);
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
    "Pró-labore irregular: quanto tirar em mês fraco e forte",
  "reserva-de-emergencia-morando-sozinho":
    "Reserva morando sozinho: quanto guardar sem rede de apoio",
  "reserva-de-emergencia-pais-idosos":
    "Reserva para pais idosos: quanto guardar e dividir",
  "erros-ao-juntar-dinheiro-para-casar":
    "Juntar dinheiro para casar: os erros que atrasam a festa",
  "como-organizar-contas-automaticas":
    "Contas no automático: débitos e reserva sem pensar todo mês",
  "automatizar-contas-fixas-morando-sozinho":
    "Automatizar contas fixas morando sozinho, sem multa",
  // Busca 26/12/2026: título longo/genérico ou sem a expressão da consulta.
  // Vencedores com impressão em posição boa (INSS, contraproposta) ficam.
  "como-organizar-financas-sem-planilhas":
    "Organizar o dinheiro sem planilha em 15 minutos",
  "renda-variavel-e-cuidados-com-idosos":
    "Pais idosos e renda variável: o plano do mês fraco",
  // CTR etapa 4 (02/01/2027): consultas reais do Search Console
  // ("primeiro salário o que fazer", "desconto no holerite o que é",
  // "como funciona o desconto do inss no salário") na frente do título.
  "primeiro-salario-como-organizar":
    "Primeiro salário: o que fazer e quanto guardar",
  "desconto-no-holerite-salario-liquido":
    "Desconto no holerite: o que é e como funciona o INSS",
  "guardar-cem-reais-reserva-de-emergencia":
    "Guardar R$ 100 por mês: a primeira reserva de emergência",
  "como-abrir-primeira-conta-corrente-gratuita":
    "Primeira conta corrente gratuita: como abrir sem tarifa",
  "menor-preco-lista-material-escolar":
    "Material escolar 2027: como pagar o menor preço na lista",
  "escala-6x1-acabou-o-que-conferir":
    "Escala 6x1 acabou: o que muda na jornada e no holerite",
  "como-fazer-acordo-no-serasa-sem-cair-em-golpe":
    "Acordo no Serasa: como negociar a dívida sem cair em golpe",
  "orcamento-minimo-morar-sozinho-salario":
    "Morar sozinho ganhando um salário: o orçamento mínimo",
  "aluguel-sozinho-o-que-conferir":
    "Aluguel para morar sozinho: o que conferir antes de assinar",
  // CTR 28/12/2026: título acima de 60 truncava no resultado da busca.
  "segunda-parcela-13-salario-o-que-fazer": "Segunda parcela do 13º: o que fazer sem gastar tudo",
  "negociar-beneficios-e-folga-por-escrito": "Negociar benefícios e folga por escrito após o não",
  "como-destravar-contas-body-doubling": "Body doubling: destravar contas em 15 minutos",
};

/** Metas desencontradas do título, corrigidas na leitura (sem inventar dado). */
export const METAS_CORRIGIDAS: Record<string, string> = {
  "conversas-dificeis-dinheiro-saude-casal":
    "Conversar sobre dinheiro sem virar briga: roteiro para o casal falar de contas, medo e planos com calma e acordo claro.",
  // Metas das páginas com impressão/sem clique e das iscas de clique do
  // estoque (26/12/2026): resposta/dado concreto, sem inventar número.
  // CTR etapa 4 (02/01/2027): meta responde a consulta real de cara,
  // com número que o próprio artigo sustenta (2% a 10%), sem isca.
  "primeiro-salario-como-organizar":
    "Primeiro salário, o que fazer: pague contas e transporte, guarde de 2% a 10% no dia do pagamento e deixe o resto livre, sem gastar tudo no mês.",
  "desconto-no-holerite-salario-liquido":
    "Desconto no holerite, o que é: INSS progressivo, Imposto de Renda e vale-transporte explicam a diferença entre salário bruto e líquido no contracheque.",
  "levantamento-de-dividas":
    "Liste cada dívida com credor, saldo, juros e vencimento, cruze com extratos e faturas e confira o valor atualizado antes de negociar.",
  "reserva-de-emergencia-pais-idosos":
    "Separe remédios e cuidados recorrentes dos imprevistos, some o custo mensal dos pais idosos e divida a reserva entre irmãos com combinado claro.",
  "pro-labore-autonomo-fluxo-de-caixa":
    "Pró-labore é o salário do sócio; lucro é o resultado da empresa. Tirar o saldo livre da PJ sem essa separação quebra o caixa no mês fraco.",
  "como-calcular-reserva-mes-fraco-pj":
    "Some três meses do seu custo fixo pessoal e guarde esse valor fora da conta da PJ: é a reserva que atravessa o mês fraco sem dívida.",
  "fatura-do-cartao-estourou-em-janeiro-o-que-fazer":
    "Nos primeiros 7 dias: pare de usar o cartão, some o saldo real, compare o CET do parcelamento e negocie antes de entrar no rotativo.",
  "ordem-para-pagar-contas-de-janeiro":
    "Em janeiro, pague primeiro o que gera multa e corte, depois IPVA e IPTU com desconto à vista e por último a fatura negociada do cartão.",
  "como-organizar-o-dinheiro-com-tdah":
    "Contas no débito automático, reserva separada no dia do salário e revisão semanal curta: um sistema de dinheiro com TDAH que não depende da memória.",
  "como-abrir-primeira-conta-corrente-gratuita":
    "Serviços essenciais gratuitos, limites do pacote e tarifas avulsas: o que conferir antes de abrir a primeira conta corrente sem pagar mensalidade.",
  "reserva-de-emergencia-morando-sozinho":
    "Some os gastos que continuam sem salário, escolha quantos meses quer cobrir e monte a reserva morando sozinho mesmo ganhando pouco.",
  "como-organizar-contas-sem-emocao":
    "Separe o gasto que já passou do que ainda dá para mudar e revise uma conta por vez: organizar as contas sem culpa e sem planilha complexa.",
  "negociar-beneficios-e-folga-por-escrito":
    "Aumento negado não encerra a conversa: folga, home office e benefícios se negociam por escrito, com proposta concreta e data marcada para rever.",
  "dossie-de-resultados-sem-reunioes":
    "Um resumo de uma página com entregas, números e o pedido de decisão substitui a reunião de defesa e deixa seu trabalho registrado.",
  "renda-variavel-e-cuidados-com-idosos":
    "Com renda variável, o cuidado com pais idosos se planeja pelo mês fraco: gastos fixos mapeados, divisão entre irmãos e reserva para atraso de cliente.",
  "emprestimo-consignado-vale-a-pena-para-quitar-cartao":
    "Consignado para quitar o cartão só compensa se o CET total for menor que o do rotativo: compare taxa, prazo e custo final antes de trocar a dívida.",
  "prazo-de-dopamina-nas-financas":
    "Prazos curtos e recompensas visíveis ajudam a organizar as finanças sem exaustão: monte metas de poucos dias e revise o plano toda semana sem culpa.",
  "como-destravar-contas-body-doubling":
    "Body doubling para contas travadas: sessão de 15 minutos com apoio mútuo para abrir boletos, somar vencimentos e pagar o que não pode esperar.",
  "como-organizar-debito-automatico-contas":
    "Débito automático morando sozinho sem multa: calendário de vencimentos, saldo de segurança na conta e alerta antes de cada cobrança da casa.",
  "financas-com-tdah-como-cuidar-do-dinheiro":
    "Finanças com TDAH sem culpa ou pânico: automação de contas, reserva separada no dia do salário e revisão curta para não depender da memória.",
  "como-organizar-as-contas-com-oscilacao-de-energia":
    "Contas com oscilação de energia e foco: sistema com débito automático e revisão nos dias bons para o mês não travar quando o cérebro muda de ritmo.",
  "dinheiro-que-sobra-alta-faturamento-pj":
    "Dinheiro extra na PJ em mês de alta: separe imposto, pró-labore e reserva do mês fraco antes de gastar o que sobrou no faturamento.",
  "formalizar-reajuste-salarial-email-rh":
    "Reajuste salarial por e-mail ao RH: modelo curto com valor combinado, data de vigência e pedido de confirmação por escrito, sem reunião.",
  "aposentadoria-para-quem-mora-sozinho":
    "Aposentadoria morando sozinho: sem segunda renda para dividir o futuro, o plano precisa ser automático e começar cedo, mesmo com pouco por mês.",
  "cartao-de-credito-primeiro-emprego":
    "Cartão de crédito no primeiro emprego sem cair em dívida: limite baixo, fatura paga inteira e teto de gasto que cabe no salário de entrada.",
  "como-dividir-despesas-casamento-salarios":
    "Dividir despesas do casamento com salários diferentes: proporção pela renda de cada um, conta comum para a festa e combinado claro sem briga.",
  "para-onde-foi-o-dinheiro-das-bets":
    "Com as bets proibidas, o dinheiro das apostas mudou de destino: redirecione o seu para quitar dívida cara ou montar a primeira reserva em 30 dias.",
  "como-responder-contraproposta-chefe-chat":
    "Responder contraproposta do chefe no chat sem erro: ganhe tempo, peça a proposta por escrito e negocie salário e benefícios sem ligação e sem pressa.",
  // CTR 28/12/2026: metas curtas (<110) ou com fórmula, reescritas
  // respondendo a pergunta em 140–155 caracteres, sem dado inventado.
  "automatizar-contas-fixas-morando-sozinho":
    "Automatizar as contas fixas morando sozinho: calendário de vencimentos e débito automático com saldo de segurança para nunca mais pagar multa.",
  "escala-6x1-acabou-o-que-conferir":
    "Fim da escala 6x1: o que conferir na nova jornada de 42 horas, nas duas folgas semanais e no holerite para o salário não cair junto.",
  "como-fazer-acordo-no-serasa-sem-cair-em-golpe":
    "Acordo no Serasa sem cair em golpe: negocie só pelos canais oficiais, confira os dados do recebedor e guarde o comprovante de cada parcela.",
  "segunda-parcela-13-salario-o-que-fazer":
    "Segunda parcela do 13º já vem com INSS e Imposto de Renda descontados: ordem prática para quitar dívida cara, guardar uma parte e curtir o Natal.",
  "como-organizar-as-contas-tdah":
    "Contas com TDAH no automático: débito programado, micro-missões e revisão semanal curta para vencer a evitação sem depender da memória.",
};
export function tituloExibicao(slug: string, titulo: string): string {
  return TITULOS_DIFERENCIADOS[slug] ?? titulo;
}
export function metaExibicao(slug: string, meta: string, resumo = ""): string {
  return METAS_CORRIGIDAS[slug] ?? limparMetaBusca(limparFormulaDescricao(meta, resumo));
}

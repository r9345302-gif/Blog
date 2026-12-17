/**
 * Gancho TEMPORÁRIO de manutenção (2026-12-17), a pedido do dono:
 *  - "diagnosticar": lista posts em revisão + motivo registrado e inventário de
 *    capas Pexels/ilustradas no log (o bucket post-images só aceita imagem;
 *    não tentar gravar JSON/texto nele).
 *  - "executar": troca capas Pexels por ilustrações padrão em lote (até 20/rodada),
 *    publica os slugs liberados em scripts/manutencao.json somente após saneamento
 *    editorial conservador e saneia também os slugs já publicados listados em
 *    "corrigir" (resíduos encontrados na verificação pós-publicação).
 * Remover este arquivo, o JSON e a chamada em generate.ts ao final da manutenção.
 */
import { readFileSync, existsSync } from "node:fs";
import { foreignChars, foreignWords, motivosEditoriais } from "../src/lib/pipeline-core.ts";
import { makeCovers } from "./covers.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cliente Supabase sem tipos, só o robô usa
type DB = any;

interface ManutencaoConfig {
  acao?: string;
  lote?: number;
  publicar?: string[];
  corrigir?: string[];
  corrigirTitulo?: Record<string, string>;
}

const SEM_ACENTO =
  /\b(?:dividas|salario|salarios|automacao|pro-labore|orcamento|credito|variavel|protecao|cartao|financas|beneficios|aluguel|negocio|logica|proporcao|mudanca|emergencia|aposentadoria|beneficio|familia|familias|saude|educacao|organizacao|automatico|automatica|pratico|pratica|basico|unico|ultimo|proximo|numero|calculo|publico|servico|inicio|analise|historia|memoria|experiencia|independencia|consciencia|paciencia|urgencia|frequencia|sequencia|consequencia|referencia|preferencia|existencia|residencia|assistencia|previdencia|aliquota|isencao|tributacao|legislacao|declaracao|contribuicao|instituicao|situacao|relacao|operacao|transacao|aplicacao|simulacao|negociacao|renegociacao|amortizacao|capitalizacao|rentabilidade|liquidez|volatilidade|diversificacao)\b/gi;

function semAcento(texto: string): string[] {
  return [...new Set((String(texto ?? "").match(SEM_ACENTO) ?? []).map((w) => w.toLowerCase()))].slice(0, 20);
}

function tipoCapa(p: { cover_url?: string | null; cover_credit?: string | null }): string {
  const credit = String(p.cover_credit ?? "");
  const url = String(p.cover_url ?? "");
  if (!url) return "sem-capa";
  if (/ilustração: pauta/i.test(credit)) return "ilustrada";
  if (/pexels/i.test(credit) || /images\.pexels\.com/i.test(url)) return "pexels";
  if (/unsplash/i.test(credit) || /unsplash/i.test(url)) return "unsplash";
  if (/^imagem:/i.test(credit)) return "fonte";
  return "outra";
}

function gravarResultado(_db: DB, dados: unknown) {
  // O bucket post-images só aceita imagem (recusou application/json e text/plain).
  // O resultado da manutenção fica só no log da rodada, sem segredos.
  const resumo = dados as { acao?: string; inventario?: unknown; trocadas?: number };
  console.log(
    `🧪 MANUTENÇÃO resultado (log): acao=${resumo.acao ?? "?"} trocadas=${resumo.trocadas ?? "-"} inventario=${JSON.stringify(resumo.inventario ?? {})}`,
  );
}

// ---------------------------------------------------------------------------
// Saneamento editorial conservador dos pendentes (2026-12-17).
// Motivo da revisão (diagnóstico): auditoria factual indisponível/incompleta e
// valores sem confirmação oficial. A regra aqui NÃO inventa dado novo: remove a
// frase com a afirmação sem fonte ou troca o número específico por linguagem
// genérica/exemplo fictício declarado. Se sobrar resíduo da afirmação, o post
// NÃO publica e o motivo exato vai para o resultado.
// ---------------------------------------------------------------------------

export interface CamposPendente {
  title: string;
  excerpt: string;
  meta_description: string;
  content: string;
  hero_facts?: unknown;
}

export interface Saneamento {
  campos: CamposPendente;
  alteracoes: string[];
  residuos: string[];
}

function trecho(texto: string): string {
  return texto.replace(/\s+/g, " ").trim().slice(0, 160);
}

/** Remove frases (ou linhas de lista/título) que casam com o padrão. */
function removerFrases(texto: string, teste: RegExp, descricao: string, campo: string, alteracoes: string[]): string {
  if (!texto) return texto;
  const linhas = texto.split("\n").map((linha) => {
    const limpa = linha.trim();
    if (!limpa) return linha;
    // Título, item de lista, citação ou linha com link: remove a linha inteira.
    if (/^(#{1,6}\s|[-*+]\s|>\s|\|)/.test(limpa) || /https?:\/\//.test(linha)) {
      if (teste.test(linha)) {
        alteracoes.push(`${campo}: removida linha (${descricao}): "${trecho(linha)}"`);
        return "";
      }
      return linha;
    }
    // Protege separador de milhar (R$ 1.500) da divisão em frases.
    const protegido = linha.replace(/(\d)\.(\d{3}\b)/g, "$1\u0001$2");
    const frases = protegido.match(/[^.!?]+(?:[.!?]+["”')\]]*)?\s*/g) ?? [protegido];
    const mantidas = frases.filter((frase) => {
      const original = frase.replace(/\u0001/g, ".");
      if (teste.test(original)) {
        alteracoes.push(`${campo}: removida frase (${descricao}): "${trecho(original)}"`);
        return false;
      }
      return true;
    });
    return mantidas.join("").replace(/\u0001/g, ".").replace(/\s{2,}/g, " ").trimEnd();
  });
  return linhas
    .join("\n")
    .replace(/^\s*[-*+]\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function substituir(
  texto: string,
  padrao: RegExp,
  reposicao: string,
  descricao: string,
  campo: string,
  alteracoes: string[],
): string {
  if (!texto || !padrao.test(texto)) return texto;
  padrao.lastIndex = 0;
  const novo = texto.replace(padrao, reposicao);
  if (novo !== texto) alteracoes.push(`${campo}: ${descricao}`);
  return novo;
}

type Operacao = (texto: string, campo: string, alteracoes: string[]) => string;

const GENERICAS: Operacao[] = [
  (t, c, a) =>
    removerFrases(t, /estudos?\s+(mostra|mostram|aponta|apontam|indica|indicam)[^.!?]*\d+\s*%/i, "estatística atribuída a estudo sem fonte", c, a),
  (t, c, a) =>
    removerFrases(t, /(obrigad[oa]\s+por\s+lei|direito\s+garantido|garantia\s+legal\s+de)/i, "garantia legal sem fonte", c, a),
];

const OPERACOES: Record<string, Operacao[]> = {
  "conta-conjunta-ou-separada-casamento": [
    (t, c, a) =>
      removerFrases(
        t,
        /(bloqueio\s+judicial|penhora|conta\s+conjunta\s+pode\s+ser\s+bloqueada|bloqueio\s+de\s+valores\s+em\s+contas?\s+conjuntas?|indisponibilidade[^.!?]*(conta|saldo|judicial)|execu[çc][ãa]o\s+de\s+d[íi]vidas|d[íi]vida\s+de\s+um\s+(dos\s+dois|do\s+parceiro)[^.!?]*(conta|banco|bloqueio))/i,
        "regra de conta conjunta/bloqueio judicial sem fonte",
        c,
        a,
      ),
  ],
  "golpes-no-aluguel-e-contas-morar-sozinho": [
    (t, c, a) =>
      removerFrases(
        t,
        /(IPTU|CRECI|taxa\s+de\s+administra[çc][ãa]o|contrato\s+verbal[^.!?]*(garantia|v[áa]lid|lei|direito))/i,
        "garantia verbal/IPTU/CRECI sem comprovação",
        c,
        a,
      ),
  ],
  "como-organizar-as-contas-tdah": [
    (t, c, a) =>
      substituir(
        t,
        /\b80\s*%\s+(?:dos|das|de)\s+(?:adultos|pessoas|indiv[íi]duos)(?:\s+com\s+TDAH)?/gi,
        "muitas pessoas adultas com TDAH",
        "estatística de 80% sem fonte trocada por linguagem genérica",
        c,
        a,
      ),
    (t, c, a) => removerFrases(t, /80\s*%/, "percentual de 80% sem fonte", c, a),
  ],
  "formalizar-reajuste-salarial-email-rh": [
    (t, c, a) =>
      removerFrases(t, /(garante\s+o\s+reajuste|reajuste\s+garantido|empresa\s+[ée]\s+obrigada)/i, "garantia de reajuste sem fonte", c, a),
  ],
  "guardar-cem-reais-reserva-de-emergencia": [
    (t, c, a) =>
      substituir(t, /Selic[^.!?\n]{0,40}?14[,.]25\s*%/gi, "taxa básica de juros", "taxa Selic específica removida", c, a),
    (t, c, a) =>
      substituir(t, /14[,.]25\s*%(?:\s+ao\s+ano)?/g, "uma taxa que muda ao longo do tempo", "percentual específico removido", c, a),
    (t, c, a) =>
      substituir(
        t,
        /(?:poupan[çc]a[^.!?\n]{0,40}?)?0[,.]5\s*%\s*(?:ao\s+m[êe]s|a\.m\.)/gi,
        "um rendimento baixo",
        "rendimento específico da poupança removido",
        c,
        a,
      ),
    (t, c, a) =>
      substituir(t, /CDB[^.!?\n]{0,40}?100\s*%\s*(?:do\s+)?CDI/gi, "CDB de liquidez diária", "percentual de CDB/CDI removido", c, a),
    (t, c, a) =>
      substituir(t, /100\s*%\s*(?:do\s+)?CDI/gi, "liquidez diária", "percentual de CDI removido", c, a),
    (t, c, a) =>
      substituir(
        t,
        /rendem\s+cem\s+por\s+cento\s+do\s+CDI/gi,
        "oferecem rendimento com liquidez diária",
        "rendimento de cem por cento do CDI (por extenso) suavizado",
        c,
        a,
      ),
    (t, c, a) =>
      substituir(
        t,
        /rende\s+cem\s+por\s+cento\s+do\s+CDI/gi,
        "oferece rendimento com liquidez diária",
        "rendimento de cem por cento do CDI (por extenso) suavizado",
        c,
        a,
      ),
    (t, c, a) =>
      substituir(t, /cem\s+por\s+cento\s+do\s+CDI/gi, "rendimento com liquidez diária", "percentual de CDI por extenso removido", c, a),
    (t, c, a) =>
      removerFrases(t, /juros[^.!?]*\d+[,.]?\d*\s*%/i, "taxa de juros específica sem fonte", c, a),
  ],
  "quando-vale-a-pena-trocar-divida-cara": [
    (t, c, a) =>
      substituir(
        t,
        /(?:passa|passam|chega|chegam|ultrapassa\w*|acima\s+de|mais\s+de)\s+400\s*%(?:\s+ao\s+ano)?/gi,
        "são muito altos",
        "juros de 400% sem fonte trocados por linguagem genérica",
        c,
        a,
      ),
    (t, c, a) =>
      substituir(t, /400\s*%(?:\s+ao\s+ano)?/g, "taxas muito altas", "percentual de 400% removido", c, a),
    (t, c, a) =>
      removerFrases(
        t,
        /(consignado|empr[ée]stimo\s+pessoal)[^.!?]*\d+[,.]?\d*\s*%|\d+[,.]?\d*\s*%[^.!?]*(consignado|empr[ée]stimo\s+pessoal)/i,
        "taxa de consignado/pessoal sem fonte",
        c,
        a,
      ),
    (t, c, a) =>
      removerFrases(t, /juros[^.!?]*\d+[,.]?\d*\s*%/i, "taxa de juros específica sem fonte", c, a),
  ],
  "dinheiro-que-sobra-alta-faturamento-pj": [
    (t, c, a) =>
      substituir(
        t,
        /sal[áa]rio\s+m[íi]nimo[^.!?\n]{0,30}?R\$\s*1\.621(?:[,.]\d{2})?/gi,
        "salário mínimo vigente",
        "valor de salário mínimo sem fonte removido",
        c,
        a,
      ),
    (t, c, a) => substituir(t, /R\$\s*1\.621(?:[,.]\d{2})?/g, "o salário mínimo vigente", "valor sem fonte removido", c, a),
    (t, c, a) =>
      removerFrases(t, /(DAS|MEI)[^.!?]*R\$\s*\d|R\$\s*(?:86[,.]05|90[,.]05)/i, "valor de DAS MEI sem fonte", c, a),
  ],
  "conversas-dificeis-dinheiro-saude-casal": [
    (t, c, a) =>
      removerFrases(
        t,
        /(press[ãa]o\s+arterial|press[ãa]o[^.!?]*(sobe|eleva|aumenta|dispara)|hipertens[ãa]o)/i,
        "afirmação de saúde sem comprovação",
        c,
        a,
      ),
  ],
};

/** Padrões que NÃO podem sobrar no texto para o post poder publicar. */
const RESIDUOS: Record<string, { padrao: RegExp; descricao: string }[]> = {
  "conta-conjunta-ou-separada-casamento": [
    {
      padrao: /bloqueio\s+judicial|penhora|bloqueio\s+de\s+valores\s+em\s+contas?\s+conjuntas?|indisponibilidade[^.!?]*(conta|saldo|judicial)|execu[çc][ãa]o\s+de\s+d[íi]vidas/i,
      descricao: "regra de bloqueio judicial/penhora sem fonte",
    },
  ],
  "golpes-no-aluguel-e-contas-morar-sozinho": [
    { padrao: /IPTU|CRECI|taxa\s+de\s+administra[çc][ãa]o/i, descricao: "IPTU/CRECI/taxa de administração sem comprovação" },
    { padrao: /contrato\s+verbal[^.!?]*garantia/i, descricao: "garantia em contrato verbal sem fonte" },
  ],
  "como-organizar-as-contas-tdah": [{ padrao: /80\s*%/, descricao: "estatística de 80% sem fonte" }],
  "formalizar-reajuste-salarial-email-rh": [
    { padrao: /obrigad[oa]\s+por\s+lei|direito\s+garantido|garante\s+o\s+reajuste/i, descricao: "garantia legal/de reajuste sem fonte" },
  ],
  "guardar-cem-reais-reserva-de-emergencia": [
    {
      padrao: /14[,.]25|0[,.]5\s*%|100\s*%\s*(?:do\s+)?CDI|cem\s+por\s+cento\s+do\s+CDI/i,
      descricao: "taxa específica Selic/poupança/CDB sem fonte",
    },
    { padrao: /Selic[^.!?]*\d+[,.]?\d*\s*%/i, descricao: "Selic com percentual sem fonte" },
  ],
  "quando-vale-a-pena-trocar-divida-cara": [
    { padrao: /400\s*%/, descricao: "juros de 400% sem fonte" },
    {
      padrao: /(consignado|empr[ée]stimo\s+pessoal)[^.!?]*\d+[,.]?\d*\s*%/i,
      descricao: "taxa de consignado/pessoal sem fonte",
    },
  ],
  "dinheiro-que-sobra-alta-faturamento-pj": [
    { padrao: /86[,.]05|90[,.]05|1\.621/, descricao: "valor DAS/salário mínimo sem fonte" },
    { padrao: /(DAS|sal[áa]rio\s+m[íi]nimo)[^.!?]*R\$\s*\d/i, descricao: "valor oficial específico sem fonte" },
  ],
  "conversas-dificeis-dinheiro-saude-casal": [
    { padrao: /press[ãa]o\s+arterial|hipertens[ãa]o/i, descricao: "afirmação de saúde sem comprovação" },
  ],
};

const NOTAS: Record<string, { quando: RegExp; nota: string; descricao: string }> = {
  "conta-conjunta-ou-separada-casamento": {
    quando: /R\$\s*1[.,]500|R\$\s*1[.,]200|60\s*%|40\s*%/,
    nota: "> **Exemplo fictício:** os valores e percentuais citados neste artigo são apenas uma ilustração para mostrar a conta. Adapte aos números reais da sua casa antes de decidir.",
    descricao: "exemplo do casal marcado como fictício",
  },
  "dinheiro-que-sobra-alta-faturamento-pj": {
    quando: /DAS|MEI|sal[áa]rio\s+m[íi]nimo/i,
    nota: "> **Confira antes de pagar:** valores de DAS e de salário mínimo mudam com o tempo. Consulte a tabela oficial vigente no mês do pagamento em vez de usar um valor citado em artigo.",
    descricao: "aviso para conferir tabela oficial vigente",
  },
  "guardar-cem-reais-reserva-de-emergencia": {
    quando: /Selic|poupan[çc]a|CDB|CDI/i,
    nota: "> **Taxas mudam:** rendimentos de poupança, CDB e da taxa básica de juros variam ao longo do tempo. Confira as condições vigentes antes de decidir onde guardar a reserva.",
    descricao: "aviso de que taxas mudam",
  },
  "quando-vale-a-pena-trocar-divida-cara": {
    quando: /juros|consignado|cart[ãa]o/i,
    nota: "> **Compare o custo total:** taxas de juros variam por banco, perfil e momento. Antes de trocar uma dívida, compare o custo efetivo total das propostas reais que você recebeu.",
    descricao: "aviso para comparar custo efetivo total",
  },
};

function sanearHeroFacts(valor: unknown, ops: Operacao[], alteracoes: string[], residuos: { padrao: RegExp }[]): unknown {
  if (typeof valor === "string") {
    let texto = valor;
    for (const op of ops) texto = op(texto, "hero_facts", alteracoes);
    return texto;
  }
  if (Array.isArray(valor)) {
    const itens = valor
      .map((item) => sanearHeroFacts(item, ops, alteracoes, residuos))
      .filter((item) => {
        const json = JSON.stringify(item ?? "");
        const ruim = residuos.some((r) => r.padrao.test(json));
        if (ruim) alteracoes.push(`hero_facts: destaque removido por conter afirmação sem fonte: "${trecho(json)}"`);
        return !ruim;
      });
    return itens;
  }
  if (valor && typeof valor === "object") {
    const saida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor as Record<string, unknown>))
      saida[k] = sanearHeroFacts(v, ops, alteracoes, residuos);
    return saida;
  }
  return valor;
}

export function sanearPendente(slug: string, entrada: CamposPendente): Saneamento {
  const alteracoes: string[] = [];
  const ops = [...GENERICAS, ...(OPERACOES[slug] ?? [])];
  const campos: CamposPendente = {
    title: entrada.title ?? "",
    excerpt: entrada.excerpt ?? "",
    meta_description: entrada.meta_description ?? "",
    content: entrada.content ?? "",
    hero_facts: entrada.hero_facts,
  };
  for (const campo of ["title", "excerpt", "meta_description", "content"] as const) {
    let texto = campos[campo];
    for (const op of ops) texto = op(texto, campo, alteracoes);
    campos[campo] = texto;
  }
  const residuosDef = RESIDUOS[slug] ?? [];
  if (campos.hero_facts !== undefined)
    campos.hero_facts = sanearHeroFacts(campos.hero_facts, ops, alteracoes, residuosDef);

  const nota = NOTAS[slug];
  if (nota && nota.quando.test([campos.excerpt, campos.content].join("\n")) && !campos.content.includes(nota.nota.slice(0, 40))) {
    campos.content = `${nota.nota}\n\n${campos.content.trim()}`;
    alteracoes.push(`content: ${nota.descricao}`);
  }
  if (!alteracoes.length)
    alteracoes.push("nenhuma afirmação específica localizada para remover; motivo registrado era auditoria factual indisponível/incompleta");

  const textoFinal = [
    campos.title,
    campos.excerpt,
    campos.meta_description,
    campos.content,
    JSON.stringify(campos.hero_facts ?? ""),
  ].join("\n");
  const residuos = residuosDef.filter((r) => r.padrao.test(textoFinal)).map((r) => r.descricao);
  return { campos, alteracoes, residuos };
}


async function diagnosticar(db: DB) {
  const { data: posts, error } = await db
    .from("posts")
    .select(
      "id,niche_id,title,slug,excerpt,meta_description,content,status,word_count,cover_url,cover_credit,cover_hint,photo_keyword,created_at,published_at,updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  const { data: niches } = await db
    .from("niches")
    .select("id,name,active,require_review,sensitive,image_source,paused_reason");
  const nicheById = new Map((niches ?? []).map((n: any) => [n.id, n]));
  const { data: runs } = await db
    .from("pipeline_runs")
    .select("niche_id,step,status,message,source,created_at")
    .in("step", ["publish", "write", "seo", "cover", "photo", "run"])
    .order("created_at", { ascending: false })
    .limit(400);
  const { data: secret } = await db.from("secret_settings").select("*").eq("id", 1).maybeSingle();

  const inventario: Record<string, number> = {};
  for (const p of posts ?? []) {
    const k = `${p.status}:${tipoCapa(p)}`;
    inventario[k] = (inventario[k] ?? 0) + 1;
  }

  const pendentes = (posts ?? [])
    .filter((p: any) => p.status !== "published")
    .map((p: any) => {
      const texto = [p.title, p.excerpt, p.meta_description, p.content].join("\n");
      const niche = nicheById.get(p.niche_id);
      const logs = (runs ?? [])
        .filter((r: any) => String(r.message ?? "").includes(p.slug) || String(r.message ?? "").includes(p.title))
        .slice(0, 6)
        .map((r: any) => ({ step: r.step, status: r.status, source: r.source, created_at: r.created_at, message: String(r.message).slice(0, 600) }));
      return {
        title: p.title,
        slug: p.slug,
        status: p.status,
        created_at: p.created_at,
        published_at: p.published_at,
        word_count: p.word_count,
        excerpt: p.excerpt,
        meta_description: p.meta_description,
        cover: tipoCapa(p),
        cover_credit: p.cover_credit,
        niche: niche
          ? { name: niche.name, require_review: !!niche.require_review, sensitive: !!niche.sensitive, image_source: niche.image_source }
          : null,
        estrangeiros: foreignChars(texto),
        palavrasEstrangeiras: foreignWords(texto),
        tituloSemAcento: semAcento(p.title),
        corpoSemAcento: semAcento(p.content),
        motivosEditoriaisHoje: motivosEditoriais(p.title, [p.excerpt, p.meta_description, p.content].join("\n")),
        logs,
      };
    });

  const resultado = {
    geradoEm: new Date().toISOString(),
    acao: "diagnosticar",
    cloudflareSalva: Boolean(String(secret?.cloudflare_account_id ?? "").trim() && String(secret?.cloudflare_api_token ?? "").trim()),
    totalPosts: (posts ?? []).length,
    inventario,
    niches: (niches ?? []).map((n: any) => ({
      name: n.name,
      active: n.active,
      require_review: !!n.require_review,
      sensitive: !!n.sensitive,
      image_source: n.image_source,
      paused_reason: n.paused_reason,
    })),
    pendentes,
    capasPexels: (posts ?? [])
      .filter((p: any) => tipoCapa(p) === "pexels")
      .map((p: any) => ({ slug: p.slug, title: p.title, status: p.status, cover_credit: p.cover_credit })),
  };
  gravarResultado(db, resultado);
  console.log(
    `🧪 MANUTENÇÃO diagnóstico: ${resultado.totalPosts} posts, inventário ${JSON.stringify(inventario)}, ${pendentes.length} não publicado(s), cloudflare salva: ${resultado.cloudflareSalva ? "sim" : "não"}.`,
  );
  for (const p of pendentes)
    console.log(
      `🧪 PENDENTE ${p.status} ${p.slug} | nicho ${p.niche?.name ?? "?"} require_review=${p.niche?.require_review} sensitive=${p.niche?.sensitive} | estrangeiros=${p.estrangeiros.join(" ") || "-"} | título sem acento=${p.tituloSemAcento.join(",") || "-"} | logs=${p.logs.map((l: any) => `${l.step}: ${l.message}`).join(" || ") || "nenhum"}`,
    );
}

async function executar(db: DB, cfg: ManutencaoConfig) {
  const { data: secret } = await db.from("secret_settings").select("*").eq("id", 1).maybeSingle();
  const cloudflare = { accountId: secret?.cloudflare_account_id, token: secret?.cloudflare_api_token };
  const lote = Math.max(1, Math.min(20, Number(cfg.lote) || 10));

  // 1) Capas: troca Pexels -> ilustração padrão, em lote, sem fallback que desfaça a troca.
  const trocadas = await makeCovers({
    db,
    apiKey: "",
    textModel: "gemini-2.5-flash",
    imageModel: "gemini-2.5-flash-image",
    settings: null,
    pexelsKey: null,
    cloudflare,
    maxPerRun: lote,
    maxPerDay: 200,
    hasTime: () => true,
    replacePexels: true,
  });
  console.log(`🧪 MANUTENÇÃO capas trocadas nesta rodada: ${trocadas}`);

  // 2) Publicação dos slugs liberados, somente após saneamento conservador.
  const publicados: string[] = [];
  const publicadosDetalhe: { slug: string; alteracoes: string[] }[] = [];
  const barrados: { slug: string; motivo: string; alteracoesTentadas?: string[] }[] = [];
  for (const slug of cfg.publicar ?? []) {
    const { data: p } = await db.from("posts").select("*").eq("slug", slug).maybeSingle();
    if (!p) {
      barrados.push({ slug, motivo: "post não encontrado" });
      continue;
    }
    if (p.status === "published") {
      publicados.push(slug);
      publicadosDetalhe.push({ slug, alteracoes: ["já estava publicado; nenhuma alteração nesta rodada"] });
      continue;
    }
    const novoTitulo = cfg.corrigirTitulo?.[slug]?.trim();
    const saneado = sanearPendente(slug, {
      title: novoTitulo || p.title,
      excerpt: p.excerpt ?? "",
      meta_description: p.meta_description ?? "",
      content: p.content ?? "",
      hero_facts: p.hero_facts,
    });
    if (saneado.residuos.length) {
      barrados.push({
        slug,
        motivo: `saneamento não removeu com segurança: ${saneado.residuos.join("; ")}`,
        alteracoesTentadas: saneado.alteracoes,
      });
      continue;
    }
    const texto = [saneado.campos.title, saneado.campos.excerpt, saneado.campos.meta_description, saneado.campos.content].join("\n");
    const estrangeiros = foreignChars(texto);
    if (estrangeiros.length) {
      barrados.push({ slug, motivo: `caracteres estrangeiros: ${estrangeiros.join(" ")}`, alteracoesTentadas: saneado.alteracoes });
      continue;
    }
    const palavrasAntes = String(p.content ?? "").split(/\s+/).filter(Boolean).length;
    const palavrasDepois = saneado.campos.content.split(/\s+/).filter(Boolean).length;
    if (!saneado.campos.content.trim() || !saneado.campos.title.trim() || palavrasDepois < palavrasAntes * 0.65) {
      barrados.push({
        slug,
        motivo: `saneamento removeria texto demais (${palavrasAntes} -> ${palavrasDepois} palavras); precisa de revisão humana`,
        alteracoesTentadas: saneado.alteracoes,
      });
      continue;
    }
    const { error } = await db
      .from("posts")
      .update({
        title: saneado.campos.title,
        excerpt: saneado.campos.excerpt,
        meta_description: saneado.campos.meta_description,
        content: saneado.campos.content,
        ...(saneado.campos.hero_facts !== undefined ? { hero_facts: saneado.campos.hero_facts } : {}),
        word_count: palavrasDepois,
        status: "published",
        published_at: p.published_at ?? new Date().toISOString(),
      })
      .eq("id", p.id);
    if (error) barrados.push({ slug, motivo: error.message, alteracoesTentadas: saneado.alteracoes });
    else {
      publicados.push(slug);
      publicadosDetalhe.push({ slug, alteracoes: saneado.alteracoes });
      console.log(`🧪 MANUTENÇÃO publicado após saneamento: ${slug}`);
      for (const alt of saneado.alteracoes) console.log(`🧪 MANUTENÇÃO alteração ${slug}: ${alt}`);
    }
  }
  for (const b of barrados) console.log(`🧪 MANUTENÇÃO NÃO publicado: ${b.slug} — ${b.motivo}`);

  // 2b) Correção de resíduos em posts já publicados (verificação pós-publicação).
  const corrigidos: { slug: string; alteracoes: string[] }[] = [];
  for (const slug of cfg.corrigir ?? []) {
    const { data: p } = await db.from("posts").select("*").eq("slug", slug).maybeSingle();
    if (!p) {
      console.log(`🧪 MANUTENÇÃO correção ignorada (não encontrado): ${slug}`);
      continue;
    }
    const saneado = sanearPendente(slug, {
      title: p.title,
      excerpt: p.excerpt ?? "",
      meta_description: p.meta_description ?? "",
      content: p.content ?? "",
      hero_facts: p.hero_facts,
    });
    if (saneado.residuos.length) {
      console.log(`🧪 MANUTENÇÃO correção NÃO aplicada: ${slug} — resíduo: ${saneado.residuos.join("; ")}`);
      continue;
    }
    const mudou =
      saneado.campos.content !== (p.content ?? "") ||
      saneado.campos.excerpt !== (p.excerpt ?? "") ||
      saneado.campos.meta_description !== (p.meta_description ?? "") ||
      JSON.stringify(saneado.campos.hero_facts ?? null) !== JSON.stringify(p.hero_facts ?? null);
    if (!mudou) {
      console.log(`🧪 MANUTENÇÃO correção sem alteração necessária: ${slug}`);
      continue;
    }
    const palavrasDepois = saneado.campos.content.split(/\s+/).filter(Boolean).length;
    const { error } = await db
      .from("posts")
      .update({
        excerpt: saneado.campos.excerpt,
        meta_description: saneado.campos.meta_description,
        content: saneado.campos.content,
        ...(saneado.campos.hero_facts !== undefined ? { hero_facts: saneado.campos.hero_facts } : {}),
        word_count: palavrasDepois,
      })
      .eq("id", p.id);
    if (error) console.log(`🧪 MANUTENÇÃO correção falhou: ${slug} — ${error.message}`);
    else {
      corrigidos.push({ slug, alteracoes: saneado.alteracoes });
      console.log(`🧪 MANUTENÇÃO corrigido já publicado: ${slug}`);
      for (const alt of saneado.alteracoes) console.log(`🧪 MANUTENÇÃO alteração ${slug}: ${alt}`);
    }
  }

  // 3) Estado final resumido.
  const { data: posts } = await db.from("posts").select("slug,title,status,cover_url,cover_credit").limit(300);
  const inventario: Record<string, number> = {};
  for (const p of posts ?? []) {
    const k = `${p.status}:${tipoCapa(p)}`;
    inventario[k] = (inventario[k] ?? 0) + 1;
  }
  gravarResultado(db, {
    geradoEm: new Date().toISOString(),
    acao: "executar",
    trocadas,
    publicados,
    publicadosDetalhe,
    barrados,
    corrigidos,
    inventario,
    restantesPexels: (posts ?? []).filter((p: any) => tipoCapa(p) === "pexels").map((p: any) => p.slug),
    naoPublicados: (posts ?? []).filter((p: any) => p.status !== "published").map((p: any) => ({ slug: p.slug, status: p.status })),
  });
  console.log(`🧪 MANUTENÇÃO inventário final: ${JSON.stringify(inventario)}`);
}

/** Devolve true se a manutenção assumiu a rodada (o robô normal não roda). */
export async function manutencaoCapas(db: DB): Promise<boolean> {
  const path = "scripts/manutencao.json";
  if (!existsSync(path)) return false;
  let cfg: ManutencaoConfig;
  try {
    cfg = JSON.parse(readFileSync(path, "utf8")) as ManutencaoConfig;
  } catch {
    return false;
  }
  if (cfg.acao === "diagnosticar") {
    await diagnosticar(db);
    return true;
  }
  if (cfg.acao === "executar") {
    await executar(db, cfg);
    return true;
  }
  return false;
}

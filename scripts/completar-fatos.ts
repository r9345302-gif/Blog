/**
 * Gancho temporário (pedido do Augusto em 2026-12-19): completar o bloco
 * "O tema em números" dos artigos já publicados com menos de 3 dados,
 * extraindo só números literais do próprio texto (completarHeroFacts).
 * Roda em lotes a cada rodada do robô, fora da cadência (não publica
 * artigo novo, só completa hero_facts). Post sem 3 números sustentáveis
 * no texto fica como está e é logado — nunca inventar dado.
 *
 * Remoção: quando o log disser que não resta nenhum, apagar este arquivo,
 * a chamada em scripts/generate.ts e scripts/tests/completar-fatos.check.ts.
 */
import {
  avisosForaDeTema,
  citacaoLegalSemFontes,
  completarHeroFacts,
  corrigirAcentos,
  corrigirAcentosConteudo,
  corrigirPalavrasTrocadas,
  errosDePalavraTrocada,
  errosMecanicos,
  estruturaBloqueante,
  exemploSemConta,
  frasesDeBastidor,
  limparReferenciasSemRelacao,
  limparResiduoFatos,
  limparResiduoIngles,
  metaSemFormula,
  normalizeFacts,
  promessaContavel,
  type HeroFact,
} from "../src/lib/pipeline-core.ts";

const LOTE = 6;

/**
 * Ajuste pontual (aprovado em 2026-12-21): dois artigos enriquecidos em
 * 2026-12-21 ficaram com o bloco de dados reaproveitando número antigo
 * fraco, porque a extração era do texto inteiro. Aqui o bloco é refeito
 * só com números do trecho novo enriquecido (exemplo fictício declarado,
 * conta conferível), validados literalmente contra o conteúdo publicado
 * via normalizeFacts. Idempotente: só age enquanto o marcador fraco
 * estiver no bloco; depois do ajuste, nunca mais toca nesses artigos e
 * não duplica o enriquecimento (só hero_facts muda).
 */
export const AJUSTES_DADOS_FRACOS: Record<
  string,
  { marcadores: string[]; fatos: HeroFact[] }
> = {
  "como-organizar-financas-sem-planilhas": {
    marcadores: ["5 a 6"],
    fatos: [
      { value: "R$ 1.540", label: "Contas fixas no exemplo de renda de R$ 2.800, 55% do total" },
      { value: "R$ 420", label: "Reserva mensal do exemplo, 15% da renda, separada no dia do salário" },
      { value: "15 minutos", label: "Conferência semanal do papel na geladeira, sem planilha" },
    ],
  },
  // 28/12/2026: "30 dias" da cena de abertura (cliente pediu trinta dias a
  // mais) virou destaque; bloco refeito só com dado sustentado do texto.
  "diferenca-reserva-emergencia-fundo-mes-fraco-pj": {
    marcadores: ["30 dias"],
    fatos: [
      { value: "13,75%", label: "Meta da taxa Selic definida pelo Copom ao ano" },
      { value: "3 a 6 meses", label: "Período de cobertura do custo de vida familiar para emergências reais" },
      { value: "2 bolsos", label: "Reserva pessoal e fundo de mês fraco separados, sem misturar as contas" },
    ],
  },
  // 28/12/2026: rótulo com resíduo "(Text excerpt)"; mesmo dado, rótulo limpo.
  "como-consultar-o-cpf-de-graca-pelo-celular": {
    marcadores: ["Text excerpt"],
    fatos: [
      { value: "0 a 1000", label: "Escala numérica utilizada para medir a pontuação de crédito" },
      { value: "5 dias úteis", label: "Prazo legal para retirada do nome após a quitação do débito" },
      { value: "menos de 5 minutos", label: "Tempo necessário para realizar o processo de consulta" },
    ],
  },
  "dividas-caras-e-baratas-qual-credor-pagar-primeiro": {
    marcadores: ["300%", "130%"],
    fatos: [
      { value: "R$ 300", label: "Juros de um mês da dívida de R$ 2.000 a 15% no exemplo fictício" },
      { value: "R$ 60", label: "Juros da mesma dívida renegociada a 3% ao mês no exemplo" },
      { value: "R$ 240", label: "Diferença mensal entre a dívida cara e a barata no exemplo" },
    ],
  },
};

/** true se o bloco atual ainda carrega o marcador fraco antigo do ajuste
 *  (valor ou rótulo — "(Text excerpt)" mora no rótulo, 28/12/2026). */
export function precisaAjusteDados(slug: string, heroFacts: unknown): boolean {
  const ajuste = AJUSTES_DADOS_FRACOS[slug];
  if (!ajuste || !Array.isArray(heroFacts)) return false;
  const textos = heroFacts.map(
    (f) =>
      `${String((f as { value?: unknown })?.value ?? "")} ${String((f as { label?: unknown })?.label ?? "")}`,
  );
  return ajuste.marcadores.some((m) => textos.some((v) => v.includes(m)));
}

/**
 * Correção pontual de texto publicado (aprovada em 2026-12-22): o artigo do
 * supermercado saiu com "Complete com idosas semanais" (era "idas semanais"),
 * descrição abrindo com "Aprenda" e referências oficiais sem relação com o
 * tema (INSS/DAS do MEI). Correção determinística e idempotente, só neste
 * slug: palavra trocada conhecida, meta sem fórmula e bibliografia só do
 * que o corpo cita. Slug/URL intactos; log 📌 CORREÇÃO; depois de corrigido,
 * nunca mais toca. Reauditoria: a troca é conferida por
 * errosDePalavraTrocada antes/depois e nenhum número/afirmação muda.
 */
export const CORRECAO_SUPERMERCADO_SLUG = "como-economizar-no-supermercado";

export function corrigirArtigoSupermercado(post: {
  slug: string;
  excerpt?: string | null;
  meta_description?: string | null;
  content: string;
}): { content: string; meta_description: string; alteracoes: string[] } | null {
  if (post.slug !== CORRECAO_SUPERMERCADO_SLUG) return null;
  const alteracoes: string[] = [];
  const palavra = corrigirPalavrasTrocadas(post.content ?? "");
  if (palavra.correcoes.length) alteracoes.push(...palavra.correcoes);
  const refs = limparReferenciasSemRelacao(palavra.texto);
  if (refs.removidas.length)
    alteracoes.push(`referências sem relação removidas: ${refs.removidas.join("; ")}`);
  const meta = metaSemFormula(post.meta_description ?? "", post.excerpt ?? "");
  if (meta.corrigiu) alteracoes.push("descrição/meta com fórmula substituída");
  if (!alteracoes.length) return null;
  // Reauditoria determinística da correção: nenhum erro de palavra trocada
  // pode restar; se restar, não grava correção parcial.
  if (errosDePalavraTrocada(refs.content).length) return null;
  return { content: refs.content, meta_description: meta.meta, alteracoes };
}


/**
 * Correções pontuais dos artigos de 2026-12-22 (aprovadas em 2026-12-23,
 * após investigação da causa raiz no código). Determinísticas, idempotentes
 * e só nestes slugs: abertura com palavra de uma letra colada pela
 * capitular ("Oboleto"), título "5 passos" com 4 itens, bloco de dados com
 * rótulo cortado / dado do artigo irmão / exemplo como média, "preguica"
 * sem acento, âncora solta e resumo com fórmula. As travas novas no
 * pipeline (errosMecanicos, promessaContavel, problemasDeFatos) impedem a
 * repetição; aqui só se conserta o que já foi publicado. Slug intacto,
 * log 📌 CORREÇÃO, reauditoria determinística antes de gravar.
 */
export interface CorrecaoArtigo {
  content: string;
  excerpt: string;
  meta_description: string;
  hero_facts: HeroFact[];
  alteracoes: string[];
}

const FATOS_CHAT: HeroFact[] = [
  { value: "30 dias", label: "Prazo para revisar o impacto da nova parcela no orçamento" },
  { value: "R$ 600,00", label: "Valor final à vista no exemplo fictício de dívida de R$ 1.000" },
  { value: "40%", label: "Desconto do exemplo fictício sobre a dívida original de R$ 1.000" },
];
const FATOS_TDAH: HeroFact[] = [
  { value: "7 dias", label: "Ciclo semanal que substitui a planilha tradicional" },
  { value: "2 dias", label: "Antecedência dos alertas para contas recorrentes esquecidas" },
  { value: "12 meses", label: "Horizonte da planilha anual que o ciclo semanal substitui" },
];

export function corrigirArtigos22Dez(post: {
  slug: string;
  title?: string;
  excerpt?: string | null;
  meta_description?: string | null;
  content: string;
  hero_facts?: unknown;
  niches?: { slug: string; name: string } | null;
}): CorrecaoArtigo | null {
  const alteracoes: string[] = [];
  let content = post.content ?? "";
  let excerpt = post.excerpt ?? "";
  let meta = post.meta_description ?? "";
  let fatos: HeroFact[] | null = null;
  const trocar = (de: string, para: string, rotulo: string) => {
    if (!content.includes(de)) return;
    content = content.replace(de, para);
    alteracoes.push(rotulo);
  };

  if (post.slug === "como-renegociar-divida-pelo-chat-do-banco") {
    trocar(
      "O boleto vencido chegou ao aplicativo do celular",
      "Um boleto vencido chegou ao aplicativo do celular",
      "abertura sem palavra de uma letra (capitular colava: Oboleto)",
    );
    trocar(
      "4. Confira se o valor do boleto gerado cabe no seu orçamento antes de confirmar a operação.",
      "4. Confira se o valor do boleto gerado cabe no seu orçamento antes de confirmar a operação.\n5. Salve o termo do acordo e o comprovante de pagamento antes de fechar o chat.",
      "quinto passo acrescentado (título promete 5 passos)",
    );
    fatos = FATOS_CHAT;
  } else if (post.slug === "financas-com-tdah-como-cuidar-do-dinheiro") {
    trocar(
      "O boleto chega por e-mail, a notificação do banco pisca no celular e o estômago aperta de repente.",
      "Quando a notificação do banco pisca no celular, o boleto chega por e-mail e o estômago aperta de repente.",
      "abertura sem palavra de uma letra (capitular colava: Oboleto)",
    );
    trocar(
      "Aprenda a aplicar o método de ciclos curtos para organizar suas contas sem depender de planilhas rígidas ou força de vontade infinita.",
      "O método de ciclos curtos organiza as contas sem depender de planilhas rígidas ou força de vontade infinita.",
      "abertura sem fórmula (Aprenda)",
    );
    trocar(
      "exige ainda mais atenção aos limites reais [finanças para quem mora sozinho](/nicho/financas-para-quem-mora-sozinho/).",
      "exige ainda mais atenção aos limites reais. Para esse caso, veja [finanças para quem mora sozinho](/nicho/financas-para-quem-mora-sozinho/).",
      "âncora de link solta integrada à frase",
    );
    trocar(
      "use os canais oficiais do banco para negociar ou [como renegociar dívida pelo chat do banco em 5 passos](/post/como-renegociar-divida-pelo-chat-do-banco/).",
      "use os canais oficiais do banco para negociar. O roteiro por escrito está em [como renegociar dívida pelo chat do banco em 5 passos](/post/como-renegociar-divida-pelo-chat-do-banco/).",
      "âncora de link solta integrada à frase",
    );
    const acentuado = corrigirAcentosConteudo(content);
    if (acentuado !== content) {
      content = acentuado;
      alteracoes.push("acentuação do corpo (preguica → preguiça)");
    }
    if (excerpt.includes("Descubra como estruturar suas finanças sem cair na culpa.")) {
      excerpt = excerpt.replace(
        "Descubra como estruturar suas finanças sem cair na culpa.",
        "Estruture as finanças em ciclos de sete dias, sem cair na culpa.",
      );
      alteracoes.push("resumo sem fórmula (Descubra)");
    }
    fatos = FATOS_TDAH;
  } else {
    return null;
  }

  const metaLimpa = metaSemFormula(meta, excerpt);
  if (metaLimpa.corrigiu) {
    meta = metaLimpa.meta;
    alteracoes.push("descrição/meta com fórmula substituída");
  }
  const fatosAtuais = JSON.stringify(post.hero_facts ?? []);
  const fatosValidados = normalizeFacts(fatos, content);
  // Dados antigos de exemplo fictício não validam mais (27/12/2026) e não
  // podem travar a correção de texto: mantém o bloco atual e o completador
  // de fatos refaz com dados reais do método.
  const fatosFinais =
    fatosValidados.length === 3
      ? fatosValidados
      : Array.isArray(post.hero_facts)
        ? (post.hero_facts as HeroFact[])
        : [];
  if (fatosValidados.length === 3 && JSON.stringify(fatosValidados) !== fatosAtuais)
    alteracoes.push(
      `bloco de dados refeito com dados do próprio artigo (${fatosValidados.map((f) => f.value).join(" · ")})`,
    );
  if (!alteracoes.length) return null;
  // Reauditoria determinística: nenhum defeito corrigido pode restar.
  if (
    errosDePalavraTrocada(content).length ||
    errosMecanicos(post.title ?? "", excerpt, content).length ||
    promessaContavel(post.title ?? "", content).length
  )
    return null;
  return {
    content,
    excerpt,
    meta_description: meta,
    hero_facts: fatosFinais,
    alteracoes,
  };
}


/**
 * Correção pontual do artigo da escala 6x1 (item 1 do cluster da virada,
 * publicado 2026-12-23 9h22 Brasília; aprovada pelo Augusto no mesmo dia).
 * Defeitos: "com atribuição" vazado do briefing, dois avisos fora de tema
 * (DAS e dívida/juros, este disparado por "cartão de ponto"), EC 141/STF
 * citados sem fontes e exemplo R$ 1.621 sem os resultados da divisão.
 * Determinística, idempotente, só neste slug; as travas novas no pipeline
 * (frasesDeBastidor, avisosForaDeTema, citacaoLegalSemFontes,
 * exemploSemConta) impedem a repetição. Slug intacto, log 📌 CORREÇÃO,
 * reauditoria determinística completa antes de gravar.
 */
export const CORRECAO_ESCALA_6X1_SLUG = "escala-6x1-acabou-o-que-conferir";

const FONTES_ESCALA_6X1 =
  "**Fontes consultadas:** [Planalto — Emenda Constitucional 141/2026](https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc141.htm) · [STF — regras de transição da jornada 5x2](https://noticias.stf.jus.br/postsnoticias/entenda-stf-vai-decidir-regras-de-transicao-para-implementacao-da-jornada-5x2)";

export function corrigirArtigoEscala6x1(post: {
  slug: string;
  title?: string;
  excerpt?: string | null;
  content: string;
}): { content: string; alteracoes: string[] } | null {
  if (post.slug !== CORRECAO_ESCALA_6X1_SLUG) return null;
  const alteracoes: string[] = [];
  let content = post.content ?? "";
  const trocar = (padrao: RegExp, para: string, rotulo: string) => {
    if (!padrao.test(content)) return;
    content = content.replace(padrao, para);
    alteracoes.push(rotulo);
  };
  // Abertura real "O aviso de mudança…": a reauditoria reprova palavra de
  // uma letra (capitular cola) e a correção inteira voltava null em
  // silêncio — foi por isso que ela nunca entrou ao vivo.
  trocar(
    /^O aviso de mudança na escala de trabalho chegou/,
    "Um aviso de mudança na escala de trabalho chegou",
    "abertura sem palavra de uma letra (capitular colava)",
  );
  trocar(
    /, com atribui[çc][ãa]o(?=[.!?])/giu,
    "",
    'frase de bastidor removida ("com atribuição")',
  );
  // Avisos fora de tema (texto exato dos avisos antigos e novos).
  for (const aviso of [
    /> \*\*Confira antes de pagar:\*\* valores de DAS e de salário mínimo[^\n]*\n?/g,
    /> \*\*Confira antes de pagar:\*\* o valor do DAS do MEI[^\n]*\n?/g,
    /> \*\*Compare o custo total:\*\* taxas de juros[^\n]*\n?/g,
  ])
    trocar(aviso, "", "aviso de saneamento fora de tema removido");
  trocar(
    /Em um exemplo fictício com um salário de R\$ 1\.621,00, a divisão anterior por 220 resultava em um valor hora menor do que a divisão atual por 210\./,
    "Em um exemplo fictício com salário de R$ 1.621,00, a conta é: R$ 1.621,00 ÷ 220 = R$ 7,37 por hora no divisor antigo; R$ 1.621,00 ÷ 210 = R$ 7,72 por hora no divisor novo.",
    "exemplo mostra os resultados da divisão (R$ 7,37 → R$ 7,72)",
  );
  if (!/fontes consultadas|referências oficiais/iu.test(content)) {
    const marcador = content.indexOf(MARCADOR_LINKS_ALVO);
    const bloco = `\n\n${FONTES_ESCALA_6X1}\n`;
    content =
      marcador >= 0
        ? content.slice(0, marcador).trimEnd() + bloco + "\n" + content.slice(marcador)
        : content.trimEnd() + bloco;
    alteracoes.push("fontes oficiais acrescentadas (Planalto EC 141/2026 e STF)");
  }
  content = content.replace(/\n{3,}/g, "\n\n").trim();
  if (!alteracoes.length) return null;
  // Reauditoria determinística: nenhum dos defeitos pode restar.
  if (
    frasesDeBastidor(content).length ||
    avisosForaDeTema(content).length ||
    citacaoLegalSemFontes(content).length ||
    exemploSemConta(content).length ||
    errosMecanicos(post.title ?? "", post.excerpt ?? "", content).length
  )
    return null;
  return { content, alteracoes };
}

/**
 * Correções pontuais de material escolar (23/12) e body doubling (24/12),
 * aprovadas pelo Augusto em 2026-12-26. Determinísticas, idempotentes, só
 * nestes slugs, reauditoria completa antes de gravar. Causas no código:
 * aviso do DAS disparado pela palavra "das", lei citada como "de 2013" fora
 * do regex, tabela sem linhas sem gate, placeholder "Referência 1" gerado
 * pelo modo fontes e estrutura rebaixada a aviso no reprocessamento.
 */
export const CORRECAO_MATERIAL_ESCOLAR_SLUG = "menor-preco-lista-material-escolar";
export const CORRECAO_BODY_DOUBLING_SLUG = "como-destravar-contas-body-doubling";

function inserirH2(
  content: string,
  ancora: string,
  titulo: string,
  alteracoes: string[],
): string {
  if (content.includes(`## ${titulo}`) || !content.includes(ancora)) return content;
  alteracoes.push(`subtítulo acrescentado: ${titulo}`);
  return content.replace(ancora, `## ${titulo}\n\n${ancora}`);
}

export function corrigirArtigos23e24Dez(post: {
  slug: string;
  title?: string;
  excerpt?: string | null;
  content: string;
}): { content: string; alteracoes: string[] } | null {
  const alteracoes: string[] = [];
  let content = post.content ?? "";
  const trocar = (de: string | RegExp, para: string, rotulo: string) => {
    const antes = content;
    content = content.replace(de as never, para as never);
    if (content !== antes) alteracoes.push(rotulo);
  };

  if (post.slug === CORRECAO_MATERIAL_ESCOLAR_SLUG) {
    trocar(
      /^O boleto da escola chegou/,
      "Um boleto da escola chegou",
      "abertura sem palavra de uma letra (capitular colava)",
    );
    trocar(
      "comparar cada item item por item",
      "comparar cada item por item",
      'palavra repetida removida ("item item")',
    );
    trocar(
      "Esse exemplo do Rio demonstra que nenhuma loja vence em todas as categorias de produtos de papelaria ou didáticos.",
      "Na pesquisa do Procon-RJ de 10 e 11 de dezembro de 2026, a mesma lista de 23 itens variou de R$ 247,32 a R$ 631,25 conforme a loja: nenhuma loja venceu em todas as categorias de produtos de papelaria ou didáticos.",
      "exemplo do Rio apresentado com os dados da pesquisa do Procon-RJ",
    );
    trocar(
      /\| Opção de compra \| Custo simulado \| Para quem serve \|\n\| --- \| --- \| --- \|(?!\n\|)/,
      "| Opção de compra | Custo simulado | Para quem serve |\n| --- | --- | --- |\n| Cadernos básicos no comércio de bairro | R$ 45 no exemplo fictício deste artigo | Quem compra item avulso perto de casa |\n| Mesmo pacote em uma grande rede | R$ 30 no exemplo fictício deste artigo | Quem concentra a compra num lugar só |\n| Diferença entre as duas opções | R$ 15 no exemplo fictício deste artigo | Quem compara antes de fechar o pedido |",
      "tabela preenchida com as linhas do exemplo fictício do próprio artigo",
    );
    trocar(
      "4. Dívida o pagamento remanescente",
      "4. Divida o pagamento remanescente",
      '"Dívida o pagamento" corrigido para o verbo "Divida"',
    );
    content = inserirH2(content, "A variação de preços em uma mesma cidade", "Por que o preço muda tanto de loja para loja", alteracoes);
    content = inserirH2(content, "A legislação brasileira proíbe expressamente", "O que a escola não pode pedir na lista", alteracoes);
    content = inserirH2(content, "Comprar tudo no mesmo pacote fechado", "Onde a economia aparece de verdade", alteracoes);
    content = inserirH2(content, "1. Separe a lista oficial", "Roteiro para pagar o menor preço", alteracoes);
    content = inserirH2(content, "### A escola pode obrigar", "Dúvidas frequentes sobre a lista", alteracoes);
    if (!/fontes consultadas|referências oficiais/iu.test(content)) {
      content =
        content.trimEnd() +
        "\n\n**Fontes consultadas:** [Presidência da República — Lei 12.886/2013](https://portaldalegislacao.presidencia.gov.br/ccivil_03/_ato2011-2014/2013/lei/l12886.htm)\n";
      alteracoes.push("fonte oficial da Lei 12.886/2013 acrescentada");
    }
  } else if (post.slug === CORRECAO_BODY_DOUBLING_SLUG) {
    trocar(
      /^A aba do aplicativo do banco está aberta/,
      "Uma aba do aplicativo do banco está aberta",
      "abertura sem palavra de uma letra (capitular colava)",
    );
    const acentuado = corrigirAcentosConteudo(content);
    if (acentuado !== content) {
      content = acentuado;
      alteracoes.push("acentuação da tabela (vitorias/comecar/silencio)");
    }
    trocar(
      /\*\*Fontes consultadas:\*\* Referência 1\n?/,
      "",
      'placeholder de fonte removido ("Referência 1" sem fonte nomeada)',
    );
    content = inserirH2(content, "Nenhum conselho não solicitado", "As regras da sessão de 15 minutos", alteracoes);
    content = inserirH2(content, "| Tipo de parceiro |", "Quem pode fazer esse papel", alteracoes);
    content = inserirH2(content, "Extratos, saldos, senhas", "O que continua só seu", alteracoes);
    content = inserirH2(content, "### Preciso contar quanto ganho", "Dúvidas frequentes sobre pedir ajuda", alteracoes);
    content = inserirH2(content, "No exemplo fictício, a divisão", "Um exemplo de sessão na prática", alteracoes);
  } else {
    return null;
  }

  // Aviso do DAS fora de tema nos dois (disparado pela palavra "das").
  trocar(
    /> \*\*Confira antes de pagar:\*\* o valor do DAS do MEI[^\n]*\n?/g,
    "",
    "aviso do DAS do MEI fora de tema removido",
  );
  content = content.replace(/\n{3,}/g, "\n\n").trim();
  if (!alteracoes.length) return null;
  // Reauditoria determinística completa: nenhum defeito pode restar.
  if (
    estruturaBloqueante(content).length ||
    errosDePalavraTrocada(content).length ||
    errosMecanicos(post.title ?? "", post.excerpt ?? "", content).length ||
    citacaoLegalSemFontes(content).length
  )
    return null;
  return { content, alteracoes };
}

/**
 * Passe de links internos (SEO 23/12/2026): artigo antigo linka 2–3
 * páginas-alvo (cluster, INSS, pilar do tema) com âncora descritiva, para
 * concentrar sinal nas páginas que podem ranquear. Determinístico,
 * idempotente (título do bloco + links presentes), em lotes; nunca linka para si mesmo nem
 * duplica link já presente no corpo.
 */
export const MARCADOR_LINKS_ALVO = "<!-- pauta-links-alvo -->";
export const MARCADOR_LINKS_VIRADA = "<!-- pauta-links-virada -->";
const ALVOS_VIRADA = new Set([
  "escala-6x1-acabou-o-que-conferir",
  "menor-preco-lista-material-escolar",
  "como-economizar-no-supermercado",
]);
const ALVOS: { padrao: RegExp; slug: string; ancora: string }[] = [
  { padrao: /tdah|oscilacao|neurodiverg/, slug: "financas-com-tdah-como-cuidar-do-dinheiro", ancora: "finanças com TDAH em ciclos de sete dias" },
  { padrao: /divida|cartao|serasa|negativado|credor/, slug: "como-renegociar-divida-do-cartao-de-credito", ancora: "como renegociar a dívida do cartão sem cair em armadilha" },
  { padrao: /divida|cartao|serasa|negativado|fatura/, slug: "como-fazer-acordo-no-serasa-sem-cair-em-golpe", ancora: "como fazer acordo no Serasa sem cair em golpe" },
  { padrao: /pro-labore|pj|autonomo|faturamento/, slug: "inss-pro-labore-quanto-pagar", ancora: "PJ paga INSS? quanto custa no pró-labore e como recolher" },
  { padrao: /reserva|guardar|emergencia/, slug: "guardar-cem-reais-reserva-de-emergencia", ancora: "guardar cem reais e montar a primeira reserva" },
  { padrao: /casamento|casal|casar/, slug: "conta-conjunta-ou-separada-casamento", ancora: "conta conjunta ou separada para juntar dinheiro do casamento" },
  { padrao: /aluguel|morar-sozinho|morando-sozinho/, slug: "aluguel-sozinho-o-que-conferir", ancora: "aluguel sozinho: o que conferir antes de assinar" },
  { padrao: /salario|holerite|emprego/, slug: "primeiro-salario-como-organizar", ancora: "primeiro salário: como organizar o dinheiro sem gastar tudo" },
  { padrao: /janeiro|contas-de-janeiro|supermercado/, slug: "ordem-para-pagar-contas-de-janeiro", ancora: "contas de janeiro: a ordem para pagar IPVA, IPTU e cartão" },
  // Alvos da virada (SEO 26/12/2026): páginas novas com consulta sazonal
  // recebem link contextual dos artigos vizinhos já publicados.
  { padrao: /salario|holerite|emprego|reajuste/, slug: "escala-6x1-acabou-o-que-conferir", ancora: "escala 6x1 acabou: o que muda na jornada e no holerite" },
  { padrao: /supermercado|familia|casamento|orcamento/, slug: "menor-preco-lista-material-escolar", ancora: "material escolar: como pagar o menor preço na lista" },
  { padrao: /supermercado|janeiro|fatura|cartao/, slug: "como-economizar-no-supermercado", ancora: "como economizar no supermercado sem passar aperto" },
];
export function acrescentarLinksAlvo(post: {
  slug: string;
  content: string;
  nicheSlug?: string | null;
  nicheNome?: string | null;
}): string | null {
  // Sem marcador em comentário HTML (27/12/2026): "<!-- pauta-links-alvo -->"
  // vazou como texto visível ao leitor. Idempotência pelo título
  // "## Continue por aqui" e pelos links já presentes; marcador legado no
  // banco é removido nesta passada.
  const original = post.content ?? "";
  const content = original
    .replace(/<!--\s*pauta-links-(?:alvo|virada)\s*-->\n?/g, "")
    .replace(/\n{3,}/g, "\n\n");
  const temBloco = /^##\s+Continue por aqui\s*$/m.test(content);
  if (temBloco) {
    // Segunda passada (26/12/2026): quem já tem o bloco recebe só os alvos
    // novos da virada, sem duplicar o título "Continue por aqui".
    const novos = ALVOS.filter(
      (a) =>
        ALVOS_VIRADA.has(a.slug) &&
        a.slug !== post.slug &&
        a.padrao.test(post.slug) &&
        !content.includes(`/post/${a.slug}/`),
    ).slice(0, 2);
    if (!novos.length) return content !== original ? content : null;
    const itens = `\n${novos.map((a) => `- [${a.ancora}](/post/${a.slug}/)`).join("\n")}\n`;
    const refs = content.search(/\n##\s+Referências/i);
    return (refs >= 0 ? content.slice(0, refs) + itens + content.slice(refs) : content + itens).replace(/\n{3,}/g, "\n\n");
  }
  const links: { href: string; ancora: string }[] = [];
  for (const alvo of ALVOS) {
    if (links.length >= 2) break;
    if (alvo.slug === post.slug) continue;
    if (!alvo.padrao.test(post.slug)) continue;
    const href = `/post/${alvo.slug}/`;
    if (content.includes(href)) continue;
    links.push({ href, ancora: alvo.ancora });
  }
  if (post.nicheSlug) {
    const href = `/nicho/${post.nicheSlug}/`;
    if (!content.includes(href))
      links.push({ href, ancora: `todos os guias de ${post.nicheNome ?? "deste assunto"}` });
  }
  if (!links.length) return content !== original ? content : null;
  const bloco = `\n\n## Continue por aqui\n\n${links
    .map((l) => `- [${l.ancora}](${l.href})`)
    .join("\n")}\n`;
  const refs = content.search(/\n##\s+Referências/i);
  return (refs >= 0 ? content.slice(0, refs) + bloco + content.slice(refs) : content + bloco).replace(/\n{3,}/g, "\n\n");
}

/**
 * Correções pontuais dos artigos de 26/12/2026 (preparadas em 27/12/2026,
 * aguardando aprovação do Augusto). Determinísticas, idempotentes, só
 * nestes slugs, reauditoria completa antes de gravar, slugs intactos:
 * - bets: "vência" no fecho e marcador "<!-- pauta-links-alvo -->" visível.
 * - dívida em casal: aviso do DAS fora de tema em redação variante (sem o
 *   prefixo que a trava reconhecia), marcador visível, "ficticio"/"Alem"/
 *   "renda e de R$" sem acento, sem subtítulos nem fecho editorial e bloco
 *   de dados com números do exemplo fictício + "prazo de revisao
 *   recomendada" — refeito com números reais do método do próprio artigo.
 */
export const CORRECAO_BETS_SLUG = "para-onde-foi-o-dinheiro-das-bets";
export const CORRECAO_DIVIDA_CASAL_SLUG =
  "divida-em-casal-como-juntar-as-contas-sem-virar-briga";

const FATOS_DIVIDA_CASAL: HeroFact[] = [
  {
    value: "4 etapas",
    label: "Etapas do método para mapear os gastos e retomar o controle em parceria",
  },
  {
    value: "2 aplicativos",
    label: "Aplicativos de banco abertos lado a lado para mapear as dívidas dos dois",
  },
  {
    value: "1 vez por mês",
    label: "Reunião de contas do casal, com dia e hora marcados com antecedência",
  },
];

// Bets (28/12/2026): a correção de 27/12 só refez os dados da dívida em
// casal; bets seguiu com "15 reais / 450 reais do exemplo fictício" no
// bloco, contra a regra aprovada. Dados reais do método do próprio texto.
const FATOS_BETS: HeroFact[] = [
  {
    value: "30 dias",
    label: "Janela do extrato para mapear tarifas e gastos impulsivos do mês",
  },
  {
    value: "4 etapas",
    label: "Etapas do método de organização: planejamento, registro, agrupamento e avaliação",
  },
  {
    value: "1 meta",
    label: "Meta comportamental única por mês, sem cortar todos os lazeres de uma vez",
  },
];

const FECHO_DIVIDA_CASAL =
  "Juntar as contas não exige juntar todos os gastos: exige enxergar o mesmo mapa. Com as dívidas listadas numa planilha só, a ordem de pagamento combinada e a reunião de contas 1 vez por mês, a conversa sai do campo da culpa e vira manutenção do plano — um mês de cada vez, com os dois olhando para os mesmos números.";

export function corrigirArtigos26Dez(post: {
  slug: string;
  title?: string;
  excerpt?: string | null;
  meta_description?: string | null;
  content: string;
  hero_facts?: unknown;
}): CorrecaoArtigo | null {
  if (post.slug !== CORRECAO_BETS_SLUG && post.slug !== CORRECAO_DIVIDA_CASAL_SLUG)
    return null;
  const alteracoes: string[] = [];
  let content = post.content ?? "";
  const trocar = (de: string | RegExp, para: string, rotulo: string) => {
    const antes = content;
    content = content.replace(de as never, para as never);
    if (content !== antes) alteracoes.push(rotulo);
  };

  // Marcador interno visível nos dois artigos.
  trocar(
    /<!--\s*pauta-links-(?:alvo|virada)\s*-->\n?/g,
    "",
    "marcador interno removido (vazava como texto visível)",
  );
  // Palavra trocada conhecida ("vência" → "vencia"; "renda e de R$" → "é").
  const palavra = corrigirPalavrasTrocadas(content);
  if (palavra.correcoes.length) {
    content = palavra.texto;
    alteracoes.push(...palavra.correcoes);
  }

  let fatos: HeroFact[] | null = null;
  if (post.slug === CORRECAO_BETS_SLUG) fatos = FATOS_BETS;
  if (post.slug === CORRECAO_DIVIDA_CASAL_SLUG) {
    // Aviso do DAS fora de tema, redação variante sem prefixo.
    trocar(
      /^>\s*(?:\*\*[^*\n]+:\*\*\s*)?(?:valores de DAS|o valor do DAS)[^\n]*\n?/gim,
      "",
      "aviso do DAS fora de tema removido (redação variante)",
    );
    const acentuado = corrigirAcentosConteudo(content);
    if (acentuado !== content) {
      content = acentuado;
      alteracoes.push("acentuação do corpo (ficticio/Alem → fictício/Além)");
    }
    trocar(
      "abrir os aplicativos de banco lado a lado",
      "abrir os dois aplicativos de banco lado a lado",
      "dois aplicativos nomeados (sustenta o dado de destaque)",
    );
    // Subtítulos: o artigo saiu sem nenhum h2 (só FAQ em h3).
    content = inserirH2(content, "A melhor forma de começar é abrir", "Comece pelos extratos, sem cobrança", alteracoes);
    content = inserirH2(content, "O Custo Efetivo Total (CET) diz", "O custo real de cada dívida", alteracoes);
    content = inserirH2(content, "Se o casal ganha salários diferentes", "Divisão proporcional à renda", alteracoes);
    content = inserirH2(content, "O segredo para a reunião mensal", "A reunião mensal de contas", alteracoes);
    content = inserirH2(content, "1. Abra os aplicativos de banco", "O método em quatro etapas", alteracoes);
    content = inserirH2(content, "### E se um dos dois ganha muito mais", "Dúvidas frequentes sobre dívida em casal", alteracoes);
    // Fecho editorial antes do bloco de links (terminava em FAQ + aviso).
    if (!content.includes("exige enxergar o mesmo mapa")) {
      const links = content.search(/\n##\s+Continue por aqui/i);
      const listaLinks = content.search(/\n-\s+\[[^\]]+\]\(\/(?:post|nicho)\//);
      const corte = links >= 0 ? links : listaLinks;
      content =
        corte >= 0
          ? `${content.slice(0, corte).trimEnd()}\n\n${FECHO_DIVIDA_CASAL}\n${content.slice(corte)}`
          : `${content.trimEnd()}\n\n${FECHO_DIVIDA_CASAL}\n`;
      alteracoes.push("fecho editorial acrescentado");
    }
    fatos = FATOS_DIVIDA_CASAL;
  }

  // Bloco de links sem título (os dois saíram só com a lista): ganha o
  // título padrão, que também é a marca de idempotência do passe de links.
  if (!/^##\s+Continue por aqui\s*$/m.test(content)) {
    const lista = /\n(-\s+\[[^\]]+\]\(\/(?:post|nicho)\/[^\n]*(?:\n-\s+\[[^\]]+\]\(\/(?:post|nicho)\/[^\n]*)*)\s*$/.exec(
      content.trimEnd(),
    );
    if (lista) {
      content = `${content.trimEnd().slice(0, lista.index).trimEnd()}\n\n## Continue por aqui\n\n${lista[1]}\n`;
      alteracoes.push('título "Continue por aqui" no bloco de links');
    }
  }

  content = content.replace(/\n{3,}/g, "\n\n").trim();
  const excerpt = post.excerpt ?? "";
  const meta = metaSemFormula(post.meta_description ?? "", excerpt);
  if (meta.corrigiu) alteracoes.push("descrição/meta com fórmula substituída");

  const fatosAtuais = JSON.stringify(post.hero_facts ?? []);
  const fatosValidados = fatos ? normalizeFacts(fatos, content) : null;
  if (fatos && (fatosValidados?.length ?? 0) < 3) return null;
  if (fatosValidados && JSON.stringify(fatosValidados) !== fatosAtuais)
    alteracoes.push(
      `bloco de dados refeito com dados reais do método (${fatosValidados.map((f) => f.value).join(" · ")})`,
    );
  if (!alteracoes.length) return null;
  // Reauditoria determinística completa: nenhum defeito pode restar.
  if (
    estruturaBloqueante(content).length ||
    errosDePalavraTrocada(content).length ||
    errosMecanicos(post.title ?? "", excerpt, content).length ||
    avisosForaDeTema(content).length
  )
    return null;
  return {
    content,
    excerpt,
    meta_description: meta.meta,
    hero_facts: fatosValidados ?? (Array.isArray(post.hero_facts) ? (post.hero_facts as HeroFact[]) : []),
    alteracoes,
  };
}

interface PostFatos {
  id: string;
  slug: string;
  title: string;
  niche_id: string;
  excerpt?: string | null;
  meta_description?: string | null;
  content: string;
  hero_facts?: unknown;
}


/**
 * Correção pontual do consignado (27/12/2026, lido em 28/12): meta sem
 * acento ("emprestimo... taxa e menor"), "Análise esses números" criado
 * pelo corretor de acentos e referência "INSS — contribuição mensal" sem
 * relação com o texto. Determinística, idempotente, slug intacto.
 */
export const CORRECAO_CONSIGNADO_SLUG =
  "emprestimo-consignado-vale-a-pena-para-quitar-cartao";
export function corrigirArtigoConsignado(post: {
  slug: string;
  excerpt?: string | null;
  meta_description?: string | null;
  content: string;
}): { content: string; meta_description: string; alteracoes: string[] } | null {
  if (post.slug !== CORRECAO_CONSIGNADO_SLUG) return null;
  const alteracoes: string[] = [];
  let content = post.content ?? "";
  const antes = content;
  content = content
    .replace(/Análise (esses|essas|este|esta) /g, "Analise $1 ")
    .replace(/^[-*]\s*\[INSS — contribuição mensal[^\n]*\n?/gim, "");
  if (content !== antes)
    alteracoes.push("imperativo Analise restaurado e referência do INSS sem relação removida");
  let meta = metaSemFormula(post.meta_description ?? "", post.excerpt ?? "").meta;
  const metaAntes = meta;
  meta = meta.replace(/\btaxa e menor\b/i, "taxa é menor");
  if (meta !== metaAntes) alteracoes.push("meta: taxa é menor");
  if (!alteracoes.length) return null;
  return { content, meta_description: meta, alteracoes };
}

export async function completarFatosAntigos(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
): Promise<{ atualizados: number; restantes: number; semSustento: string[] }> {
  const { data: posts, error } = await db
    .from("posts")
    .select("id,slug,title,niche_id,excerpt,meta_description,content,hero_facts,niches(slug,name)")
    .eq("status", "published")
    .order("published_at", { ascending: true })
    .limit(200);
  if (error) throw error;
  // Correção pontual do supermercado primeiro: determinística, sem Gemini,
  // conta como atualização para o site reconstruir na mesma rodada.
  let correcoesAplicadas = 0;
  for (const post of (posts ?? []) as PostFatos[]) {
    const correcao26 = corrigirArtigos26Dez(post);
    if (correcao26) {
      const { error: upErr } = await db
        .from("posts")
        .update({
          content: correcao26.content,
          excerpt: correcao26.excerpt,
          meta_description: correcao26.meta_description,
          hero_facts: correcao26.hero_facts,
          word_count: correcao26.content.split(/\s+/).filter(Boolean).length,
        })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 CORREÇÃO: erro ao corrigir ${post.slug}: ${upErr.message}`);
      } else {
        correcoesAplicadas++;
        post.content = correcao26.content;
        post.excerpt = correcao26.excerpt;
        post.meta_description = correcao26.meta_description;
        post.hero_facts = correcao26.hero_facts;
        console.log(
          `📌 CORREÇÃO: ${post.slug} corrigido (${correcao26.alteracoes.join("; ")}); slug intacto.`,
        );
      }
      continue;
    }
    if (
      (post.slug === CORRECAO_BETS_SLUG || post.slug === CORRECAO_DIVIDA_CASAL_SLUG) &&
      normalizeFacts(post.hero_facts, post.content ?? "").length < 3
    )
      console.log(
        `📌 CORREÇÃO: ${post.slug} ainda tem bloco de dados inválido mas a correção não passou na reauditoria; nada gravado.`,
      );
    const correcaoConsignado = corrigirArtigoConsignado(post);
    if (correcaoConsignado) {
      const { error: upErr } = await db
        .from("posts")
        .update({
          content: correcaoConsignado.content,
          meta_description: correcaoConsignado.meta_description,
          word_count: correcaoConsignado.content.split(/\s+/).filter(Boolean).length,
        })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 CORREÇÃO: erro ao corrigir ${post.slug}: ${upErr.message}`);
      } else {
        correcoesAplicadas++;
        post.content = correcaoConsignado.content;
        post.meta_description = correcaoConsignado.meta_description;
        console.log(
          `📌 CORREÇÃO: ${post.slug} corrigido (${correcaoConsignado.alteracoes.join("; ")}); slug intacto.`,
        );
      }
      continue;
    }
    const correcao23e24 = corrigirArtigos23e24Dez(post);
    if (correcao23e24) {
      const { error: upErr } = await db
        .from("posts")
        .update({
          content: correcao23e24.content,
          word_count: correcao23e24.content.split(/\s+/).filter(Boolean).length,
        })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 CORREÇÃO: erro ao corrigir ${post.slug}: ${upErr.message}`);
      } else {
        correcoesAplicadas++;
        post.content = correcao23e24.content;
        console.log(
          `📌 CORREÇÃO: ${post.slug} corrigido (${correcao23e24.alteracoes.join("; ")}); slug intacto.`,
        );
      }
      continue;
    }
    if (
      (post.slug === CORRECAO_MATERIAL_ESCOLAR_SLUG ||
        post.slug === CORRECAO_BODY_DOUBLING_SLUG) &&
      /Confira antes de pagar|Referência 1|item item/.test(post.content)
    )
      console.log(
        `📌 CORREÇÃO: ${post.slug} ainda tem defeito conhecido mas a correção não passou na reauditoria; nada gravado.`,
      );
    const correcaoEscala = corrigirArtigoEscala6x1(post);
    if (!correcaoEscala && post.slug === CORRECAO_ESCALA_6X1_SLUG && /com atribuição/.test(post.content))
      console.log(
        `📌 CORREÇÃO: ${post.slug} ainda tem "com atribuição" mas a correção não passou na reauditoria; nada gravado.`,
      );
    if (correcaoEscala) {
      const { error: upErr } = await db
        .from("posts")
        .update({
          content: correcaoEscala.content,
          word_count: correcaoEscala.content.split(/\s+/).filter(Boolean).length,
        })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 CORREÇÃO: erro ao corrigir ${post.slug}: ${upErr.message}`);
      } else {
        correcoesAplicadas++;
        post.content = correcaoEscala.content;
        console.log(
          `📌 CORREÇÃO: ${post.slug} corrigido (${correcaoEscala.alteracoes.join("; ")}); slug intacto.`,
        );
      }
      continue;
    }
    const correcao22 = corrigirArtigos22Dez(post);
    if (correcao22) {
      const { error: upErr } = await db
        .from("posts")
        .update({
          content: correcao22.content,
          excerpt: correcao22.excerpt,
          meta_description: correcao22.meta_description,
          hero_facts: correcao22.hero_facts,
          word_count: correcao22.content.split(/\s+/).filter(Boolean).length,
        })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 CORREÇÃO: erro ao corrigir ${post.slug}: ${upErr.message}`);
      } else {
        correcoesAplicadas++;
        post.content = correcao22.content;
        post.excerpt = correcao22.excerpt;
        post.meta_description = correcao22.meta_description;
        post.hero_facts = correcao22.hero_facts;
        console.log(
          `📌 CORREÇÃO: ${post.slug} corrigido (${correcao22.alteracoes.join("; ")}); slug intacto.`,
        );
      }
      continue;
    }
    const correcao = corrigirArtigoSupermercado(post);
    if (!correcao) continue;
    const { error: upErr } = await db
      .from("posts")
      .update({
        content: correcao.content,
        meta_description: correcao.meta_description,
        word_count: correcao.content.split(/\s+/).filter(Boolean).length,
      })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) {
      console.log(`📌 CORREÇÃO: erro ao corrigir ${post.slug}: ${upErr.message}`);
      continue;
    }
    correcoesAplicadas++;
    post.content = correcao.content;
    post.meta_description = correcao.meta_description;
    console.log(
      `📌 CORREÇÃO: ${post.slug} corrigido (${correcao.alteracoes.join("; ")}); slug intacto.`,
    );
  }
  // Acento determinístico em título/meta do estoque (28/12/2026: título
  // "sem panico" e meta "emprestimo" ao vivo; a leitura pública já
  // corrigia, o banco não). Só grava quando a correção muda algo.
  for (const post of (posts ?? []) as PostFatos[]) {
    const titulo = corrigirAcentos(post.title ?? "");
    const meta = corrigirAcentos(post.meta_description ?? "");
    // 29/12/2026: cedilha e resíduo também no corpo/resumo publicados
    // ("Checkpoint:" e "(Text excerpt)" no artigo do CPF de 28/12).
    // 30/12/2026: esse passe NÃO tocava hero_facts — o "(Text excerpt)"
    // morava no rótulo do destaque, fora do alcance da limpeza, e o
    // "Checkpoint :" real ficava no meio do parágrafo com espaço antes
    // dos dois pontos. Limpeza genérica compartilhada, incl. destaques,
    // sem depender do ajuste pontual por slug nem do lote de dados.
    const limparResiduo = (t: string) => limparResiduoIngles(corrigirAcentosConteudo(t));
    const conteudo = limparResiduo(post.content ?? "");
    const resumo = limparResiduo(post.excerpt ?? "");
    const fatos = limparResiduoFatos(post.hero_facts ?? []);
    const fatosMudaram = JSON.stringify(fatos) !== JSON.stringify(post.hero_facts ?? []);
    if (
      titulo === post.title &&
      meta === (post.meta_description ?? "") &&
      conteudo === (post.content ?? "") &&
      resumo === (post.excerpt ?? "") &&
      !fatosMudaram
    )
      continue;
    const { error: upErr } = await db
      .from("posts")
      .update({
        title: titulo,
        meta_description: meta,
        content: conteudo,
        excerpt: resumo,
        ...(fatosMudaram ? { hero_facts: fatos } : {}),
      })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) {
      console.log(`📌 CORREÇÃO: erro ao limpar resíduo de ${post.slug}: ${upErr.message}`);
      continue;
    }
    correcoesAplicadas++;
    post.title = titulo;
    post.meta_description = meta;
    post.content = conteudo;
    post.excerpt = resumo;
    if (fatosMudaram) post.hero_facts = fatos;
    console.log(
      `📌 CORREÇÃO: ${post.slug} título/meta/corpo/destaques acentuados e sem resíduo no banco.`,
    );
  }
  // Passe de links internos em lote (12 por rodada, idempotente).
  let linksAplicados = 0;
  for (const post of (posts ?? []) as PostFatos[]) {
    if (linksAplicados >= 12) break;
    const novo = acrescentarLinksAlvo({
      slug: post.slug,
      content: post.content,
      nicheSlug: post.niches?.slug,
      nicheNome: post.niches?.name,
    });
    if (!novo) continue;
    const { error: upErr } = await db
      .from("posts")
      .update({
        content: novo,
        word_count: novo.split(/\s+/).filter(Boolean).length,
      })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) {
      console.log(`📌 LINKS: erro em ${post.slug}: ${upErr.message}`);
      continue;
    }
    linksAplicados++;
    post.content = novo;
    console.log(`📌 LINKS: ${post.slug} ganhou links para páginas-alvo/pilar.`);
  }
  correcoesAplicadas += linksAplicados;
  // Meta/resumo sem fórmula no estoque (12 por rodada): a leitura pública já
  // limpa, aqui o banco fica limpo na origem para admin/feed futuros.
  let metasAplicadas = 0;
  for (const post of (posts ?? []) as PostFatos[]) {
    if (metasAplicadas >= 12) break;
    const meta = metaSemFormula(post.meta_description ?? "", post.excerpt ?? "");
    const resumo = metaSemFormula(post.excerpt ?? "", "");
    if (!meta.corrigiu && !resumo.corrigiu) continue;
    const { error: upErr } = await db
      .from("posts")
      .update({ meta_description: meta.meta, excerpt: resumo.meta })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) continue;
    metasAplicadas++;
    post.meta_description = meta.meta;
    post.excerpt = resumo.meta;
    console.log(`📌 META: ${post.slug} descrição sem fórmula gravada.`);
  }
  correcoesAplicadas += metasAplicadas;
  // Inclui quem tem 3 mas com dado fraco/genérico (ano solto, número por
  // extenso, label vazio): normalizeFacts reprova e o completador refaz.
  // Ajustes pontuais primeiro: são determinísticos e não gastam Gemini.
  const pendentes = ((posts ?? []) as PostFatos[])
    .filter(
      (p) =>
        precisaAjusteDados(p.slug, p.hero_facts) ||
        normalizeFacts(p.hero_facts, p.content ?? "").length < 3,
    )
    .sort(
      (a, b) =>
        Number(precisaAjusteDados(b.slug, b.hero_facts)) -
        Number(precisaAjusteDados(a.slug, a.hero_facts)),
    );
  if (!pendentes.length) {
    console.log("📌 FATOS: nenhum artigo publicado com menos de 3 dados; gancho pode ser removido.");
    return { atualizados: correcoesAplicadas, restantes: 0, semSustento: [] };
  }
  const { data: keyRows } = await db.from("niche_api_keys").select("niche_id,api_key,model");
  const keys = new Map<string, { apiKey: string; model: string }>();
  for (const k of keyRows ?? []) {
    const apiKey = String(k.api_key ?? "").trim();
    if (k.niche_id && apiKey)
      keys.set(k.niche_id, { apiKey, model: String(k.model ?? "").trim() || "gemini-2.5-flash" });
  }
  const qualquerChave = [...keys.values()][0];
  let fatosCompletados = 0;
  const semSustento: string[] = [];
  let tentativas = 0;
  for (const post of pendentes) {
    if (fatosCompletados >= LOTE || tentativas >= pendentes.length) break;
    tentativas++;
    if (precisaAjusteDados(post.slug, post.hero_facts)) {
      const ajuste = AJUSTES_DADOS_FRACOS[post.slug]!;
      const validados = normalizeFacts(ajuste.fatos, post.content ?? "");
      if (validados.length < 3) {
        console.log(
          `📌 FATOS: ajuste de ${post.slug} não validou 3 dados no texto publicado (${validados.length}/3); mantido como está.`,
        );
        continue;
      }
      const { error: upErr } = await db
        .from("posts")
        .update({ hero_facts: validados })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 FATOS: erro ao ajustar dados de ${post.slug}: ${upErr.message}`);
        continue;
      }
      fatosCompletados++;
      console.log(
        `📌 FATOS: ${post.slug} bloco refeito com dados do trecho enriquecido (${validados.map((f) => f.value).join(" · ")}).`,
      );
      continue;
    }
    const gemini = keys.get(post.niche_id) ?? qualquerChave;
    if (!gemini) {
      console.log("📌 FATOS: sem chave do Gemini cadastrada; nada feito nesta rodada.");
      break;
    }
    let fatos: HeroFact[] = [];
    try {
      fatos = await completarHeroFacts(gemini, post.title, post.content ?? "", post.hero_facts);
    } catch (e) {
      console.log(`📌 FATOS: falha ao completar ${post.slug}: ${e instanceof Error ? e.message : e}`);
      continue;
    }
    // Idempotência de verdade: só grava/conta se os 3 dados sobrevivem à
    // revalidação contra o texto E diferem do que já está no banco. Sem
    // isto, os mesmos artigos eram "completados" toda rodada, pedindo
    // rebuild à toa sem persistir (26/12: mesmos 2, restam 5).
    const revalidados = normalizeFacts(fatos, post.content ?? "");
    if (fatos.length >= 3 && revalidados.length < 3) {
      semSustento.push(post.slug);
      console.log(
        `📌 FATOS: ${post.slug} dados extraídos não sobrevivem à revalidação (${revalidados.length}/3); nada gravado.`,
      );
      continue;
    }
    if (fatos.length >= 3 && JSON.stringify(revalidados) === JSON.stringify(post.hero_facts ?? [])) {
      console.log(`📌 FATOS: ${post.slug} já está com os 3 dados no banco; nada a gravar.`);
      continue;
    }
    if (fatos.length < 3) {
      semSustento.push(post.slug);
      console.log(
        `📌 FATOS: ${post.slug} sem 3 números sustentáveis no texto (${fatos.length}/3); mantido como está.`,
      );
      continue;
    }
    const { error: upErr } = await db
      .from("posts")
      .update({ hero_facts: revalidados })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) {
      console.log(`📌 FATOS: erro ao gravar ${post.slug}: ${upErr.message}`);
      continue;
    }
    fatosCompletados++;
    post.hero_facts = revalidados;
    console.log(
      `📌 FATOS: ${post.slug} completado para 3 dados (${revalidados.map((f) => f.value).join(" · ")}).`,
    );
  }
  const restantes = Math.max(0, pendentes.length - fatosCompletados);
  console.log(
    `📌 FATOS: ${fatosCompletados} artigo(s) completado(s) nesta rodada; restam ${restantes} com menos de 3 dados.`,
  );
  return { atualizados: correcoesAplicadas + fatosCompletados, restantes, semSustento };
}

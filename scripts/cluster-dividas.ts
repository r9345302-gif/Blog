/**
 * Gancho temporário do cluster de dívidas (pauta aprovada pelo Augusto em
 * 2026-12-19; arquivo da pauta: workspace/proactivity/cluster-dividas-janeiro-2027.md).
 *
 * Registra UM item por vez na fila real de subtemas do nicho dele, na ordem
 * aprovada (a sequência mistura nichos, então registrar os 8 de uma vez não
 * garantiria a ordem entre nichos). O item da vez entra como subtema `new`
 * mais antigo do nicho e o nicho fica como o mais atrasado; scripts/generate.ts
 * força esse nicho na janela e só avança para o próximo item quando o atual
 * publica. Todo desfecho loga com o prefixo "📌 CLUSTER DÍVIDAS:" — nenhum
 * retorno silencioso.
 *
 * Remoção (quando os 8 publicarem, o log avisa): apagar este arquivo, a
 * chamada em scripts/generate.ts e scripts/tests/cluster-dividas.check.ts.
 */

export interface ClusterItem {
  ordem: number;
  titulo: string;
  nichoSlug: string;
  nichoNome: string;
  angulo: string;
}

const instrucaoTitulo = (titulo: string) =>
  `TÍTULO APROVADO — use exatamente "${titulo}" como título do artigo (campo title do rascunho e dos metadados de SEO), sem reescrever, encurtar nem trocar a pergunta prática.`;

export const CLUSTER_DIVIDAS: ClusterItem[] = [
  {
    ordem: 1,
    titulo: "Como renegociar a dívida do cartão de crédito sem cair em armadilha?",
    nichoSlug: "sair-das-dividas",
    nichoNome: "Sair das dívidas",
    angulo: `${instrucaoTitulo("Como renegociar a dívida do cartão de crédito sem cair em armadilha?")}
Ângulo aprovado: passo a passo do acordo com o banco — levantar o valor real, pedir proposta por escrito, comparar CET (não só a parcela), o que nunca aceitar (pagar entrada para "limpar o nome", acordo só verbal). Cartão é a dívida de 85,7% dos endividados (Peic/CNC, novembro/2026, com atribuição se citar).
Links internos obrigatórios, distribuídos no texto: [levantamento de dívidas](/post/levantamento-de-dividas/), [quando vale a pena trocar dívida cara](/post/quando-vale-a-pena-trocar-divida-cara/), [dívidas caras e baratas: qual credor pagar primeiro](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/).
Risco editorial: taxa do rotativo/parcelado só com fonte oficial do catálogo (BCB SGS 25477/25478); não prometer desconto percentual de acordo.`,
  },
  {
    ordem: 2,
    titulo: "Contas de janeiro: em que ordem pagar IPVA, IPTU, fatura e material escolar?",
    nichoSlug: "primeiros-passos",
    nichoNome: "Primeiros passos",
    angulo: `${instrucaoTitulo("Contas de janeiro: em que ordem pagar IPVA, IPTU, fatura e material escolar?")}
Ângulo aprovado: ordem prática de pagamento quando o dinheiro não cobre tudo — o que gera multa/juro mais rápido, o que dá para parcelar sem custo, quando o desconto à vista do IPVA/IPTU vale a pena, e como não empurrar janeiro para o rotativo.
Links internos obrigatórios, distribuídos no texto: [segunda parcela do 13º](/post/segunda-parcela-13-salario-o-que-fazer/), [primeiro salário: como organizar](/post/primeiro-salario-como-organizar/), [levantamento de dívidas](/post/levantamento-de-dividas/).
Risco editorial: desconto à vista e prazos de IPVA/IPTU variam por estado/município — tratar como "confira no seu estado", sem número nacional inventado.`,
  },
  {
    ordem: 3,
    titulo: "Sobrou dinheiro no fim do mês: pagar dívida ou guardar?",
    nichoSlug: "sair-das-dividas",
    nichoNome: "Sair das dívidas",
    angulo: `${instrucaoTitulo("Sobrou dinheiro no fim do mês: pagar dívida ou guardar?")}
Ângulo aprovado: regra de decisão simples comparando o juro da dívida com o rendimento da reserva; quando uma mini-reserva vem antes de quitar tudo (para não voltar ao cartão no primeiro imprevisto) e quando quitar é óbvio.
Links internos obrigatórios, distribuídos no texto: [guardar R$ 100 por mês: primeira reserva](/post/guardar-cem-reais-reserva-de-emergencia/), [quando vale a pena trocar dívida cara](/post/quando-vale-a-pena-trocar-divida-cara/), [dívidas com renda variável](/post/dividas-com-renda-variavel/).
Risco editorial: rendimento de poupança/CDI só com fonte oficial (BCB) ou como exemplo fictício marcado; nada de taxa prometida.`,
  },
  {
    ordem: 4,
    titulo: "Como fazer acordo no Serasa sem cair em golpe?",
    nichoSlug: "sair-das-dividas",
    nichoNome: "Sair das dívidas",
    angulo: `${instrucaoTitulo("Como fazer acordo no Serasa sem cair em golpe?")}
Ângulo aprovado: caminho oficial do acordo (site/app, boleto no nome certo, conferir CNPJ do recebedor) e os golpes que usam o nome do Serasa/banco — link por WhatsApp, Pix para "taxa de liberação", desconto bom demais. Fecha com o que acontece com o nome depois do acordo pago.
Links internos obrigatórios, distribuídos no texto: [vergonha do nome negativado: plano de ação](/post/vergonha-do-nome-negativado-plano-de-acao/), [levantamento de dívidas](/post/levantamento-de-dividas/).
Risco editorial: prazo de retirada do nome após pagamento só com fonte (Serasa/CDC); não afirmar prazo sem conferir.`,
  },
  {
    ordem: 5,
    titulo: "O dinheiro que ia para bets: para onde ele foi (e como usar o seu)?",
    nichoSlug: "primeiros-passos",
    nichoNome: "Primeiros passos",
    angulo: `${instrucaoTitulo("O dinheiro que ia para bets: para onde ele foi (e como usar o seu)?")}
Ângulo aprovado: com a proibição das bets (MP 1.394/2026, de 25/09/2026), o gasto diário dos apostadores intensos caiu 96,5% no mês seguinte (estudo Klavi/Open Finance) e o varejo mesmo assim caiu 2,9% em novembro/2026 (Índice do Varejo Stone) — o dinheiro foi para dívida e essenciais. Artigo prático: redirecionar esse valor fixo para a dívida mais cara ou para a reserva, com conta de exemplo marcada como fictícia.
Links internos obrigatórios, distribuídos no texto: [levantamento de dívidas](/post/levantamento-de-dividas/), [guardar R$ 100 por mês](/post/guardar-cem-reais-reserva-de-emergencia/), [como organizar as contas com oscilação de energia e foco](/post/como-organizar-as-contas-com-oscilacao-de-energia/).
Risco editorial: citar MP e estudo com atribuição; não tratar a proibição como definitiva (depende do Congresso) nem prometer "recuperação" de quem apostava.`,
  },
  {
    ordem: 6,
    titulo: "Fatura do cartão estourou em janeiro: o que fazer nos primeiros 7 dias?",
    nichoSlug: "sair-das-dividas",
    nichoNome: "Sair das dívidas",
    angulo: `${instrucaoTitulo("Fatura do cartão estourou em janeiro: o que fazer nos primeiros 7 dias?")}
Ângulo aprovado: roteiro de emergência da fatura das festas — não pagar o mínimo sem plano, parcelar a fatura vs. empréstimo pessoal (comparar CET), cortar o cartão do app enquanto paga, e a data de fechamento a favor do orçamento.
Links internos obrigatórios, distribuídos no texto: [cartão de crédito no primeiro emprego](/post/cartao-de-credito-primeiro-emprego/), [quando vale a pena trocar dívida cara](/post/quando-vale-a-pena-trocar-divida-cara/), [dívidas caras e baratas](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/).
Risco editorial: juros de parcelamento da fatura variam por banco — comparar estrutura, sem taxa específica inventada; rotativo só com fonte oficial do catálogo (BCB SGS 25477/25478).`,
  },
  {
    ordem: 7,
    titulo: "Como economizar no supermercado sem passar aperto em casa?",
    nichoSlug: "financas-para-familias",
    nichoNome: "Finanças para famílias",
    angulo: `${instrucaoTitulo("Como economizar no supermercado sem passar aperto em casa?")}
Ângulo aprovado: supermercados caíram 6,2% em novembro/2026 (Índice do Varejo Stone, com atribuição se citar) — troca de marca, lista por refeição, atacarejo uma vez no mês, o que não cortar (proteína e item de saúde). Tom de casa real, sem culpa.
Links internos obrigatórios, distribuídos no texto: [como separar orçamento da casa e saúde dos pais](/post/como-separar-orcamento-casa-e-saude-dos-pais/), [como organizar finanças sem planilhas](/post/como-organizar-financas-sem-planilhas/), [orçamento mínimo morando sozinho](/post/orcamento-minimo-morar-sozinho-salario/).
Risco editorial: nenhum número de economia percentual prometido; exemplos de preço só como fictícios marcados.`,
  },
  {
    ordem: 8,
    titulo: "Dívida em casal: como juntar as contas sem virar briga?",
    nichoSlug: "financas-para-casais",
    nichoNome: "Finanças para casais",
    angulo: `${instrucaoTitulo("Dívida em casal: como juntar as contas sem virar briga?")}
Ângulo aprovado: conversa de janeiro a dois — levantar as dívidas dos dois sem julgamento, ordem única de pagamento, conta conjunta ou separada para o plano, e o combinado mensal de revisão.
Links internos obrigatórios, distribuídos no texto: [conta conjunta ou separada no casamento](/post/conta-conjunta-ou-separada-casamento/), [conversas difíceis sobre dinheiro e saúde no casal](/post/conversas-dificeis-dinheiro-saude-casal/), [como dividir despesas do casamento com salários diferentes](/post/como-dividir-despesas-casamento-salarios/).
Risco editorial: nada de estatística de saúde/relacionamento sem fonte; manter no prático.`,
  },
];

const normalizar = (s: string) =>
  (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

interface NicheRow {
  id: string;
  name: string;
  slug: string;
  active?: boolean;
  paused_reason?: string | null;
  next_run_at?: string | null;
  source_mode?: boolean;
}

/**
 * Tentativas de reprocessamento automático antes de a sequência seguir sem
 * o item. Era 6 até 2026-12-21: o item 5 (bets) caiu em revisão e queimou
 * a janela das 9h em reprocessamentos até ~9h58, quando o item 6 saiu.
 * Com 3, o pendente do cluster chega à tentativa de REESCRITA (a saída
 * real do reprocessamento) antes de a sequência seguir sem ele — com 2,
 * ele era pulado antes de reescrever e nunca avançava (27/12/2026).
 * o pendente continua sendo reprocessado fora da sequência (teto diário
 * próprio), sem publicar incompleto.
 */
export const CLUSTER_MAX_TENTATIVAS_PENDENTE = 3;
/** Idade máxima esperando revisão antes de a sequência seguir sem o item. */
export const CLUSTER_MAX_ESPERA_HORAS = 48;

export interface ClusterEstado {
  ativo: boolean;
  concluido?: boolean;
  item?: ClusterItem;
  nicheId?: string;
  subtopicId?: string;
  /** Post do item da vez já gerado e em reparo automático/reprocessamento. */
  pendentePostId?: string;
  pendenteSlug?: string;
}

type Db = {
  from: (table: string) => any;
};

/**
 * Garante o próximo item do cluster registrado como subtema `new` mais antigo
 * do nicho dele, com o nicho como o mais atrasado da fila. Roda também fora
 * da janela (só registro/manutenção, sem gerar nem publicar nada).
 */
export interface ClusterConfig {
  /** Prefixo de log, ex.: "📌 CLUSTER DÍVIDAS". */
  rotulo: string;
  itens: ClusterItem[];
  /** Título da ideia registrada, por item. */
  ideiaTitulo: (item: ClusterItem) => string;
  ideiaResumo: (item: ClusterItem) => string;
  /** Dia base do created_at artificial (ordem na fila); clusters diferentes, dias diferentes. */
  diaBase: number;
  arquivoGancho: string;
  arquivoTeste: string;
}

export const CLUSTER_DIVIDAS_CONFIG: ClusterConfig = {
  rotulo: "📌 CLUSTER DÍVIDAS",
  itens: CLUSTER_DIVIDAS,
  ideiaTitulo: (item) => `Cluster de dívidas (aprovado pelo Augusto): ${item.titulo}`,
  ideiaResumo: (item) =>
    `Item ${item.ordem}/8 do cluster de dívidas aprovado; título e ângulo definidos na pauta.`,
  diaBase: 1,
  arquivoGancho: "scripts/cluster-dividas.ts",
  arquivoTeste: "scripts/tests/cluster-dividas.check.ts",
};

export async function prepararClusterDividas(
  db: Db,
  log: (msg: string) => void = console.log,
  excluirOrdens: ReadonlySet<number> = new Set(),
): Promise<ClusterEstado> {
  return prepararCluster(db, CLUSTER_DIVIDAS_CONFIG, log, excluirOrdens);
}

/**
 * Motor genérico de cluster aprovado (dívidas 2026-12-19, virada
 * 2026-12-23): um item por vez, na ordem, destrava em 2 tentativas sem
 * publicar incompleto, todo desfecho logado com o rótulo do cluster.
 */
export async function prepararCluster(
  db: Db,
  config: ClusterConfig,
  log: (msg: string) => void = console.log,
  excluirOrdens: ReadonlySet<number> = new Set(),
): Promise<ClusterEstado> {
  const itens = config.itens;
  const rotulo = config.rotulo;
  const { data: niches, error: nichesError } = await db
    .from("niches")
    .select("id,name,slug,active,paused_reason,next_run_at,source_mode");
  if (nichesError) throw new Error(`${rotulo}: ${nichesError.message}`);
  const todos = (niches ?? []) as NicheRow[];
  const acharNicho = (item: ClusterItem) =>
    todos.find((n) => n.slug === item.nichoSlug) ??
    todos.find((n) => normalizar(n.name).includes(normalizar(item.nichoNome))) ??
    todos.find((n) => normalizar(n.slug ?? "").includes(normalizar(item.nichoSlug)));
  const faltando = [...new Set(itens.map((i) => i.nichoSlug))].filter(
    (slug) => !acharNicho(itens.find((i) => i.nichoSlug === slug)!),
  );
  if (faltando.length) {
    log(
      `${rotulo}: nicho(s) não encontrado(s): ${faltando.join(", ")}; nichos ativos: ${todos
        .filter((n) => n.active !== false)
        .map((n) => `${n.name} (${n.slug})`)
        .join(", ") || "nenhum"}. Cluster inativo nesta rodada.`,
    );
    return { ativo: false };
  }

  const titulos = itens.map((i) => i.titulo);
  const { data: subs, error: subsError } = await db
    .from("subtopics")
    .select("id,niche_id,title,status,created_at")
    .in("title", titulos);
  if (subsError) throw new Error(`${rotulo}: ${subsError.message}`);
  const subPorTitulo = new Map<string, any>((subs ?? []).map((s: any) => [s.title, s]));

  const subIds = (subs ?? []).map((s: any) => s.id);
  const { data: posts, error: postsError } = await db
    .from("posts")
    .select("id,title,slug,status,subtopic_id,niche_id,created_at")
    .in("title", titulos);
  if (postsError) throw new Error(`${rotulo}: ${postsError.message}`);
  let postsDoCluster = (posts ?? []) as any[];
  if (subIds.length) {
    const { data: porSub, error: porSubError } = await db
      .from("posts")
      .select("id,title,slug,status,subtopic_id,niche_id,created_at")
      .in("subtopic_id", subIds);
    if (porSubError) throw new Error(`${rotulo}: ${porSubError.message}`);
    const vistos = new Set(postsDoCluster.map((p) => p.id));
    postsDoCluster = [...postsDoCluster, ...(porSub ?? []).filter((p: any) => !vistos.has(p.id))];
  }

  // Tentativas automáticas já feitas nos pendentes do cluster: item que não
  // destrava sozinho não pode pausar a sequência para sempre.
  const tentativasPorPost = new Map<string, number>();
  const pendentesIds = postsDoCluster.filter((p) => p.status !== "published").map((p) => p.id);
  // Contagem exata por post: varrer só os últimos 500 logs de reprocesso
  // subcontava quando o heartbeat gerava muitos registros e a sequência
  // podia pausar sem destravar (item preso sem motivo visível).
  for (const id of pendentesIds) {
    const { count } = await db
      .from("pipeline_runs")
      .select("id", { count: "exact", head: true })
      .eq("step", "reprocess")
      .like("message", `post ${id}:%`);
    tentativasPorPost.set(id, count ?? 0);
  }
  const pulados: string[] = [];

  for (const item of itens) {
    if (excluirOrdens.has(item.ordem)) {
      // Item já tentado NESTA rodada e não publicou (cota/erro/revisão):
      // a janela não fica vazia esperando ele — o próximo item tenta na
      // mesma rodada e o excluído volta a ser prioridade na próxima.
      log(
        `${rotulo}: item ${item.ordem}/8 já tentado nesta rodada sem publicar; tentando o próximo item na mesma janela (ele volta na próxima rodada).`,
      );
      continue;
    }
    const niche = acharNicho(item)!;
    const sub = subPorTitulo.get(item.titulo);
    const post =
      postsDoCluster.find((p) => sub && p.subtopic_id === sub.id) ??
      postsDoCluster.find((p) => normalizar(p.title) === normalizar(item.titulo));

    if (post?.status === "published") continue; // item feito; próximo da ordem
    if (!post) {
      // 100% automático: geração descartada após reparos não grava post.
      // Sem destrave por tentativas registradas, o mesmo item voltaria
      // toda janela e a sequência nunca avançaria.
      const { count: descartes } = await db
        .from("pipeline_runs")
        .select("id", { count: "exact", head: true })
        .eq("step", "cluster")
        .like("message", `${rotulo} item ${item.ordem}/8: não publicou%descartado%`);
      if ((descartes ?? 0) >= CLUSTER_MAX_TENTATIVAS_PENDENTE) {
        pulados.push(`${item.ordem}/8 (descartado ${descartes}x após reparos)`);
        log(`${rotulo}: item ${item.ordem}/8 "${item.titulo}" descartado ${descartes}x após reparos automáticos; sequência destravada para o próximo item, sem publicar defeituoso.`);
        continue;
      }
    }
    if (post) {
      const tentativas = tentativasPorPost.get(post.id) ?? 0;
      const idadeHoras = post.created_at
        ? (Date.now() - new Date(post.created_at).getTime()) / 3_600_000
        : 0;
      if (
        tentativas >= CLUSTER_MAX_TENTATIVAS_PENDENTE ||
        idadeHoras > CLUSTER_MAX_ESPERA_HORAS
      ) {
        // Não publicável automaticamente: segue a sequência sem publicar
        // incompleto; o pendente continua visível na Saúde do robô e o
        // reprocessamento diário continua tentando fora da sequência.
        pulados.push(`${item.ordem}/8 (${post.slug})`);
        log(
          `${rotulo}: item ${item.ordem}/8 "${item.titulo}" segue em reparo automático (${post.slug}) após ${tentativas} tentativa(s) automática(s) e ${Math.round(idadeHoras)} h; sequência destravada para o próximo item, sem publicar incompleto.`,
        );
        continue;
      }
      // Já gerado e em reparo automático: a sequência espera este item.
      log(
        `${rotulo}: item ${item.ordem}/8 "${item.titulo}" já gerado e em reparo automático (${post.slug}, status ${post.status}); a sequência espera ele publicar.`,
      );
      return {
        ativo: true,
        item,
        nicheId: niche.id,
        subtopicId: sub?.id,
        pendentePostId: post.id,
        pendenteSlug: post.slug,
      };
    }
    if (sub && sub.status === "new") {
      await forcarNicho(db, niche, log, rotulo);
      log(
        `${rotulo} na fila (já registrado): item ${item.ordem}/8 "${item.titulo}" é o próximo do nicho ${niche.name}, para a próxima janela livre da cadência (2/dia, 9h e 15h).`,
      );
      return { ativo: true, item, nicheId: niche.id, subtopicId: sub.id };
    }
    if (sub && sub.status !== "new") {
      // Usado/descartado sem post correspondente: revive em vez de travar em silêncio.
      const { error } = await db
        .from("subtopics")
        .update({ status: "new", angle: item.angulo, niche_id: niche.id })
        .eq("id", sub.id);
      if (error) throw new Error(`${rotulo}: ${error.message}`);
      await forcarNicho(db, niche, log, rotulo);
      log(
        `${rotulo} na fila (revivido): item ${item.ordem}/8 "${item.titulo}" estava "${sub.status}" sem post; voltou para a fila do nicho ${niche.name} como o próximo, para a próxima janela livre da cadência.`,
      );
      return { ativo: true, item, nicheId: niche.id, subtopicId: sub.id };
    }

    // Sem subtema e sem post: registra agora, só este item (um por vez).
    const ideiaTitulo = config.ideiaTitulo(item);
    const { data: ideias, error: ideiasError } = await db
      .from("ideas")
      .select("id,title")
      .eq("niche_id", niche.id)
      .eq("title", ideiaTitulo)
      .limit(1);
    if (ideiasError) throw new Error(`${rotulo}: ${ideiasError.message}`);
    let ideaId = ideias?.[0]?.id as string | undefined;
    if (!ideaId) {
      const { data: ideia, error } = await db
        .from("ideas")
        .insert({
          niche_id: niche.id,
          title: ideiaTitulo,
          summary: config.ideiaResumo(item),
          status: "expanded",
        })
        .select("id")
        .single();
      if (error) throw new Error(`${rotulo}: ${error.message}`);
      ideaId = ideia.id;
    }
    const { data: novoSub, error: subError } = await db
      .from("subtopics")
      .insert({
        idea_id: ideaId,
        niche_id: niche.id,
        title: item.titulo,
        angle: item.angulo,
        status: "new",
        // Mais antigo do nicho: é o próximo subtema que o robô pega.
        created_at: new Date(Date.UTC(2020, 0, config.diaBase, 0, item.ordem)).toISOString(),
      })
      .select("id")
      .single();
    if (subError) throw new Error(`${rotulo}: ${subError.message}`);
    await forcarNicho(db, niche, log, rotulo);
    log(
      `${rotulo} na fila: item ${item.ordem}/8 "${item.titulo}" registrado como próximo do nicho ${niche.name}, para a próxima janela livre da cadência (2/dia, 9h e 15h).`,
    );
    return { ativo: true, item, nicheId: niche.id, subtopicId: novoSub.id };
  }

  if (pulados.length) {
    log(
      `${rotulo}: sequência terminou com item(ns) em reparo/descartado(s): ${pulados.join(", ")}. Cluster não concluído; pendente(s) visível(is) na Saúde do robô e reprocessando fora da sequência.`,
    );
    return { ativo: false };
  }
  log(
    `${rotulo}: os ${itens.length} artigos já publicaram; cluster concluído. Gancho removível: apagar ${config.arquivoGancho}, a chamada em scripts/generate.ts e ${config.arquivoTeste}.`,
  );
  return { ativo: false, concluido: true };
}

/** Nicho do item da vez vira o mais atrasado da fila (e sai de pausa, se estava). */
async function forcarNicho(db: Db, niche: NicheRow, log: (msg: string) => void, rotulo = "📌 CLUSTER DÍVIDAS") {
  const patch: Record<string, unknown> = {};
  // next_run_at no futuro é espera real (cota do Gemini +60 min, reserva
  // de 45 min, falha com espera crescente): resetar para 2020 fazia o
  // robô bater na mesma chave sem cota a cada rodada (27/12/2026).
  const esperaCurta =
    niche.next_run_at &&
    new Date(niche.next_run_at).getTime() > Date.now() &&
    new Date(niche.next_run_at).getTime() - Date.now() <= 3 * 3_600_000;
  if (!esperaCurta)
    patch.next_run_at = new Date(Date.UTC(2020, 0, 1)).toISOString();
  else
    log(
      `${rotulo}: nicho ${niche.name} aguardando a hora (${niche.next_run_at}); espera de cota/reserva respeitada, sem resetar a fila.`,
    );
  if (niche.paused_reason) {
    patch.paused_reason = null;
    log(
      `${rotulo}: nicho ${niche.name} estava pausado ("${String(niche.paused_reason).slice(0, 120)}"); pausa desfeita para a sequência aprovada andar.`,
    );
  }
  if (niche.active === false) {
    patch.active = true;
    log(`${rotulo}: nicho ${niche.name} estava desativado; reativado para a sequência aprovada.`);
  }
  if (niche.source_mode) {
    log(
      `${rotulo}: atenção — nicho ${niche.name} está em modo fontes, que ignora a fila de subtemas; o item pode não sair na ordem.`,
    );
  }
  const { error } = await db.from("niches").update(patch).eq("id", niche.id);
  if (error) throw new Error(`${rotulo}: ${error.message}`);
}

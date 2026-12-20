/**
 * Gancho temporário (pedido do Augusto em 2026-12-21): enriquecer os 8
 * artigos mais fracos/genéricos da revisão comparativa (10–13/12) com
 * exemplo concreto de conta conferível, especificidade do nicho, título
 * acentuado e bloco de 3 dados reais. Os trechos são autorais e só usam
 * exemplo fictício declarado — nenhum número oficial sem fonte. Cada
 * artigo é reauditado antes de gravar: bloqueio novo em relação ao texto
 * original cancela a atualização daquele artigo (logado, sem encher
 * linguiça). Slug/URL preservados; roda em lotes fora da cadência.
 *
 * Remoção: quando o log disser que os 8 já foram enriquecidos, apagar
 * este arquivo, a chamada em scripts/generate.ts e o teste.
 */
import {
  auditarFatosDetalhado,
  completarHeroFacts,
  corrigirAcentos,
  corrigirAcentosConteudo,
  pesquisarFontes,
  type Gemini,
} from "../src/lib/pipeline-core.ts";

const LOTE = 2;

export interface Enriquecimento {
  slug: string;
  /** Título da seção inserida; também é a marca de idempotência. */
  secao: string;
  trecho: string;
  excerpt: string;
}

export const ENRIQUECIMENTOS: Enriquecimento[] = [
  {
    slug: "como-organizar-financas-sem-planilhas",
    secao: "Um mês no papel, sem abrir planilha",
    excerpt:
      "Três envelopes ou três contas separadas resolvem o mês de quem odeia planilha: fixo, variável com teto e reserva, conferidos em 15 minutos por semana.",
    trecho: `Imagine uma renda de R$ 2.800 no exemplo fictício deste texto. As contas fixas somam R$ 1.540, ou 55% da renda: aluguel, luz, internet, transporte e a parcela que não dá para adiar. Sobram R$ 1.260. Desse resto, R$ 840 viram o teto do gasto variável do mês — mercado, farmácia, delivery e lazer saem daí, sem categoria fina. Os outros R$ 420, que são 15% da renda, vão para a reserva no dia em que o salário cai, antes de qualquer compra.

O controle é um papel na geladeira com três linhas: fixo pago, variável gasto, reserva guardada. Uma vez por semana, em 15 minutos, você soma os comprovantes da carteira e atualiza a linha do variável. Se no dia 20 o variável já passou de R$ 700, os últimos 10 dias são de gasto mínimo — a decisão aparece no papel antes de virar fatura. Quem não gosta de planilha não precisa de mais detalhe que isso: precisa enxergar o teto antes de estourar.`,
  },
  {
    slug: "orcamento-estilo-rpg",
    secao: "A campanha de um mês, com números",
    excerpt:
      "Orçamento estilo RPG só funciona com missão mensurável: guardar R$ 75 por semana, enfrentar a fatura de R$ 600 e fechar o mês com R$ 300 de reserva.",
    trecho: `A graça do RPG é a missão ter número. No exemplo fictício deste artigo, as contas essenciais do mês somam R$ 1.900 e a missão principal é montar a primeira reserva. Em vez de prometer guardar o que sobrar, a missão semanal é separar R$ 75 toda segunda-feira. Em 4 semanas, são R$ 300 guardados — pouco para um imprevisto grande, suficiente para um conserto de geladeira sem cartão.

O "chefão" do mês é a fatura de R$ 600 do cartão. A estratégia não é pagar o mínimo e torcer: é travar o cartão para compra nova até a fatura fechar e direcionar os R$ 300 da reserva mais o que sobrar do variável para derrubar o saldo de uma vez. Subir de nível, aqui, tem definição simples: terminar o mês sem parcelar compra nova. Se a missão semanal falhar duas semanas seguidas, o problema não é falta de disciplina — é que R$ 75 não cabem no orçamento atual, e a missão certa passa a ser renegociar uma conta fixa.`,
  },
  {
    slug: "dividas-com-renda-variavel",
    secao: "Três meses diferentes, uma base só",
    excerpt:
      "Com renda variável, a dívida se paga pelo mês fraco: base de despesas pelo menor mês, reserva do mês bom e parcela que cabe nos três cenários.",
    trecho: `Considere o exemplo fictício de quem faturou R$ 2.400, R$ 3.600 e R$ 1.800 nos últimos três meses. A média é R$ 2.600, mas planejar pela média é a armadilha: no mês de R$ 1.800, a parcela calculada sobre a média não cabe. A base segura é o mês fraco. Se as despesas essenciais somam R$ 1.700, sobram só R$ 100 no mês ruim — é esse valor, e não a média, que define a parcela de dívida que não quebra o orçamento.

O mês bom tem outra função: dos R$ 3.600, depois dos R$ 1.700 de base e dos R$ 100 da parcela, restam R$ 1.800. Metade disso, R$ 900, vira reserva para cobrir o próximo mês fraco; a outra metade pode amortizar a dívida mais cara. Com dois meses bons guardados, a renda variável para de ser emergência mensal e vira só variação. Quem paga dívida com renda instável não precisa de parcela maior: precisa de parcela que sobrevive ao pior mês do trimestre.`,
  },
  {
    slug: "como-organizar-contas-automaticas",
    secao: "O calendário automático de um salário só",
    excerpt:
      "Automatizar funciona quando a data bate com o salário: contas no débito, reserva no dia seguinte e teto de gasto variável definido antes do mês começar.",
    trecho: `No exemplo fictício deste texto, o salário de R$ 3.200 cai no dia 5. As contas fixas em débito automático somam R$ 1.150 e vencem entre os dias 8 e 15, sempre depois do salário — débito que vence antes do pagamento é o que gera cheque especial disfarçado de organização. No dia 6, uma transferência programada move R$ 320 para a reserva, que são 10% do salário, antes de o dinheiro virar gasto por inércia.

O que sobra para o mês é R$ 1.730. Desse valor, o teto do gasto variável fica em R$ 900, e os R$ 830 restantes são a folga que absorve imprevisto sem desmontar o automático. A conferência é mensal e curta: no dia 20, olhar se algum débito novo entrou, se a reserva recebeu os R$ 320 e se o variável respeitou os R$ 900. Automatizar não é esquecer as contas; é decidir uma vez, com data e valor, o que antes dependia de lembrar todo mês.`,
  },
  {
    slug: "erros-ao-juntar-dinheiro-para-casar",
    secao: "A conta que o casal precisa fazer junto",
    excerpt:
      "O erro mais caro ao juntar dinheiro para casar é dividir a meta pelo prazo errado: R$ 18 mil em 12 meses pede R$ 750 de cada um; em 8 meses, R$ 1.125.",
    trecho: `Pegue o exemplo fictício de uma festa orçada em R$ 18.000. Com 12 meses até a data, a conta é R$ 1.500 por mês para o casal, ou R$ 750 de cada um se a divisão for igual. Se o prazo real é de 8 meses, o valor salta para R$ 2.250 por mês — e é aí que muita gente descobre tarde demais que a festa escolhida não cabe no prazo escolhido. A decisão honesta é mexer numa das três pontas: data, tamanho da festa ou valor mensal.

Outro erro comum é esquecer a margem: 10% sobre R$ 18.000 são R$ 1.800 para o que sempre aparece — taxa extra do espaço, ajuste de roupa, impressão de convite. Com a margem, a meta vira R$ 19.800 e a parcela mensal de 12 meses sobe para R$ 1.650. Parece detalhe, mas é a diferença entre chegar ao casamento com a conta fechada ou com a última parcela no cartão. O casal que faz essa conta junto, no papel, briga menos com o orçamento depois.`,
  },
  {
    slug: "aluguel-sozinho-o-que-conferir",
    secao: "O aluguel de verdade é a soma de três linhas",
    excerpt:
      "Antes de assinar, some aluguel, condomínio e IPTU mensalizado: no exemplo, R$ 1.400 viram R$ 1.900 por mês, 42% de uma renda de R$ 4.500.",
    trecho: `O anúncio mostra R$ 1.400, mas morar sozinho custa a soma das linhas. No exemplo fictício deste artigo, o condomínio é R$ 380 e o IPTU anual, dividido por 12, dá R$ 120 por mês. O custo real de morar ali é R$ 1.900 mensais, sem luz, internet e mercado. Para uma renda de R$ 4.500, são 42% do salário só para manter o teto — acima do que sobra confortável para o resto da vida.

A entrada também precisa entrar na conta antes da assinatura: se o contrato pede o equivalente a dois meses de aluguel adiantados no exemplo, são R$ 2.800 saindo antes da mudança, fora frete e o básico de mobília. Quem confere essas três linhas — custo mensal total, peso na renda e dinheiro da entrada — descobre se o apartamento cabe antes de assinar, não no terceiro mês. Visitar o imóvel de dia e à noite, conferir pressão da água e barulho da rua continua valendo; só não substitui a soma.`,
  },
  {
    slug: "como-organizar-contas-sem-emocao",
    secao: "Quando a regra 50/30/20 não cabe na sua cidade",
    excerpt:
      "A regra 50/30/20 quebra quando o aluguel é alto; no exemplo de R$ 3.000, o desenho honesto é 60% essencial, 20% prazer e 20% futuro.",
    trecho: `A regra 50/30/20 é um ponto de partida, não uma lei. No exemplo fictício deste texto, a renda é R$ 3.000 e só aluguel, contas da casa e transporte somam R$ 1.800. Isso já é 60% da renda no essencial, antes de mercado e farmácia entrarem na conta com folga. Forçar os 50% aqui só produz culpa: o número não fecha porque a cidade é cara, não porque falta força de vontade.

O desenho que cabe é 60/20/20: R$ 1.800 para o essencial, R$ 600 para prazer sem culpa e R$ 600 para o futuro, entre reserva e dívida. Em 6 meses, os R$ 600 mensais viram R$ 3.600 guardados — a primeira reserva de quem mora sozinho. Organizar sem emoção não é virar robô: é trocar a regra importada por percentuais que a sua renda real sustenta, e revisar os três números quando o aluguel ou o salário mudarem.`,
  },
  {
    slug: "dividas-caras-e-baratas-qual-credor-pagar-primeiro",
    secao: "A mesma dívida, dois custos bem diferentes",
    excerpt:
      "Credor caro se paga primeiro pelo custo mensal: no exemplo fictício, R$ 2.000 a 15% geram R$ 300 de juros no mês; a 3%, geram R$ 60.",
    trecho: `A ordem de pagamento aparece quando você compara o custo de esperar um mês. No exemplo fictício deste artigo, uma dívida de R$ 2.000 com juros de 15% ao mês gera R$ 300 só de juros em 30 dias. A mesma dívida de R$ 2.000, renegociada para 3% ao mês no exemplo, gera R$ 60. A diferença é R$ 240 por mês — dinheiro que, na dívida cara, some sem reduzir o principal. As taxas aqui são ilustrativas; na sua dívida real, o número que importa é o CET do contrato, não a taxa anunciada.

Por isso a fila prática é: primeiro o credor cujo custo mensal em reais é maior, mantendo o pagamento mínimo dos outros para não gerar multa e negativação nova. Se sobrarem R$ 240 por mês depois de trocar a dívida cara pela barata no exemplo, esse valor vira amortização extra da próxima da fila. Pagar o credor certo primeiro não é preferência pessoal: é aritmética de quanto cada mês de espera custa.`,
  },
];

interface PostFraco {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  meta_description: string | null;
  content: string;
  niche_id: string;
  hero_facts?: unknown;
}

/** Insere a seção antes da última seção h2; idempotente pelo título dela. */
export function aplicarEnriquecimento(
  content: string,
  item: Enriquecimento,
): { content: string; aplicado: boolean } {
  if (content.includes(`## ${item.secao}`)) return { content, aplicado: false };
  const bloco = `## ${item.secao}\n\n${item.trecho.trim()}`;
  const secoes = [...content.matchAll(/^## /gm)];
  if (!secoes.length) return { content: `${content.trimEnd()}\n\n${bloco}\n`, aplicado: true };
  const corte = secoes[secoes.length - 1]!.index!;
  return {
    content: `${content.slice(0, corte).trimEnd()}\n\n${bloco}\n\n${content.slice(corte)}`,
    aplicado: true,
  };
}

export async function enriquecerFracos(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
): Promise<{ atualizados: number; restantes: number }> {
  const slugs = ENRIQUECIMENTOS.map((e) => e.slug);
  const { data: posts, error } = await db
    .from("posts")
    .select("id,slug,title,excerpt,meta_description,content,niche_id,hero_facts")
    .eq("status", "published")
    .in("slug", slugs);
  if (error) throw error;
  const porSlug = new Map(((posts ?? []) as PostFraco[]).map((p) => [p.slug, p]));
  const pendentes = ENRIQUECIMENTOS.filter((e) => {
    const p = porSlug.get(e.slug);
    return p && !p.content.includes(`## ${e.secao}`);
  });
  if (!pendentes.length) {
    console.log("📌 ENRIQUECER: os 8 artigos fracos já foram enriquecidos; gancho pode ser removido.");
    return { atualizados: 0, restantes: 0 };
  }
  const { data: keyRows } = await db.from("niche_api_keys").select("niche_id,api_key,model");
  const keys = new Map<string, Gemini>();
  for (const k of keyRows ?? []) {
    const apiKey = String(k.api_key ?? "").trim();
    if (k.niche_id && apiKey)
      keys.set(k.niche_id, { apiKey, model: String(k.model ?? "").trim() || "gemini-2.5-flash" });
  }
  const qualquerChave = [...keys.values()][0];
  let atualizados = 0;
  for (const item of pendentes.slice(0, LOTE)) {
    const post = porSlug.get(item.slug)!;
    const gemini = keys.get(post.niche_id) ?? qualquerChave;
    if (!gemini) {
      console.log("📌 ENRIQUECER: sem chave do Gemini cadastrada; nada feito nesta rodada.");
      break;
    }
    const titulo = corrigirAcentos(post.title);
    const { content: novoConteudo } = aplicarEnriquecimento(
      corrigirAcentosConteudo(post.content),
      item,
    );
    const excerpt = corrigirAcentos(item.excerpt);
    const meta = corrigirAcentos(post.meta_description ?? "");
    // Reauditoria comparativa: só grava se o texto enriquecido não trouxer
    // bloqueio novo em relação ao original já publicado.
    const pesquisa = await pesquisarFontes(`${titulo}\n${novoConteudo.replace(/\]\([^)]+\)/g, "]")}`);
    const campos = (content: string, facts: string) => [
      titulo,
      excerpt,
      meta,
      content,
      "",
      facts,
    ];
    const antes = await auditarFatosDetalhado(
      gemini,
      campos(post.content, JSON.stringify(post.hero_facts ?? [])),
      pesquisa,
    );
    const fatos = await completarHeroFacts(gemini, titulo, novoConteudo, []);
    if (fatos.length < 3) {
      console.log(
        `📌 ENRIQUECER: ${item.slug} não fechou 3 dados reais após o trecho (${fatos.length}/3); mantido como está.`,
      );
      continue;
    }
    const depois = await auditarFatosDetalhado(
      gemini,
      campos(novoConteudo, JSON.stringify(fatos)),
      pesquisa,
    );
    const bloqueiosAntes = new Set(
      antes.problemas
        .filter((p) => p.severidade === "saneavel" || p.severidade === "bloqueante")
        .map((p) => p.mensagem),
    );
    const bloqueioNovo = depois.problemas.filter(
      (p) =>
        (p.severidade === "saneavel" || p.severidade === "bloqueante") &&
        !bloqueiosAntes.has(p.mensagem),
    );
    if (bloqueioNovo.length && !depois.indisponivel) {
      console.log(
        `📌 ENRIQUECER: ${item.slug} barrado na reauditoria (${bloqueioNovo.map((p) => p.mensagem).join("; ").slice(0, 240)}); mantido como está.`,
      );
      continue;
    }
    const { error: upErr } = await db
      .from("posts")
      .update({
        title: titulo,
        excerpt,
        meta_description: meta,
        content: novoConteudo,
        hero_facts: fatos,
      })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) {
      console.log(`📌 ENRIQUECER: erro ao gravar ${item.slug}: ${upErr.message}`);
      continue;
    }
    atualizados++;
    console.log(
      `📌 ENRIQUECER: ${item.slug} enriquecido ("${item.secao}"; dados ${fatos.map((f) => f.value).join(" · ")}).`,
    );
  }
  const restantes = pendentes.length - atualizados;
  console.log(
    `📌 ENRIQUECER: ${atualizados} artigo(s) enriquecido(s) nesta rodada; restam ${restantes} dos 8.`,
  );
  return { atualizados, restantes };
}

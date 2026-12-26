/**
 * Assuntos do blog — a lista que alimenta menu, home, rodapé, /assuntos e "Explore também".
 *
 * Regra de ouro: o assunto existe aqui (apresentação) e no banco (conteúdo). Um assunto
 * criado só no banco continua visível, mas cai em "Outros assuntos" até ser classificado
 * neste arquivo. É isso que permite crescer para 20+ assuntos sem mexer em componente.
 *
 * - `slug` é o mesmo do assunto no banco (`niches.slug`) e o da URL /nicho/{slug}.
 * - `nome_curto` é o rótulo do menu; `nome` completo vem do banco.
 * - `descricao_curta` tem no máximo 120 caracteres (cabe em duas linhas no celular).
 */
export interface AssuntoDados {
  slug: string;
  /** `slug` de um grupo de `src/data/grupos.ts`. */
  grupo: string;
  nome_curto: string;
  descricao_curta: string;
  /** Título da aba/busca do hub: nome criativo + expressão que a pessoa digita (SEO 26/12/2026). O h1 continua o nome criativo. */
  titulo_seo: string;
  /** Meta description do hub (120–155 caracteres). */
  descricao_seo: string;
  descricao_longa: string;
  ordem: number;
}

export const ASSUNTOS: AssuntoDados[] = [
  {
    slug: "financas-para-quem-mora-sozinho",
    grupo: "casa",
    nome_curto: "Meu canto, minhas contas",
    descricao_curta:
      "Para quem mora sozinho: aluguel, contas da casa e reserva sem dividir com ninguém, sem viver no limite.",
    titulo_seo: "Meu canto, minhas contas: finanças para morar sozinho",
    descricao_seo:
      "Aluguel, contas da casa e reserva de emergência para quem mora sozinho: quanto do salário pode ir para a moradia sem viver no limite.",
    descricao_longa:
      "Morar sozinho tem um prazer difícil de explicar: fechar a porta, sentir aquele silêncio bom, a casa e o horário do seu jeito, ninguém mexendo na sua geladeira. Só que a conta também chega do seu jeito — inteira, sem dividir com ninguém. O aluguel vence no mesmo dia em que o condomínio sobe, a conta de luz vem mais alta porque o chuveiro ficou ligado no frio, a internet é só sua, o mercado é só seu, e até o papel higiênico, que antes parecia surgir magicamente no banheiro, agora tem preço e precisa entrar na lista. Não é um erro financeiro. É que ele exige uma conta mais honesta do que na casa dos pais ou dividindo apartamento, porque não há ninguém para cobrir o mês em que você gastou além.\n\nÉ aqui que a reserva de emergência deixa de ser um conselho abstrato e vira proteção concreta: se a geladeira quebra, se você fica doente e precisa de remédio, se o trabalho atrasa um pagamento, não existe um segundo salário na casa para segurar o tranco. O mesmo vale para o cartão de crédito, que na vida solo costuma virar um colega de quarto silencioso — ele ajuda a mobiliar a casa, parcela o sofá, cobre o mercado do fim do mês, e quando você percebe, metade do salário já nasceu comprometida com compras de meses atrás. Mobiliar aos poucos, escolher o que é urgência de verdade e o que pode esperar, e tratar o limite do cartão como dinheiro emprestado, não como extensão do salário, são decisões que mudam o peso do mês sem tirar o gosto de ter o seu canto.\n\nOs textos deste tema foram escritos para essa realidade específica: quanto do salário pode ir para o aluguel sem sufocar o resto, como montar a primeira reserva mesmo ganhando pouco, como organizar as contas fixas para não ser pego de surpresa, e como manter lazer, comida boa e vida social sem transformar cada fim de semana em culpa. Sem a ideia de que você precisa viver de miojo para provar responsabilidade, e sem a fantasia de que basta querer muito para o dinheiro sobrar. Morar sozinho pode ser leve e sustentável ao mesmo tempo — desde que as contas caibam na vida que você quer viver dentro daquela casa, e não o contrário.",
    ordem: 1,
  },
  {
    slug: "financas-para-neurodivergentes",
    grupo: "mente",
    nome_curto: "Carteira em foco",
    descricao_curta:
      "Sistemas de dinheiro que respeitam o seu cérebro: TDAH, impulsividade e culpa fora da equação.",
    titulo_seo: "Carteira em foco: dinheiro com TDAH sem depender da memória",
    descricao_seo:
      "Finanças com TDAH e impulsividade: débito automático, limites e sistemas que funcionam com o seu cérebro, sem culpa e sem planilha perfeita.",
    descricao_longa:
      "Quem tem TDAH ou convive com impulsividade, distração e dificuldade de manter rotinas provavelmente já ouviu que o problema com dinheiro é falta de disciplina. Essa explicação costuma ser injusta e, pior, inútil: ela não ajuda a pagar o boleto que venceu porque o aplicativo do banco ficou esquecido, nem desfaz a compra feita num impulso de madrugada, nem organiza a cabeça de quem começa o mês com boas intenções e, duas semanas depois, não sabe para onde o salário foi. A questão aqui não é caráter. É que o sistema financeiro foi desenhado para cérebros que lembram de datas, resistem a estímulos o tempo todo e mantêm planilhas atualizadas sem esforço — e nem todo cérebro funciona assim, o tempo todo, sem apoio.\n\nPor isso, neste tema, a conversa é menos sobre força de vontade e mais sobre desenho de ambiente. Débito automático para as contas que não podem atrasar, um cartão com limite menor para reduzir o estrago de um dia impulsivo, deixar a compra esperando um dia antes de fechar, separar o dinheiro das contas fixas logo que o salário cai, usar lembretes visuais em vez de confiar só na memória: são ajustes pequenos que tiram peso da cabeça e colocam a estrutura para trabalhar por você. Também falamos do outro lado, que muita gente esconde: a vergonha de abrir o aplicativo do banco, o medo de olhar o extrato, a sensação de que todo mundo adulto sabe fazer isso menos você. Não sabe. Muita gente só aprendeu a esconder melhor.\n\nOs artigos daqui tratam de impulsividade nas compras, esquecimento de vencimentos, dificuldade de guardar dinheiro quando o futuro parece distante, e maneiras de criar uma reserva sem depender de motivação constante. Nada de promessa de virar uma pessoa superorganizada da noite para o dia, e nada de tratar neurodivergência como defeito a ser corrigido antes de merecer uma vida financeira tranquila. O objetivo é mais simples e mais respeitoso: montar um jeito de lidar com dinheiro que funcione com o cérebro que você tem, nos dias bons e nos dias em que a atenção simplesmente não colabora.",
    ordem: 2,
  },
  {
    slug: "financas-para-casais",
    grupo: "casa",
    nome_curto: "Dois bolsos, um plano",
    descricao_curta:
      "Para casais: dinheiro a dois sem briga, metas em comum e contas divididas com justiça.",
    titulo_seo: "Dois bolsos, um plano: dinheiro em casal sem briga",
    descricao_seo:
      "Conta conjunta ou separada, divisão de despesas com salários diferentes e reserva do casal: combinados claros para o dinheiro a dois.",
    descricao_longa:
      "Dinheiro em casal raramente é só dinheiro. É o aluguel que um acha caro e o outro acha justo, é a viagem que vira discussão porque um estava guardando para trocar de carro, é o cartão estourado que só aparece quando a fatura chega e ninguém lembra de ter combinado aquela compra. Duas pessoas podem se amar muito e, ainda assim, terem sido criadas em casas com regras completamente diferentes: numa, falar de conta era proibido; na outra, cada centavo era controlado. Quando essas duas histórias passam a dividir o mesmo teto, o conflito não nasce necessariamente de irresponsabilidade — nasce de expectativas que nunca foram ditas em voz alta.\n\nEste tema existe para tirar essa conversa do campo da briga e colocar no campo do acordo. Como dividir as despesas quando os salários são diferentes, sem que um se sinta explorado e o outro se sinta devedor. Conta conjunta ou contas separadas, e o que cada escolha resolve e cria de problema. Como montar uma reserva do casal sem apagar os projetos individuais de cada um. O que fazer quando um dos dois está endividado e o outro descobre no meio do caminho — porque esconder dívida, no fundo, costuma ser menos sobre o valor e mais sobre o medo da reação. E, claro, as conversas difíceis: pedir para rever um gasto, dizer que não dá para ajudar a família neste mês, admitir que o padrão de vida que vocês estão levando não cabe mais no que vocês ganham.\n\nNada aqui parte da ideia de que existe um modelo único de casal financeiramente correto. Há quem prefira juntar tudo, há quem prefira separar quase tudo, e há quem viva muito bem no meio do caminho. O que faz diferença, nos textos que você vai encontrar aqui, é a combinação de transparência com combinados revisáveis: saber quanto entra, quanto sai, o que é prioridade dos dois e o que cada um pode gastar sem precisar pedir permissão. Dois bolsos, um plano não significa pensar igual sobre tudo. Significa que, mesmo pensando diferente, vocês sabem para onde estão indo juntos — e ninguém fica sabendo das decisões importantes só quando a fatura chega.",
    ordem: 3,
  },
  {
    slug: "financas-para-familias",
    grupo: "casa",
    nome_curto: "Família no azul",
    descricao_curta:
      "Para famílias: filhos, pais idosos e a reserva que protege a casa inteira, sem sair do azul.",
    titulo_seo: "Família no azul: orçamento com filhos e pais idosos",
    descricao_seo:
      "Mercado, escola, saúde e ajuda a pais idosos no mesmo orçamento: como a família atravessa o mês sem transformar imprevisto em dívida.",
    descricao_longa:
      "Orçamento de família tem uma característica que nenhum aplicativo de finanças captura direito: ele muda o tempo todo, e quase nunca por escolha. A criança cresce e a roupa não serve mais, a escola reajusta a mensalidade, o material escolar chega com uma lista que parece não ter fim, alguém fica doente, o carro quebra justamente no mês do aniversário. Quem sustenta uma casa com filhos, ou ajuda pais e parentes, sabe que planejar não é prever tudo — é criar uma folga mínima para que o imprevisto não vire dívida, e para que o mês não dependa de tudo dar certo ao mesmo tempo.\n\nNeste tema, falamos das contas que pesam de verdade na vida familiar: mercado, moradia, escola, saúde, transporte e aqueles gastos pequenos e repetidos que, somados, explicam por que o salário some antes do fim do mês. Falamos também de como conversar sobre dinheiro com as crianças sem transformar o assunto em medo, de como lidar com pedidos que não cabem no orçamento sem que cada “não” vire uma culpa enorme, e de como dividir responsabilidades entre os adultos da casa para que uma pessoa só não carregue, sozinha, a cabeça e a planilha da família inteira. Quando há ajuda a pais idosos ou parentes, entra outra camada: ajudar com carinho, mas com limite, para que a generosidade de hoje não comprometa a casa de amanhã.\n\nOs artigos daqui não tratam família como sinônimo de sacrifício permanente. Cuidar de quem a gente ama também inclui descanso, lazer possível e algum respiro no fim do mês — nem que seja pequeno, nem que precise ser planejado com antecedência. Família no azul não é uma família que nunca aperta; é uma família que sabe onde o dinheiro está indo, que tem uma reserva crescendo no ritmo que dá, e que consegue atravessar um mês difícil sem transformar cada imprevisto em cartão parcelado. Se a sua casa hoje está no vermelho ou só sobrevivendo até o próximo salário, estes textos foram escritos pensando exatamente nesse ponto de partida.",
    ordem: 4,
  },
  {
    slug: "financas-para-autonomos",
    grupo: "bolso",
    nome_curto: "PJ sem drama",
    descricao_curta:
      "Para autônomos e PJ: renda variável com vida estável, pró-labore, impostos e reserva.",
    titulo_seo: "PJ sem drama: finanças para autônomos, MEI e PJ",
    descricao_seo:
      "Pró-labore, DAS do MEI, INSS e reserva para o mês fraco: separar o dinheiro da empresa do pessoal e viver de renda variável sem susto.",
    descricao_longa:
      "Ser autônomo, MEI ou PJ tem uma liberdade que quem é CLT às vezes inveja — e uma insegurança que quem é CLT às vezes não imagina. Não há décimo terceiro caindo em dezembro, não há férias pagas, não há um salário igual todo mês para organizar a vida em volta. Num mês bom, entra mais do que o esperado e bate a vontade de compensar todos os meses apertados de uma vez. No mês seguinte, um cliente atrasa, outro cancela, e as contas continuam vencendo nas mesmas datas, indiferentes ao seu fluxo de caixa. O problema de muita gente que trabalha por conta não é ganhar pouco o tempo todo; é não ter um sistema para atravessar a variação sem transformar cada mês fraco em emergência.\n\nÉ por isso que, neste tema, a separação entre dinheiro da empresa e dinheiro pessoal aparece o tempo todo. Conta PJ e conta pessoal misturadas fazem qualquer mês parecer melhor ou pior do que realmente é. Pró-labore, aqui, não é burocracia: é o salário que você se paga, com valor e data, para a vida pessoal ter previsibilidade mesmo quando o faturamento oscila. Junto disso vêm as obrigações que não podem ser esquecidas — DAS do MEI, impostos conforme o regime, e a contribuição ao INSS, que muita gente deixa para depois e só lembra quando precisa de um benefício ou percebe que a aposentadoria não está sendo construída. Guardar uma parte de cada recebimento para imposto e para os meses fracos é chato, mas é o que separa o autônomo que vive de susto em susto daquele que consegue planejar.\n\nOs textos deste pilar tratam de precificar o próprio trabalho sem cobrar só pelo medo de perder o cliente, de montar reserva para os meses sem entrada, de lidar com cliente que atrasa pagamento e de organizar a rotina financeira sem virar escravo de planilha. PJ sem drama não significa empresa perfeita nem faturamento garantido. Significa entender o que é seu, o que é da empresa, o que é do imposto e o que precisa ficar guardado — para que trabalhar por conta continue sendo uma escolha boa, e não uma fonte permanente de ansiedade a cada virada de mês.",
    ordem: 5,
  },
  {
    slug: "sair-das-dividas",
    grupo: "bolso",
    nome_curto: "Adeus, dívida",
    descricao_curta:
      "Sair das dívidas em passos pequenos: mapear, negociar e não voltar, na ordem certa.",
    titulo_seo: "Adeus, dívida: como sair das dívidas na ordem certa",
    descricao_seo:
      "Mapear dívidas, negociar cartão e Serasa sem cair em golpe e pagar na ordem certa: o caminho para sair do vermelho sem promessa milagrosa.",
    descricao_longa:
      "Estar endividado costuma vir acompanhado de um cansaço que vai além do bolso. É o telefone tocando com número desconhecido, a mensagem de cobrança chegando no meio do trabalho, a vergonha de dizer não para um convite porque não há dinheiro, e aquela sensação de que o salário já nasce devendo para o mês anterior. Muita gente nessa situação não gastou por irresponsabilidade: perdeu o emprego, ficou doente, ajudou alguém da família, viu o cartão virar a única forma de pagar o mercado, e os juros fizeram o resto. Dívida, aqui, não é tratada como falha de caráter. É um problema concreto, com números concretos, que precisa de um plano possível — não de sermão.\n\nO primeiro passo costuma ser o mais difícil e o mais libertador: olhar para tudo de uma vez. Quanto você deve, para quem, com quais juros, e o que está negativado no Serasa ou em outros cadastros. Com esse mapa na mão, dá para priorizar: contas essenciais e dívidas caras primeiro, negociação com calma, cuidado com propostas que parecem milagre e só trocam uma dívida por outra maior. Feirões de renegociação, acordos pelo próprio aplicativo do banco, parcelamentos que cabem de verdade no orçamento — tudo isso pode ajudar, desde que a parcela nova não destrua o mês seguinte. Também falamos do cartão de crédito e do cheque especial, que costumam ser a porta de entrada do endividamento, e de como voltar a usar crédito, quando fizer sentido, sem cair no mesmo buraco.\n\nOs artigos deste tema foram escritos para quem quer sair do vermelho sem cair em promessa fácil. Não há fórmula que apague dívida da noite para o dia, e desconfie de quem vende essa ideia. O que há é um caminho: organizar, negociar, pagar na ordem certa, proteger o essencial e, aos poucos, construir uma pequena reserva para que o próximo imprevisto não precise ser financiado a juros altos. Adeus, dívida é um processo, às vezes mais lento do que a gente gostaria. Mas cada conta quitada devolve um pedaço de tranquilidade — e é essa tranquilidade, mais do que um nome limpo no papel, que vale perseguir.",
    ordem: 6,
  },
  {
    slug: "primeiros-passos",
    grupo: "bolso",
    nome_curto: "Dinheiro do zero",
    descricao_curta:
      "Primeiros passos com dinheiro: primeiro salário, primeira reserva e primeiro orçamento, sem tropeçar.",
    titulo_seo: "Dinheiro do zero: primeiros passos com o seu dinheiro",
    descricao_seo:
      "Primeiro salário, primeira conta, cartão sem dívida e primeira reserva: o básico das finanças pessoais explicado sem jargão, para quem está começando.",
    descricao_longa:
      "Todo mundo que hoje organiza as contas já teve um primeiro salário, uma primeira conta no banco e um primeiro susto ao perceber que o dinheiro tinha acabado antes do mês. Se você está começando agora — primeiro emprego, estágio, bico que virou renda, ou simplesmente a decisão de levar o dinheiro a sério pela primeira vez —, este tema foi feito para esse momento, sem exigir que você já saiba o vocabulário do mundo financeiro. Aqui, termos como reserva de emergência, juros, limite do cartão e orçamento aparecem explicados em linguagem simples, porque ninguém nasce sabendo e perguntar não é vergonha nenhuma.\n\nOs primeiros passos costumam ser menos glamourosos do que as redes sociais fazem parecer. Antes de pensar em investir, vem saber quanto entra e quanto sai. Antes de caçar o investimento perfeito, vem sair do rotativo do cartão e montar uma reserva pequena, que segure um imprevisto sem precisar pedir emprestado. O primeiro salário, então, merece um cuidado especial: é tentador compensar anos de espera gastando tudo de uma vez, e também é comum entregar tudo para ajudar em casa e ficar sem nada. Encontrar um meio-termo — ajudar se for preciso, aproveitar um pouco, guardar um pouco — é uma habilidade que se constrói, não um talento que algumas pessoas têm e outras não.\n\nNos textos daqui, você encontra o básico bem feito: como montar um orçamento que caiba na vida real, como usar o cartão de crédito sem que ele use você, por onde começar a guardar dinheiro, e como pensar nos próximos passos sem pressa de enriquecer. Dinheiro do zero não é sobre ficar rico rápido, e qualquer pessoa prometendo isso merece desconfiança. É sobre construir, mês a mês, uma base que deixe você menos refém do imprevisto e mais dono das suas escolhas. Começar pequeno, com constância, vale muito mais do que começar perfeito e desistir no segundo mês.",
    ordem: 7,
  },
  {
    slug: "financas-para-introvertidos",
    grupo: "mente",
    nome_curto: "Bolso sem plateia",
    descricao_curta:
      "Para introvertidos: trabalho, reuniões e dinheiro sem precisar virar outra pessoa.",
    titulo_seo: "Bolso sem plateia: dinheiro para introvertidos",
    descricao_seo:
      "Negociar por escrito, pedir aumento sem exposição e cuidar do dinheiro no seu ritmo: finanças para introvertidos, sem precisar virar outra pessoa.",
    descricao_longa:
      "Nem todo mundo quer falar de dinheiro em voz alta. Tem quem trave só de pensar em negociar uma conta pelo telefone, quem prefira resolver tudo pelo aplicativo a entrar numa agência, quem saia de um jantar com amigos calculando mentalmente quanto aquela noite custou e se valia a pena ter ido. Se você é introvertido, provavelmente já percebeu que muita dica financeira pressupõe uma pessoa expansiva: que negocia sem medo, que pede aumento com naturalidade, que adora grupo de investimentos no WhatsApp e que transforma cada conquista em post. Para quem funciona de outro jeito, esse roteiro não só cansa — ele pode afastar justamente de cuidados que fariam diferença no bolso.\n\nEste tema parte de outra premissa: dá para cuidar bem do dinheiro no seu ritmo, com pouca exposição e sem precisar virar outra pessoa. Negociar por chat ou e-mail em vez de ligação, preparar por escrito o que você quer dizer antes de uma conversa difícil sobre salário ou sobre divisão de contas, escolher programas sociais que cabem no orçamento sem precisar se justificar para ninguém, e dizer não a convites caros com uma frase simples, sem discurso. Também falamos do gasto que aparece depois de um dia socialmente exaustivo — aquela compra por impulso, o delivery caro, o “eu mereço” que, no fundo, é só cansaço pedindo recompensa — e de como criar pausas e alternativas que respeitem a sua energia em vez de punir você por ela.\n\nOs artigos daqui tratam de conversas difíceis sem plateia, de como pedir o que você merece no trabalho preparando-se do seu jeito, de lazer bom e barato para quem prefere pouca gente, e de organizar as contas em silêncio, com sistemas simples que não exigem exposição constante. Bolso sem plateia não é isolamento financeiro, nem vergonha de ganhar ou de dever. É a ideia de que tranquilidade com dinheiro também pode ser discreta: você sabe onde está, sabe para onde vai, e não precisa provar nada para ninguém no caminho.",
    ordem: 8,
  },
];

/** Índice por slug, para busca O(1) no lugar de `find` repetido. */
export const ASSUNTOS_POR_SLUG = new Map(ASSUNTOS.map((a) => [a.slug, a]));

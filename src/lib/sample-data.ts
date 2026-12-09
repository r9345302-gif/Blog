import type { Niche, Post, Tag } from "./types";
import { defaultSettings } from "./sample-defaults";

export { defaultSettings };

const n = (id: string, name: string, slug: string, color: string, description: string): Niche => ({
  id,
  name,
  slug,
  description,
  audience: "",
  tone: "",
  post_structure: null,
  extra_instructions: "",
  min_words: 1200,
  author_name: "Redação",
  interval_days: 1,
  publish_hour: 9,
  default_tags: [],
  require_review: false,
  sensitive: false,
  active: true,
  color,
  sort_order: 0,
  next_run_at: new Date().toISOString(),
  paused_reason: null,
});

export const sampleNiches: Niche[] = [
  n("n1", "Finanças", "financas", "#d9480f", "Dinheiro, investimentos e organização financeira."),
  n("n2", "Tecnologia", "tecnologia", "#1971c2", "Ferramentas, IA e o futuro digital."),
  n("n3", "Saúde", "saude", "#2b8a3e", "Bem-estar, sono, alimentação e movimento."),
  n("n4", "Viagens", "viagens", "#9c36b5", "Destinos, roteiros e dicas para viajar melhor."),
];

const t = (name: string): Tag => ({ id: name, name, slug: name.toLowerCase().replace(/\s+/g, "-") });

const body = `Este é um **artigo de exemplo**. Assim que o banco de dados estiver conectado, os posts criados pela IA aparecerão aqui.

## Por que isso importa

Um bom artigo começa entendendo a dúvida do leitor. Nesta seção, o texto explicaria o contexto do assunto com exemplos concretos.

## Passo a passo

1. Entenda o problema.
2. Compare as alternativas.
3. Aplique a solução e acompanhe os resultados.

## Perguntas frequentes

**Isso funciona para iniciantes?** Sim — o conteúdo é escrito para ser claro em qualquer nível.

## Conclusão

Gostou? Deixe sua avaliação e participe da conversa nos comentários abaixo.`;

const bodyMente = `Este é um **artigo de exemplo**. Assim que o banco de dados estiver conectado, os posts criados pela IA aparecerão aqui.

## Por que a cabeça não desliga à noite

Depois de um dia cheio, a mente continua repassando pendências. Um ritual curto, sempre no mesmo horário, ajuda o corpo a entender que o dia acabou.

## O ritual de 10 minutos

1. Anote em um papel as três pendências que mais pesam — tirar da cabeça e pôr no papel já alivia.
2. Escolha uma delas para amanhã e deixe as outras para depois, sem culpa.
3. Respire fundo cinco vezes, devagar, antes de deitar.
4. Deixe o celular carregando fora do quarto, ou pelo menos longe da cama.

## O que evitar

Telinhas e notícias antes de dormir mantêm a atenção ligada. Se a ansiedade persistir por semanas e atrapalhar o sono e o trabalho, vale procurar um profissional de saúde — este texto não substitui uma avaliação.

## Conclusão

Comece hoje, com poucos minutos. Um ritual simples, repetido, vale mais que uma mudança grande que dura dois dias.`;

const bodyBolso = `Este é um **artigo de exemplo**. Assim que o banco de dados estiver conectado, os posts criados pela IA aparecerão aqui.

## O método 50-30-20, sem planilha complicada

Divida o que entra no mês em três partes: 50% para as necessidades (moradia, contas, mercado), 30% para os desejos (lazer, assinaturas, comer fora) e 20% para o futuro (reserva de emergência ou dívidas). Os percentuais são um ponto de partida, não uma regra rígida.

## Como aplicar no seu salário

1. Anote quanto entra por mês, já descontados os impostos.
2. Calcule 50%, 30% e 20% desse valor — uma calculadora do celular resolve.
3. Compare com o que você gasta hoje em cada grupo e ajuste um grupo por vez.
4. Automatize os 20%: transfira para a reserva no dia em que o salário cai.

## Se 50% não cobre as necessidades

Aí o ajuste começa pelo essencial: renegociar contas fixas, trocar planos e cortar assinaturas paradas. O objetivo não é zerar os desejos de uma vez, e sim chegar perto da proporção aos poucos.

## Conclusão

Organizar o bolso não exige planilha complexa — exige um método simples e uma transferência automática. Comece pelos 20% e ajuste o resto no mês seguinte.`;

const titles: [string, number, string[], string?][] = [
  ["Reserva de emergência: quanto guardar e onde deixar o dinheiro em 2026", 0, ["Investimentos", "Planejamento"]],
  ["Agentes de IA no trabalho: o que já dá para automatizar hoje", 1, ["IA", "Produtividade"]],
  ["Sono profundo: 7 hábitos que a ciência confirma", 2, ["Sono", "Hábitos"]],
  ["Lisboa em 4 dias: roteiro sem pressa e com orçamento real", 3, ["Europa", "Roteiros"]],
  ["Tesouro Direto ou CDB? Uma comparação honesta", 0, ["Investimentos"]],
  ["Como escolher um notebook para estudar programação", 1, ["Hardware", "Guia de compra"]],
  ["Caminhar 30 minutos por dia muda mesmo alguma coisa?", 2, ["Exercício", "Hábitos"]],
  ["Milhas aéreas para iniciantes: o guia sem jargão", 3, ["Dicas", "Economia"]],
  // Posts de exemplo adicionados em 2026-12-09 (prévia sem banco): mente usa o
  // nicho Saúde e bolso usa Finanças, os nichos existentes mais próximos.
  // A publicação real é feita no /admin ou no Supabase — estes textos somem
  // sozinhos quando o banco estiver conectado.
  ["Ansiedade no fim do dia: um ritual de 10 minutos para desligar a cabeça", 2, ["Ansiedade", "Sono", "Hábitos"], bodyMente],
  ["Bolso em ordem: o método 50-30-20 para organizar o salário sem planilha complicada", 0, ["Planejamento", "Orçamento"], bodyBolso],
];

export const samplePosts: Post[] = titles.map(([title, ni, tags, customBody], i) => {
  const niche = sampleNiches[ni]!;
  // Os dois posts novos são datados de 2026-12-09; os demais mantêm as datas de outubro.
  const date = i >= 8 ? new Date(Date.UTC(2026, 11, 9, 12)).toISOString() : new Date(Date.UTC(2026, 9, 8 - i, 12)).toISOString();
  return {
    id: `p${i}`,
    niche_id: niche.id,
    title,
    slug: `exemplo-${i + 1}`,
    excerpt:
      "Um resumo curto e direto do que o leitor vai encontrar neste artigo, escrito para despertar a curiosidade.",
    content: customBody ?? body,
    meta_description: title,
    author_name: "Redação",
    status: "published",
    featured: i < 4,
    word_count: i >= 8 ? 900 : 1300,
    published_at: date,
    created_at: date,
    niche: { id: niche.id, name: niche.name, slug: niche.slug, color: niche.color },
    tags: tags.map(t),
  };
});

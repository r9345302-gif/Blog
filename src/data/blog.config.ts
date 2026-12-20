/**
 * Configuração editorial deste blog.
 *
 * É o ÚNICO lugar com o que é "da casa": nome, pitch, canais de compartilhamento,
 * textos de e-mail, contato e paginação. Para clonar o tema para outro blog, troque
 * este arquivo e os de `src/data/` (grupos, assuntos, tags) — nada de "finanças"
 * fica preso no código dos componentes.
 *
 * O que vem do banco (assuntos publicados, artigos, tags, autores) continua no banco:
 * aqui ficam só as decisões de apresentação.
 */
export const blogConfig = {
  /** Identificador interno; usado em chaves de armazenamento local. */
  id: "pauta",

  /** Frase curta que aparece no H1 da home (e no rodapé). */
  pitch: "Dinheiro, casa e mente — cada assunto no seu lugar",

  /** Uma frase de posicionamento (subtítulo do hero). */
  pitchLongo:
    "Finanças pessoais sem jargão: aluguel, dívida, família e cabeça tratados como partes do mesmo problema — o seu.",

  /** Frase da faixa de e-mail logo abaixo do hero (texto do MVP). */
  faixaEmail:
    "Artigos novos toda semana, escritos para a sua vida real — não para um manual genérico.",

  /** Selo discreto "em breve" em assuntos que ainda não têm artigo. Desligue se preferir. */
  mostrarSeloEmBreve: true,

  /** Itens por página nas listas (assunto, tag, arquivo, busca). */
  porPagina: 12,

  /**
   * Canal de contato. Enquanto o dono não definir um endereço, fica vazio e o link
   * "Contato" não aparece — melhor não ter link do que ter um link quebrado.
   * CONFIRMAR COM O DONO.
   */
  contato: {
    email: "pauta.blog.suporte@gmail.com",
  },

  /** Compartilhamento (Fase 2 usa esta lista na ordem). */
  compartilhar: {
    canais: ["nativo", "whatsapp", "copiar", "email", "telegram", "x"] as const,
    mensagem: 'Lembrei de você ao ler isto: "{titulo}" {url}',
    emailAssunto: "{titulo}",
  },

  /**
   * Inscrição por e-mail. `enviando` só vira true quando o provedor (Brevo) estiver
   * configurado: antes disso o site mostra o bloco com o aviso "em breve", em vez de
   * prometer um e-mail de confirmação que ninguém enviaria.
   */
  email: {
    enviando: false,
    remetente: "",
    microcopy: {
      home: "Receba os artigos novos no seu e-mail",
      artigo: "Gostou? Receba o próximo guia de {assunto} por e-mail",
      fimDoArtigo: "Quer ler o próximo? Avisamos por e-mail",
      assunto: "Novidades de {assunto} na sua caixa de entrada",
      assuntoVazio: "Avise-me quando sair o primeiro artigo sobre {assunto}",
      rodape: "Artigos novos, direto no seu e-mail",
    },
  },

  /** Resumo semanal (Fase 3): 0=domingo … 6=sábado. */
  resumo: {
    diaDaSemana: 4,
  },
} as const;

export type BlogConfig = typeof blogConfig;

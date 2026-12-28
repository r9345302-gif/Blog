/** Regras puras da contagem de visitas (testáveis sem navegador). */

const BOT_UA =
  /bot|crawler|spider|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp|telegrambot|slackbot|discordbot/i;

export function deveContarVisita(opts: {
  userAgent: string;
  naoContar: boolean;
  prerenderizando: boolean;
}): boolean {
  if (opts.naoContar || opts.prerenderizando) return false;
  if (BOT_UA.test(opts.userAgent)) return false;
  return true;
}

/** Acumula só o tempo com a aba visível; trocar de aba pausa, voltar retoma. */
export class TempoEngajado {
  private acumuladoMs = 0;
  private inicioVisivel: number | null = null;

  constructor(agora: number, visivel: boolean) {
    if (visivel) this.inicioVisivel = agora;
  }

  mudouVisibilidade(agora: number, visivel: boolean) {
    if (visivel && this.inicioVisivel == null) {
      this.inicioVisivel = agora;
    } else if (!visivel && this.inicioVisivel != null) {
      this.acumuladoMs += Math.max(0, agora - this.inicioVisivel);
      this.inicioVisivel = null;
    }
  }

  segundos(agora: number): number {
    const aberto = this.inicioVisivel == null ? 0 : Math.max(0, agora - this.inicioVisivel);
    return Math.round((this.acumuladoMs + aberto) / 1000);
  }
}

/** Média ponderada por visitas (a média de médias por post distorce nichos). */
export function mediaPonderada(
  itens: { views: number; avg_seconds: number | null }[],
): number | null {
  let soma = 0;
  let peso = 0;
  for (const i of itens) {
    if (!i.avg_seconds || i.views <= 0) continue;
    soma += Number(i.avg_seconds) * Number(i.views);
    peso += Number(i.views);
  }
  return peso ? soma / peso : null;
}

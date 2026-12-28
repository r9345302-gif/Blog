/**
 * Cadência de publicação do robô: 2 artigos por dia, um em cada janela
 * (9h e 15h no fuso configurado do site). Módulo puro, sem imports, para
 * ser compartilhado por scripts/generate.ts e pela Saúde do robô no admin:
 * os dois precisam enxergar exatamente a mesma regra.
 *
 * Regras:
 * - no máximo 1 artigo por janela e 2 por dia (dia no fuso do site);
 * - publicação manual pelo admin conta no total do dia e ocupa a janela em
 *   que caiu, mas nunca é bloqueada por esta trava (ela só vale para o robô);
 * - janela perdida não vira compensação: se o dia já tem 2, o próximo só
 *   sai na janela das 9h do dia seguinte, mesmo que uma janela tenha ficado
 *   vazia.
 */

export const CADENCE_HOURS = [9, 15] as const;
export const CADENCE_MAX_PER_DAY = 2;

export type CadenceBlock =
  | "fora-da-janela"
  | "aguardando-horario-variavel"
  | "janela-usada"
  | "teto-do-dia";

export interface CadenceState {
  timezone: string;
  /** Artigos publicados hoje (dia no fuso do site), incluindo manuais. */
  publishedToday: number;
  /** Janela atual (9 ou 15) ou null antes das 9h. */
  currentWindow: number | null;
  /** true quando o robô pode publicar agora. */
  canPublish: boolean;
  /** Motivo do bloqueio, quando canPublish é false. */
  block: CadenceBlock | null;
  /** Início da janela atual/aberta, quando há uma. */
  windowStartedAt: string | null;
  /** Próxima janela em que o robô poderá publicar (ISO). */
  nextWindowAt: string;
  /** Hora local da próxima janela (9 ou 15). */
  nextWindowHour: number;
  /** Minuto-alvo variável da janela atual/próxima (3–47), determinístico por dia+janela. */
  targetMinute: number;
}

/**
 * Minuto-alvo da janela: varia dia a dia e entre janelas (3–47), de forma
 * determinística (mesmo dia+janela = mesmo alvo em qualquer rodada, sem
 * estado no banco), para o blog não publicar sempre no mesmo minuto —
 * padrão de automação visível para buscadores e leitores. Nunca antes da
 * abertura da janela e nunca tarde a ponto de arriscar perdê-la: mesmo com
 * geração de ~5 min e uma retentativa, sobra janela de sobra.
 */
export function cadenceTargetMinute(year: number, month: number, day: number, hour: number): number {
  let h = (year * 372 + month * 31 + day) * 2654435761 + hour * 40503;
  h ^= h >> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >> 15;
  return 3 + (Math.abs(h) % 45); // 3..47
}

/** Fuso válido (nome IANA); qualquer coisa inválida ou vazia vira America/Sao_Paulo. */
export function cadenceTimeZone(tz?: string | null): string {
  const t = (tz ?? "").trim();
  if (!t) return "America/Sao_Paulo";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: t });
    return t;
  } catch {
    return "America/Sao_Paulo";
  }
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localParts(date: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** Diferença (ms) entre a hora local do fuso e o UTC em um instante. */
function tzOffsetMs(date: Date, timeZone: string): number {
  const p = localParts(date, timeZone);
  return (
    Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) -
    Math.floor(date.getTime() / 1000) * 1000
  );
}

/** Instante UTC correspondente a uma hora de parede (dia local + hora) no fuso. */
function wallToUtc(year: number, month: number, day: number, hour: number, timeZone: string, minute = 0): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute, 0);
  let ts = wall - tzOffsetMs(new Date(wall), timeZone);
  ts = wall - tzOffsetMs(new Date(ts), timeZone); // 2ª passada: horário de verão
  return new Date(ts);
}

/** Início do dia local (00h no fuso) como instante UTC. */
export function startOfLocalDay(now: Date, timeZone?: string | null): Date {
  const tz = cadenceTimeZone(timeZone);
  const p = localParts(now, tz);
  return wallToUtc(p.year, p.month, p.day, 0, tz);
}

function sameLocalDay(a: LocalParts, b: LocalParts): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/**
 * Avalia a cadência em `now` a partir dos instantes de publicação de hoje
 * (published_at de todos os posts publicados, incluindo manuais).
 */
export function evaluateCadence(
  now: Date,
  publishedAts: readonly (string | Date | null | undefined)[],
  timeZone?: string | null,
): CadenceState {
  const tz = cadenceTimeZone(timeZone);
  const today = localParts(now, tz);
  const todays = publishedAts
    .map((v) => (v ? new Date(v) : null))
    .filter((d): d is Date => !!d && !Number.isNaN(d.getTime()))
    .map((d) => localParts(d, tz))
    .filter((p) => sameLocalDay(p, today));
  const publishedToday = todays.length;

  const [first, second] = CADENCE_HOURS;
  const currentWindow = today.hour >= second ? second : today.hour >= first ? first : null;
  const windowUsed =
    currentWindow != null &&
    todays.some((p) =>
      currentWindow === first ? p.hour >= first && p.hour < second : p.hour >= second,
    );

  const atHour = (dayOffset: number, hour: number) =>
    wallToUtc(today.year, today.month, today.day + dayOffset, hour, tz);

  const targetMinute =
    currentWindow != null
      ? cadenceTargetMinute(today.year, today.month, today.day, currentWindow)
      : cadenceTargetMinute(today.year, today.month, today.day, first);
  const beforeTarget =
    currentWindow != null &&
    !windowUsed &&
    today.hour === currentWindow &&
    today.minute < targetMinute;

  let block: CadenceBlock | null = null;
  if (publishedToday >= CADENCE_MAX_PER_DAY) block = "teto-do-dia";
  else if (currentWindow == null) block = "fora-da-janela";
  else if (windowUsed) block = "janela-usada";
  else if (beforeTarget) block = "aguardando-horario-variavel";

  const canPublish = block == null;
  let nextWindowAt: Date;
  let nextWindowHour: number;
  if (canPublish) {
    nextWindowAt = wallToUtc(today.year, today.month, today.day, currentWindow!, tz, targetMinute);
    nextWindowHour = currentWindow!;
  } else if (block === "aguardando-horario-variavel") {
    nextWindowAt = wallToUtc(today.year, today.month, today.day, currentWindow!, tz, targetMinute);
    nextWindowHour = currentWindow!;
  } else if (block === "fora-da-janela") {
    nextWindowAt = wallToUtc(today.year, today.month, today.day, first, tz, targetMinute);
    nextWindowHour = first;
  } else if (block === "janela-usada" && currentWindow === first) {
    nextWindowAt = wallToUtc(
      today.year, today.month, today.day, second, tz,
      cadenceTargetMinute(today.year, today.month, today.day, second),
    );
    nextWindowHour = second;
  } else {
    const amanha = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
    nextWindowAt = wallToUtc(
      amanha.getUTCFullYear(), amanha.getUTCMonth() + 1, amanha.getUTCDate(), first, tz,
      cadenceTargetMinute(amanha.getUTCFullYear(), amanha.getUTCMonth() + 1, amanha.getUTCDate(), first),
    );
    nextWindowHour = first;
  }

  return {
    timezone: tz,
    publishedToday,
    currentWindow,
    canPublish,
    block,
    windowStartedAt: currentWindow != null ? atHour(0, currentWindow).toISOString() : null,
    nextWindowAt: nextWindowAt.toISOString(),
    nextWindowHour,
    targetMinute,
  };
}

/**
 * Segundos que a rodada do workflow deve dormir antes de despachar a
 * próxima (heartbeat auto-perpétuo dentro do GitHub, sem depender do
 * `schedule`, que é best-effort e descarta a maioria dos horários).
 *
 * - Janela livre e nada publicado nesta rodada: tenta de novo em 5 min
 *   (falha/quota/pendente não espera a próxima janela).
 * - Fora da janela, janela usada, teto do dia ou acabou de publicar:
 *   dorme até a próxima janela, com teto de 10 min por rodada — a
 *   corrente acorda, confere e dorme de novo, sem estourar o timeout
 *   do job nem segurar o runner por horas.
 */
export const HEARTBEAT_MAX_SLEEP_SECONDS = 600;
export const HEARTBEAT_RETRY_SECONDS = 300;

export function heartbeatSleepSeconds(
  state: CadenceState,
  now: Date,
  publishedThisRun: boolean,
): number {
  if (state.canPublish && !publishedThisRun) return HEARTBEAT_RETRY_SECONDS;
  // Publicou na janela das 9h: próxima é 15h (+6h do início desta);
  // na das 15h: amanhã 9h (+18h). Fora da janela, nextWindowAt já é a
  // próxima abertura. O teto de 10 min torna qualquer aproximação
  // irrelevante longe da janela; perto dela, o valor é exato.
  const target = publishedThisRun
    ? new Date(state.nextWindowAt).getTime() +
      (state.currentWindow === CADENCE_HOURS[0] ? 6 : 18) * 3_600_000
    : new Date(state.nextWindowAt).getTime();
  const seconds = Math.ceil((target - now.getTime()) / 1000) + 2; // acorda logo depois da abertura
  return Math.min(HEARTBEAT_MAX_SLEEP_SECONDS, Math.max(30, seconds));
}

/**
 * Reserva real da janela para o cluster aprovado (defeito de 27/12/2026):
 * o conserto de 26/12 caía para um tema livre NA MESMA RODADA em que o
 * item do cluster não publicava — o substituto fechava a janela, o item
 * voltava na janela seguinte, falhava de novo e o cluster nunca avançava
 * (27/12 fechou 2/2 fora do cluster; salário mínimo/MEI/IR seguem fora).
 * Agora o preenchimento com tema livre só entra quando a reserva já teve
 * chance real nesta janela: 90 min de janela aberta ou 4 tentativas de
 * cluster registradas nela — ou na hora, se o motivo é cota/sem chave/
 * nicho aguardando, porque esperar não muda esses desfechos. Antes disso
 * a rodada tenta cluster/pendente e o heartbeat volta em ~5 min.
 */
export const RESERVA_CLUSTER_MINUTOS = 90;
export const RESERVA_CLUSTER_TENTATIVAS = 4;
export function podePreencherJanela(opcoes: {
  windowStartedAt: string | null;
  now: Date;
  tentativasClusterNaJanela: number;
  motivos: readonly string[];
}): boolean {
  const idadeMin = opcoes.windowStartedAt
    ? (opcoes.now.getTime() - new Date(opcoes.windowStartedAt).getTime()) / 60_000
    : 0;
  if (idadeMin >= RESERVA_CLUSTER_MINUTOS) return true;
  if (opcoes.tentativasClusterNaJanela >= RESERVA_CLUSTER_TENTATIVAS) return true;
  return opcoes.motivos.some((m) =>
    /limite de uso do Gemini|sem chave do Gemini|aguardando (?:cota|a hora)|nicho do item não encontrado/i.test(m),
  );
}

/** Texto curto do estado, para log e Saúde do robô. */
export function describeCadence(state: CadenceState): string {
  const hora = `${state.nextWindowHour}h`;
  if (state.canPublish)
    return `janela das ${state.currentWindow}h livre (${state.publishedToday}/${CADENCE_MAX_PER_DAY} hoje)`;
  if (state.block === "teto-do-dia")
    return `teto do dia atingido (${state.publishedToday}/${CADENCE_MAX_PER_DAY} hoje); próxima janela amanhã às ${hora}`;
  if (state.block === "aguardando-horario-variavel")
    return `janela das ${state.currentWindow}h aberta; horário variável de hoje ${state.currentWindow}h${String(state.targetMinute).padStart(2, "0")} (${state.publishedToday}/${CADENCE_MAX_PER_DAY} hoje)`;
  if (state.block === "janela-usada")
    return `janela das ${state.currentWindow}h já usada (${state.publishedToday}/${CADENCE_MAX_PER_DAY} hoje); próxima janela às ${hora}`;
  return `fora da janela (${state.publishedToday}/${CADENCE_MAX_PER_DAY} hoje); próxima janela às ${hora}`;
}

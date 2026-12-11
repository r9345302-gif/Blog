import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { chamadaEntrada, type EntradaHero } from "@/lib/hero-entradas";
import { blogConfig } from "@/data/blog.config";
import { withBase } from "@/lib/utils";

/**
 * Head da home no formato editorial (MVP aprovado, formato maior pedido pelo
 * dono): texto e botões em cima, ilustração GRANDE em largura quase total
 * logo abaixo — sobre fundo escuro com canto inferior arredondado (28px),
 * H1 com no máximo 52px (ainda menor que o "pauta." de 64px) e, na base,
 * "Comece por aqui" com os cartões de entrada.
 *
 * PADRÃO DA HEAD (pedido do dono, com a captura): a base da ilustração tem
 * um degradê escuro forte (de transparente para o fundo escuro da head) e
 * a seção "Comece por aqui" sobe com margem negativa sobre esse degradê,
 * ficando um pouco em cima da imagem — uma camada sobre a outra, dando
 * textura à transição entre o hero e o resto da página. Nenhum crédito
 * visível sobre a imagem: sem legenda de capa/foto no hero (o alt continua,
 * só não é exibido na tela).
 *
 * CORTE FULL-BLEED (pedido do dono, com a captura): a ilustração vai de um
 * canto ao outro da tela — sai do container max-w-7xl, ocupa 100% da
 * largura sem cantos arredondados e sem margem lateral, com object-cover
 * em corte panorâmico (altura fixa por breakpoint). O charme é esse corte:
 * estante à esquerda, janela com a cidade à noite no centro e o casal à
 * direita, como na captura. Texto e botões continuam dentro do container
 * centralizado, com os espaçamentos laterais aprovados.
 *
 * Imagem: a ilustração do hero da home do MVP — um casal em casa, à noite,
 * organizando as contas à mesa (public/hero-home.webp). Sem crédito visível
 * sobre ela.
 *
 * POR QUE O FALLBACK NÃO É SÓ onError: o <img> do hero é pré-renderizado
 * (o site é estático) e carrega com prioridade alta, então ele pode dar 404
 * ANTES de o React hidratar e anexar o onError — nesse caso o erro já passou
 * e o handler nunca dispara, e o navegador deixa o retângulo preto com o
 * ícone de imagem quebrada. Foi exatamente o que aconteceu no ar com o
 * a801493: o onError existia no código, mas não salvou a imagem.
 *
 * Por isso a fonte inicial é SEMPRE a foto do Pexels (que existe), e a
 * ilustração só entra depois de um teste de carga em segundo plano
 * (new Image() em useEffect): se hero-home.webp carregar, trocamos para
 * ela; se falhar, ficamos no Pexels. O onError continua como segunda rede
 * de segurança, junto com uma checagem de imagem já falhada no ref — mas
 * nenhum dos dois é mais o único caminho.
 */
const HERO_HOME = withBase("hero-home.webp");
const pexelsUrl = (w: number) =>
  `https://images.pexels.com/photos/5638815/pexels-photo-5638815.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
const PEXELS_FALLBACK = pexelsUrl(1600);
const PEXELS_SRCSET = `${pexelsUrl(1200)} 1200w, ${pexelsUrl(1600)} 1600w, ${pexelsUrl(2000)} 2000w, ${pexelsUrl(2400)} 2400w`;

export function HomeHero({
  pitch,
  grupos,
  entradas,
}: {
  /** H1 da home (config). */
  pitch: string;
  /** Nomes dos grupos, do arquivo de dados (ex.: ["Casa", "Mente", "Bolso"]). */
  grupos: string[];
  /** Portas de entrada para os assuntos (até três). */
  entradas: EntradaHero[];
}) {
  // Com três assuntos o cartão "Todos os assuntos" não entra (o link acima já leva lá).
  const comTodos = entradas.length < 3;
  const colunas = Math.min(3, entradas.length + (comTodos ? 1 : 0));
  const [antes, depois] = pitch.includes("cada assunto")
    ? pitch.split("cada assunto")
    : [pitch, ""];
  // Fonte inicial SEMPRE o Pexels (existe): a ilustração só entra depois
  // de provar que carrega (useEffect abaixo). Assim o hero nunca nasce
  // quebrado, mesmo que hero-home.webp ainda não esteja no ar.
  const [fotoSrc, setFotoSrc] = useState(PEXELS_FALLBACK);
  const fotoAlt =
    fotoSrc === HERO_HOME
      ? "Ilustração de um casal em casa, à noite, organizando as contas à mesa"
      : "Mesa posta em casa ao anoitecer — foto de Askar Abayev no Pexels";
  // Se hero-home.webp já estiver no ar, troca para a ilustração; se der
  // 404, fica no Pexels. O teste roda em segundo plano, sem tocar no <img>.
  useEffect(() => {
    let cancelado = false;
    const prova = new Image();
    prova.onload = () => {
      if (!cancelado) setFotoSrc(HERO_HOME);
    };
    prova.onerror = () => {
      /* hero-home.webp ausente: fica no Pexels, sem imagem quebrada */
    };
    prova.src = HERO_HOME;
    return () => {
      cancelado = true;
    };
  }, []);
  // Rede extra: se o <img> já chegou falhado na montagem (erro antes da
  // hidratação), volta para o Pexels na hora.
  const aoMontarImg = (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth === 0) {
      setFotoSrc((atual) => (atual === PEXELS_FALLBACK ? atual : PEXELS_FALLBACK));
    }
  };

  return (
    <section
      aria-labelledby="home-hero"
      className="w-full overflow-hidden rounded-b-[28px] bg-ink text-ink-foreground"
    >
      <div className="site-gutter mx-auto max-w-7xl pb-10 pt-14 md:pt-16">
        <div className="max-w-4xl">
          {grupos.length > 0 && (
            <p className="text-sm font-extrabold uppercase tracking-[0.22em] text-primary-bright">
              {grupos.join(" · ")}
            </p>
          )}
          <h1
            id="home-hero"
            className="mt-4 text-[clamp(2.4rem,5vw,3.25rem)] font-black leading-[1.04] tracking-tight"
          >
            {antes}
            {depois !== "" && (
              <>
                <span className="text-primary-bright">cada assunto</span>
                {depois}
              </>
            )}
          </h1>
          <p className="mt-5 max-w-[48rem] font-serif text-[clamp(1.2rem,2vw,1.5rem)] leading-[1.5] text-ink-foreground/85">
            {blogConfig.pitchLongo}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/assuntos"
              className="inline-flex min-h-[52px] items-center whitespace-nowrap rounded-full bg-primary px-7 text-base font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Ver os assuntos
            </Link>
            <Link
              to="/arquivo"
              className="inline-flex min-h-[52px] items-center whitespace-nowrap rounded-full border border-ink-foreground/40 px-7 text-base font-bold text-ink-foreground transition hover:border-primary hover:text-primary-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Últimos artigos
            </Link>
          </div>
        </div>
      </div>

      {/* Ilustração full-bleed, de um canto ao outro da tela, como na
          captura: fora do container, sem cantos arredondados e sem margem
          lateral, com corte panorâmico (object-cover, altura por
          breakpoint). A lógica de fonte inicial (Pexels) + probe para
          hero-home.webp continua igual — só mudou o corte. */}
      <div className="relative w-full overflow-hidden">
        <img
          ref={aoMontarImg}
          src={fotoSrc}
          srcSet={fotoSrc === PEXELS_FALLBACK ? PEXELS_SRCSET : undefined}
          sizes={fotoSrc === PEXELS_FALLBACK ? "100vw" : undefined}
          onError={() => {
            setFotoSrc((atual) => (atual === PEXELS_FALLBACK ? atual : PEXELS_FALLBACK));
          }}
          alt={fotoAlt}
          width={1920}
          height={1280}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-[300px] w-full object-cover object-center sm:h-[400px] lg:h-[520px] xl:h-[600px]"
        />
        <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-ink via-ink/70 to-transparent" />
      </div>

      {/* "Comece por aqui" sobreposto à base da imagem: margem negativa
          sobre o degradê, para a seção ficar um pouco em cima do hero e
          dar a textura de camada da captura. Os cartões têm fundo sólido
          (bg-ink) para o texto continuar legível sobre a imagem nos dois
          temas — nada de fundo translúcido sobre a ilustração. */}
      <div className="site-gutter relative z-10 mx-auto -mt-16 max-w-7xl pb-12 sm:-mt-20 lg:-mt-24">
        {entradas.length > 0 && (
          <div className="border-t border-ink-foreground/30 pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-[13px] font-extrabold uppercase tracking-[0.2em] text-ink-muted">
                Comece por aqui
              </h2>
              {!comTodos && (
                <Link
                  to="/assuntos"
                  className="text-xs font-bold text-primary-bright underline decoration-2 underline-offset-4 hover:text-ink-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Todos os assuntos →
                </Link>
              )}
            </div>

            <ul
              className={`mt-4 grid gap-4 ${
                colunas === 3 ? "sm:grid-cols-3" : colunas === 2 ? "sm:grid-cols-2" : ""
              }`}
            >
              {entradas.map((e) => (
                <li key={e.slug}>
                  <Link
                    to="/nicho/$slug"
                    params={{ slug: e.slug }}
                    className="group flex h-full flex-col rounded-[18px] border border-ink-foreground/10 bg-ink p-6 shadow-lg transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-[0.16em] text-primary-bright">
                      {e.grupo}
                      {e.emBreve && (
                        <span className="border border-ink-foreground/50 px-1 py-0.5 text-[9px] tracking-[0.14em] text-ink-foreground/85">
                          em breve
                        </span>
                      )}
                    </span>
                    <span className="mt-2 font-serif text-[21px] font-semibold leading-snug group-hover:text-primary-bright">
                      {e.titulo}
                    </span>
                    <span className="mt-1.5 line-clamp-2 text-[15px] leading-snug text-ink-muted">
                      {e.texto}
                    </span>
                    <span className="mt-3 text-sm font-bold text-primary-bright">
                      {chamadaEntrada(e)} →
                    </span>
                  </Link>
                </li>
              ))}

              {comTodos && (
                <li>
                  <Link
                    to="/assuntos"
                    className="group flex h-full flex-col justify-between rounded-[18px] border border-dashed border-ink-foreground/50 bg-ink p-6 shadow-lg transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-muted">
                      O blog inteiro
                    </span>
                    <span className="mt-2 font-serif text-[21px] font-semibold leading-snug group-hover:text-primary-bright">
                      Todos os assuntos
                    </span>
                    <span className="mt-1.5 line-clamp-2 text-[15px] leading-snug text-ink-muted">
                      Do aluguel à saída das dívidas: veja tudo o que já está no ar e o que vem por
                      aí.
                    </span>
                    <span className="mt-3 text-xs font-bold text-primary-bright">Explorar →</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

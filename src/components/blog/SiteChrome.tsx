import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Facebook, Instagram, Menu, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { settingsQuery } from "@/lib/api";
import { blogConfig } from "@/data/blog.config";
import { useSalvos } from "@/lib/salvos";
import { GUIA_DESTAQUE_SLUG, btnPrimary } from "./Reading";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Header reorganizada na disposição pedida pelo Robert (referência:
 * organização de elementos de um jornal digital, só a disposição — nenhuma
 * função nova): navegação de seções no topo, agrupada e centralizada com
 * respiro entre os itens (sem divisórias); linha principal com data por
 * extenso à esquerda, "pauta."
 * centralizado e maior que qualquer título, e tema + busca agrupados à
 * direita; abaixo, controle segmentado centralizado (Ler · Comece por aqui
 * · Salvos com contador). Sem botão de assinar e sem captura de e-mail — a
 * conversão aqui é o próximo artigo.
 */

/** Somente contas prontas e confirmadas (02/01/2027). Pinterest, X e
 * TikTok entram aqui quando as contas existirem — nunca URL inventada. */
export const REDES_SOCIAIS = [
  {
    rotulo: "Instagram do Pauta (@pautablogbr)",
    href: "https://www.instagram.com/pautablogbr/",
    Icone: Instagram,
  },
  {
    rotulo: "Facebook do Pauta",
    href: "https://www.facebook.com/pautablog/",
    Icone: Facebook,
  },
] as const;

function RedesSociais({ variante }: { variante: "header" | "rodape" }) {
  return (
    <nav
      aria-label="Redes sociais do Pauta"
      className={variante === "header" ? "flex items-center gap-1 max-[1100px]:hidden" : "mt-5 flex items-center gap-2"}
    >
      {REDES_SOCIAIS.map(({ rotulo, href, Icone }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={rotulo}
          title={rotulo}
          className={
            variante === "header"
              ? "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-surface-2 hover:text-orange-text"
              : "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.18] text-dark-card-ink transition hover:border-orange-text hover:text-orange-text"
          }
        >
          <Icone className="h-5 w-5" aria-hidden />
        </a>
      ))}
    </nav>
  );
}

function ContadorSalvos() {
  const salvos = useSalvos();
  if (salvos.length === 0) return null;
  return (
    <span className="ml-1.5 rounded-full bg-primary-btn px-2 py-[2px] text-[12.5px] font-extrabold leading-[1.4] text-white">
      {salvos.length}
    </span>
  );
}

/**
 * Controle segmentado centralizado abaixo do masthead, reaproveitando
 * destinos que já existiam: Ler (início), Comece por aqui (/comecar) e
 * Salvos (/comecar#salvos, com contador). O ativo segue a rota atual;
 * fora de /comecar, o ativo é "Ler" (a leitura é o modo padrão do site).
 */
function SegmentadoLeitura({ rotaAtual, hash }: { rotaAtual: string; hash: string }) {
  const salvos = useSalvos();
  const ativo: "ler" | "comecar" | "salvos" =
    rotaAtual === "/comecar" ? (hash === "#salvos" ? "salvos" : "comecar") : "ler";
  const item = (id: typeof ativo) =>
    `inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 py-0 text-[12.5px] font-extrabold uppercase leading-none tracking-[0.07em] transition max-[420px]:px-3 max-[420px]:text-[11px] max-[420px]:tracking-[0.03em] ${
      ativo === id
        ? "bg-foreground text-background"
        : "text-muted-foreground hover:text-orange-text"
    }`;
  return (
    <nav aria-label="Modos de leitura" className="flex w-full justify-center px-4 pb-6 pt-4">
      <div className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-border/70 bg-surface-2/80 p-1">
        <Link to="/" aria-current={ativo === "ler" ? "page" : undefined} className={item("ler")}>
          Ler
        </Link>
        <Link
          to="/comecar"
          aria-current={ativo === "comecar" ? "page" : undefined}
          className={item("comecar")}
        >
          Comece por aqui
        </Link>
        <Link
          to="/comecar"
          hash="salvos"
          aria-current={ativo === "salvos" ? "page" : undefined}
          aria-label={
            salvos.length ? `Salvos para ler depois, ${salvos.length}` : "Salvos para ler depois"
          }
          className={item("salvos")}
        >
          <Bookmark className="h-[15px] w-[15px] shrink-0 max-[420px]:hidden" aria-hidden />
          Salvos
          <ContadorSalvos />
        </Link>
      </div>
    </nav>
  );
}

const SUGESTOES_BUSCA = ["dívidas", "reserva", "TDAH", "primeiro salário"];

/** Gaveta de busca v2 (aprovada 28/12): extensão da header — mesmo fundo e
 * filete, rótulo no eyebrow do site, campo 44px/16px com borda fina e chips
 * no material do segmentado, alinhados à esquerda. Bloco no fluxo abaixo do
 * segmentado: abrir empurra o conteúdo, nunca sobrepõe nem desloca a header. */
function BuscaDrawer({ aberto, onClose }: { aberto: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (aberto) inputRef.current?.focus();
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [aberto, onClose]);

  if (!aberto) return null;

  function buscar(valor: string) {
    navigate({ to: "/arquivo", search: { q: valor } });
    onClose();
  }

  return (
    <div id="gaveta-busca" className="border-t border-border bg-background">
      <div className="site-gutter mx-auto max-w-7xl pb-[26px] pt-[22px]">
        <form
          role="search"
          className="mx-auto max-w-[580px]"
          onSubmit={(e) => {
            e.preventDefault();
            buscar(q);
          }}
        >
          <label
            htmlFor="busca-gaveta"
            className="mb-2.5 block text-xs font-extrabold uppercase tracking-[0.12em] text-orange-text"
          >
            Buscar no Pauta
          </label>
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              id="busca-gaveta"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ex.: dívidas, primeiro salário, TDAH…"
              autoComplete="off"
              type="search"
              className="search-drawer-input min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-foreground placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              className="search-drawer-button shrink-0 rounded-full bg-primary-btn px-5 font-bold text-white transition hover:bg-primary-btn-hover"
            >
              Buscar
            </button>
          </div>
          <p className="mx-0.5 mb-0 mt-2.5 text-[13.5px] text-muted-foreground">
            A busca filtra os artigos publicados por título, assunto e resumo. Ou comece por uma
            destas:
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {SUGESTOES_BUSCA.map((termo) => (
              <button
                key={termo}
                type="button"
                onClick={() => buscar(termo)}
                className="min-h-[44px] whitespace-nowrap rounded-full border border-border/70 bg-surface-2/80 px-[18px] py-2.5 text-[13.5px] font-semibold text-muted-foreground transition hover:text-orange-text"
              >
                {termo}
              </button>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
}

const NAV: { rotulo: string; to: string; hash?: string }[] = [
  { rotulo: "Início", to: "/" },
  { rotulo: "Casa", to: "/assuntos", hash: "grupo-casa" },
  { rotulo: "Mente", to: "/assuntos", hash: "grupo-mente" },
  { rotulo: "Bolso", to: "/assuntos", hash: "grupo-bolso" },
  { rotulo: "Comece por aqui", to: "/comecar" },
  { rotulo: "Assuntos", to: "/assuntos" },
  { rotulo: "Artigos", to: "/arquivo" },
  { rotulo: "Sobre", to: "/sobre" },
];

export function SiteHeader() {
  const { data: settings } = useQuery(settingsQuery());
  const [aberto, setAberto] = useState(false);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const painelRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const buscaRef = useRef<HTMLButtonElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const hash = useRouterState({ select: (s) => s.location.hash });
  const nome = settings?.site_name ?? "Pauta";

  const [dataHoje, setDataHoje] = useState("Finanças pessoais, sem jargão");
  useEffect(() => {
    const texto = new Date().toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    });
    setDataHoje(texto);
  }, []);

  useEffect(() => {
    setAberto(false);
    setBuscaAberta(false);
  }, [pathname]);

  // Esc fecha o menu mobile, e o Tab fica preso dentro do painel enquanto aberto.
  useEffect(() => {
    if (!aberto) return;
    const painel = painelRef.current;
    if (!painel) return;
    const focaveis = () =>
      Array.from(
        painel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
    focaveis()[0]?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setAberto(false);
        botaoRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      const lista = focaveis();
      if (!lista.length) return;
      const primeiro = lista[0];
      const ultimo = lista[lista.length - 1];
      if (!primeiro || !ultimo) return;
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [aberto]);

  const rotaAtual = pathname.replace(/\/$/, "") || "/";
  const navAtivo = (to: string, hash?: string) => {
    if (hash) return false;
    if (to === "/") return rotaAtual === "/";
    return rotaAtual === to || rotaAtual.startsWith(`${to}/`);
  };

  return (
    <header className="bg-background">
      {/* Linha superior: navegação de seções agrupada e centralizada, com
          respiro generoso entre os itens e um filete fino embaixo — sem
          divisórias verticais, para não virar caixinhas. No celular a
          linha rola na horizontal, sem empurrar a página. */}
      <nav aria-label="Menu principal">
        <div className="site-gutter mx-auto w-full max-w-7xl max-[760px]:px-0">
          <ul className="m-0 flex list-none items-center justify-center gap-x-[clamp(20px,3.2vw,38px)] overflow-x-auto border-b border-border/80 p-0 max-[760px]:justify-start max-[760px]:gap-x-7 max-[760px]:px-7">
            {NAV.map((item) => (
              <li key={item.rotulo} className="flex shrink-0 items-center">
                <Link
                  to={item.to}
                  {...(item.hash ? { hash: item.hash } : {})}
                  aria-current={navAtivo(item.to, item.hash) ? "page" : undefined}
                  className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap px-0.5 py-2 text-[13.5px] tracking-[0.02em] transition-colors hover:text-orange-text ${
                    navAtivo(item.to, item.hash)
                      ? "font-extrabold text-orange-text after:absolute after:bottom-[7px] after:left-1/2 after:h-[3px] after:w-[18px] after:-translate-x-1/2 after:rounded-full after:bg-primary after:content-['']"
                      : "font-semibold text-muted-foreground"
                  }`}
                >
                  {item.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Linha principal: data por extenso à esquerda, "pauta." com o lema
          discreto abaixo e tema + busca agrupados à direita. O bloco
          central é absoluto em left-1/2 do container (que é mx-auto), então
          o eixo do logotipo é o meio exato da tela e nunca é empurrado pela
          largura da data nem dos ícones — a grade 1fr/auto/1fr anterior
          deixava o conteúdo das colunas laterais deslocar o centro. No
          celular a data some, a busca vai para a esquerda e o menu para a
          direita, com o logotipo centralizado do mesmo jeito. */}
      <div className="site-gutter relative mx-auto flex min-h-[128px] w-full max-w-7xl items-center justify-between max-[760px]:min-h-[76px]">
        <p
          title={dataHoje}
          className="m-0 min-w-0 max-w-[320px] truncate pr-4 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted-foreground max-[1100px]:max-w-[190px] max-[980px]:max-w-[120px] max-[760px]:hidden"
        >
          {dataHoje}
        </p>
        <button
          type="button"
          ref={buscaRef}
          onClick={() => {
            setAberto(false);
            setBuscaAberta((v) => !v);
          }}
          aria-expanded={buscaAberta}
          aria-controls="gaveta-busca"
          aria-label={buscaAberta ? "Fechar busca" : "Buscar artigos"}
          className="z-[2] hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition hover:bg-surface-2 hover:text-orange-text max-[760px]:inline-flex"
        >
          <Search className="h-5 w-5" aria-hidden />
        </button>

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <Link
            to="/"
            aria-label={`${nome} — ir para o início`}
            className="inline-block whitespace-nowrap px-2 py-1"
          >
            <span className="masthead-logo font-black leading-none tracking-[-0.04em] text-foreground">
              {nome.toLowerCase()}
              <span className="text-orange-text">.</span>
            </span>
          </Link>
          <p className="m-0 mt-2 whitespace-nowrap font-serif text-[15.5px] italic text-foreground/85 max-[760px]:hidden dark:text-muted-foreground">
            {blogConfig.pitch}
          </p>
        </div>

        <div className="z-[2] flex items-center justify-end gap-2.5">
          <RedesSociais variante="header" />
          <span className="max-[760px]:hidden">
            <ThemeToggle />
          </span>
          <button
            type="button"
            onClick={() => {
              setAberto(false);
              setBuscaAberta((v) => !v);
            }}
            aria-expanded={buscaAberta}
            aria-controls="gaveta-busca"
            aria-label={buscaAberta ? "Fechar busca" : "Buscar artigos"}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition hover:bg-surface-2 hover:text-orange-text max-[760px]:hidden"
          >
            <Search className="h-5 w-5" aria-hidden />
          </button>
          <button
            ref={botaoRef}
            type="button"
            onClick={() => {
              setBuscaAberta(false);
              setAberto((v) => !v);
            }}
            aria-expanded={aberto}
            aria-controls="menu-mobile"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition hover:bg-surface-2 hover:text-orange-text max-[760px]:inline-flex"
          >
            {aberto ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {/* Segmentado centralizado: Ler · Comece por aqui · Salvos. */}
      <SegmentadoLeitura rotaAtual={rotaAtual} hash={hash} />

      <BuscaDrawer
        aberto={buscaAberta}
        onClose={() => {
          setBuscaAberta(false);
          // Há um botão de busca no celular e outro no desktop; devolve o
          // foco ao que está visível.
          const visivel = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[aria-controls="gaveta-busca"]'),
          ).find((el) => el.offsetParent !== null);
          (visivel ?? buscaRef.current)?.focus();
        }}
      />

      {aberto && (
        <div
          id="menu-mobile"
          ref={painelRef}
          className="border-t border-border bg-card min-[761px]:hidden"
        >
          <div className="site-gutter mx-auto flex max-w-7xl flex-col gap-0.5 pb-5 pt-3.5">
            {(
              [
                ["Início", "/", undefined],
                ["Comece por aqui", "/comecar", undefined],
                ["Casa", "/assuntos", "grupo-casa"],
                ["Mente", "/assuntos", "grupo-mente"],
                ["Bolso", "/assuntos", "grupo-bolso"],
                ["Artigos", "/arquivo", undefined],
                ["Ferramentas", "/ferramentas", undefined],
                ["Assuntos", "/assuntos", undefined],
                ["Salvos para ler depois", "/comecar", "salvos"],
                ["Sobre", "/sobre", undefined],
              ] as const
            ).map(([rotulo, to, hash]) => (
              <Link
                key={rotulo}
                to={to}
                {...(hash ? { hash } : {})}
                onClick={() => setAberto(false)}
                className="flex min-h-[48px] items-center border-b border-border px-1.5 py-[13px] text-left text-[19px] font-bold text-foreground hover:text-orange-text"
              >
                {rotulo}
                {rotulo.startsWith("Salvos") && <ContadorSalvos />}
              </Link>
            ))}
            <ThemeToggle texto />
            <Link
              to="/post/$slug"
              params={{ slug: GUIA_DESTAQUE_SLUG }}
              onClick={() => setAberto(false)}
              className={`${btnPrimary} mt-4 w-full`}
            >
              Ler o guia em destaque
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { data: settings } = useQuery(settingsQuery());
  const nome = settings?.site_name ?? "Pauta";
  const linkRodape =
    "inline-flex min-h-[44px] items-center px-0.5 py-[9px] text-base font-semibold text-dark-card-ink no-underline hover:text-orange-text";
  return (
    <footer className="secao-abaixo mt-24 bg-dark-card text-dark-card-ink">
      <div className="site-gutter mx-auto max-w-7xl pb-11 pt-[60px]">
        <div className="grid gap-11 md:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Link
              to="/"
              className="text-[40px] font-black leading-none tracking-[-0.04em] text-dark-card-ink no-underline"
            >
              {nome.toLowerCase()}
              <span className="text-orange-text">.</span>
            </Link>
            <p className="m-0 mt-3.5 max-w-[340px] text-[15.5px] leading-[1.6] text-dark-card-muted">
              {blogConfig.pitch}. Guias práticos para ler agora, sem jargão e sem cadastro.
            </p>
            <RedesSociais variante="rodape" />
          </div>

          <nav aria-label="Navegue">
            <h3 className="mb-3.5 mt-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
              Navegue
            </h3>
            <div className="flex flex-col items-start">
              <Link to="/" className={linkRodape}>
                Início
              </Link>
              <Link to="/comecar" className={linkRodape}>
                Comece por aqui
              </Link>
              <Link to="/arquivo" className={linkRodape}>
                Todos os artigos
              </Link>
              <Link to="/assuntos" className={linkRodape}>
                Assuntos
              </Link>
              <Link to="/sobre" className={linkRodape}>
                Sobre nós
              </Link>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className={`${linkRodape} bg-transparent text-left`}
              >
                Voltar ao topo ↑
              </button>
            </div>
          </nav>

          <nav aria-label="Continue lendo">
            <h3 className="mb-3.5 mt-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-orange-text">
              Continue lendo
            </h3>
            <div className="flex flex-col items-start">
              <Link to="/post/$slug" params={{ slug: GUIA_DESTAQUE_SLUG }} className={linkRodape}>
                Guia em destaque
              </Link>
              <Link to="/assuntos" hash="grupo-casa" className={linkRodape}>
                Direto da Casa
              </Link>
              <Link to="/assuntos" hash="grupo-mente" className={linkRodape}>
                Direto da Mente
              </Link>
              <Link to="/assuntos" hash="grupo-bolso" className={linkRodape}>
                Direto do Bolso
              </Link>
              <Link to="/comecar" hash="salvos" className={linkRodape}>
                Meus salvos
                <ContadorSalvos />
              </Link>
            </div>
          </nav>
        </div>

        <div className="mt-12 flex flex-wrap justify-between gap-x-8 gap-y-2.5 border-t border-white/[0.16] pt-6 text-[13.5px] leading-[1.6] text-dark-card-muted">
          <p className="m-0 max-w-[640px]">
            Conteúdo educacional de finanças pessoais. Não substitui orientação financeira
            individual. Produzido com apoio de IA e revisão editorial.
          </p>
          <p className="m-0">
            © {new Date().getFullYear()} {nome} ·{" "}
            <Link
              to="/sobre"
              className="font-semibold text-dark-card-ink hover:text-orange-text"
            >
              Sobre
            </Link>{" "}
            ·{" "}
            <Link
              to="/ferramentas"
              className="font-semibold text-dark-card-ink hover:text-orange-text"
            >
              Ferramentas
            </Link>{" "}
            ·{" "}
            <Link
              to="/contato"
              className="font-semibold text-dark-card-ink hover:text-orange-text"
            >
              Contato
            </Link>{" "}
            ·{" "}
            <Link
              to="/privacidade"
              className="font-semibold text-dark-card-ink hover:text-orange-text"
            >
              Privacidade
            </Link>{" "}
            ·{" "}
            <Link
              to="/termos"
              className="font-semibold text-dark-card-ink hover:text-orange-text"
            >
              Termos
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

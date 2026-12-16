import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Menu, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { settingsQuery } from "@/lib/api";
import { blogConfig } from "@/data/blog.config";
import { useSalvos } from "@/lib/salvos";
import { GUIA_DESTAQUE_SLUG, btnPrimary } from "./Reading";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Header de jornal editorial do MVP de leitura: faixa fina com data e
 * atalhos, "pauta." centralizado e maior que qualquer título com o lema
 * logo abaixo, busca discreta em gaveta, tema claro/escuro e Salvos com
 * contador. Sem botão de assinar e sem captura de e-mail — a conversão
 * aqui é o próximo artigo.
 */

function ContadorSalvos() {
  const salvos = useSalvos();
  if (salvos.length === 0) return null;
  return (
    <span className="ml-1.5 rounded-full bg-primary-btn px-2 py-[2px] text-[12.5px] font-extrabold leading-[1.4] text-white">
      {salvos.length}
    </span>
  );
}

function BotaoSalvos() {
  const salvos = useSalvos();
  return (
    <Link
      to="/comecar"
      hash="salvos"
      aria-label={
        salvos.length ? `Salvos para ler depois, ${salvos.length}` : "Salvos para ler depois"
      }
      className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-foreground bg-transparent px-[18px] py-2.5 text-[15px] font-bold text-foreground transition hover:border-primary hover:text-orange-text"
    >
      <Bookmark className="h-[17px] w-[17px] shrink-0" aria-hidden />
      Salvos
      <ContadorSalvos />
    </Link>
  );
}

const SUGESTOES_BUSCA = ["dívidas", "reserva", "TDAH", "primeiro salário"];

/** Gaveta de busca do MVP: label visível, campo 44px/16px e sugestões em chips. */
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
    <div id="gaveta-busca" className="border-t border-border bg-surface-2">
      <div className="site-gutter mx-auto max-w-7xl pb-[26px] pt-[22px]">
        <form
          role="search"
          className="mx-auto max-w-[580px]"
          onSubmit={(e) => {
            e.preventDefault();
            buscar(q);
          }}
        >
          <label htmlFor="busca-gaveta" className="mb-2 block font-bold">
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
              className="search-drawer-input min-w-0 flex-1 rounded-full border-[1.5px] border-foreground bg-card px-4 text-foreground outline-none placeholder:text-muted-foreground"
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
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SUGESTOES_BUSCA.map((termo) => (
              <button
                key={termo}
                type="button"
                onClick={() => buscar(termo)}
                className="min-h-[44px] whitespace-nowrap rounded-full border-[1.5px] border-foreground bg-transparent px-[18px] py-2.5 text-[14.5px] font-bold text-foreground transition hover:border-primary hover:text-orange-text"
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
    setDataHoje(texto.charAt(0).toUpperCase() + texto.slice(1));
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
      {/* Faixa fina: data e atalhos de leitura. Some no celular, como no MVP. */}
      <div className="border-b border-border text-[13px] text-muted-foreground max-[760px]:hidden">
        <div className="site-gutter mx-auto flex max-w-7xl items-center justify-between gap-4 py-2">
          <span>{dataHoje}</span>
          <nav aria-label="Atalhos" className="flex flex-wrap items-center justify-end gap-1">
            <Link
              to="/comecar"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2.5 font-semibold hover:text-orange-text"
            >
              Comece por aqui
            </Link>
            <Link
              to="/comecar"
              hash="salvos"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2.5 font-semibold hover:text-orange-text"
            >
              Salvos
              <ContadorSalvos />
            </Link>
          </nav>
        </div>
      </div>

      {/* Masthead: busca | pauta. centralizado + lema | tema + Salvos. */}
      <div className="site-gutter relative mx-auto flex min-h-[142px] max-w-7xl items-center justify-between pb-[18px] pt-6 max-[760px]:min-h-[76px] max-[760px]:pb-2.5 max-[760px]:pt-4">
        <div className="z-[2] flex justify-start">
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
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary hover:text-orange-text"
          >
            <Search className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <Link
          to="/"
          aria-label={`${nome} — ir para o início`}
          className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap px-2 py-1 text-center max-[760px]:top-1/2 max-[760px]:-translate-y-1/2"
        >
          <span className="masthead-logo font-black leading-none tracking-[-0.04em] text-foreground">
            {nome.toLowerCase()}
            <span className="text-[#d9480f]">.</span>
          </span>
        </Link>
        <p className="pointer-events-none absolute bottom-4 left-1/2 m-0 -translate-x-1/2 whitespace-nowrap font-serif text-[16.5px] italic text-muted-foreground max-[760px]:hidden">
          {blogConfig.pitch}
        </p>

        <div className="z-[2] flex items-center justify-end gap-2.5">
          <span className="max-[760px]:hidden">
            <ThemeToggle />
          </span>
          <span className="max-[760px]:hidden">
            <BotaoSalvos />
          </span>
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
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary hover:text-orange-text max-[760px]:inline-flex"
          >
            {aberto ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {/* Navegação entre filetes duplos, sem sticky e sem dropdown. */}
      <nav aria-label="Menu principal" className="nav-double max-[760px]:hidden">
        <div className="site-gutter mx-auto flex max-w-7xl flex-wrap justify-center gap-1.5 py-3">
          {NAV.map((item) => (
            <Link
              key={item.rotulo}
              to={item.to}
              {...(item.hash ? { hash: item.hash } : {})}
              aria-current={navAtivo(item.to, item.hash) ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center whitespace-nowrap rounded-[10px] px-[15px] py-2.5 text-[16.5px] font-bold hover:text-orange-text ${
                navAtivo(item.to, item.hash)
                  ? "rounded-none text-orange-text shadow-[inset_0_-3px_0_var(--color-primary)]"
                  : "text-foreground"
              }`}
            >
              {item.rotulo}
            </Link>
          ))}
        </div>
      </nav>

      <BuscaDrawer
        aberto={buscaAberta}
        onClose={() => {
          setBuscaAberta(false);
          buscaRef.current?.focus();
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
    "inline-flex min-h-[44px] items-center px-0.5 py-[9px] text-base font-semibold text-dark-card-ink no-underline hover:text-[#ffa26b]";
  return (
    <footer className="mt-24 bg-dark-card text-dark-card-ink">
      <div className="site-gutter mx-auto max-w-7xl pb-11 pt-[60px]">
        <div className="grid gap-11 md:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Link
              to="/"
              className="text-[40px] font-black leading-none tracking-[-0.04em] text-dark-card-ink no-underline"
            >
              {nome.toLowerCase()}
              <span className="text-[#ffa26b]">.</span>
            </Link>
            <p className="m-0 mt-3.5 max-w-[340px] text-[15.5px] leading-[1.6] text-dark-card-muted">
              {blogConfig.pitch}. Guias práticos para ler agora, sem jargão e sem cadastro.
            </p>
          </div>

          <nav aria-label="Navegue">
            <h3 className="mb-3.5 mt-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-[#ffa26b]">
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
            <h3 className="mb-3.5 mt-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-[#ffa26b]">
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
              to="/privacidade"
              className="font-semibold text-dark-card-ink hover:text-[#ffa26b]"
            >
              Privacidade
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

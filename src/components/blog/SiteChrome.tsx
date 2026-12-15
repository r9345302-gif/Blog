import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Calculator, Rss, Menu, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { nicheCountsQuery, nichesQuery, settingsQuery } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { gruposDeAssuntos } from "@/lib/taxonomy";
import { blogConfig } from "@/data/blog.config";
import { withBase } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Novo layout (MVP aprovado): masthead editorial estilo NYT/Guardian/Substack.
 * Faixa fina com a data, logo "pauta." grande e SEMPRE centralizado
 * (grid 1fr auto 1fr, 64px no desktop / 46px no mobile), busca em gaveta,
 * botão "Assinar grátis" sem quebrar linha e navegação em faixa própria
 * centrada com filete duplo. Respiro lateral maior (clamp 32–56px) em
 * toda a header e no rodapé, simétrico para o logo ficar no centro.
 * Tema claro/escuro: ThemeToggle visível no desktop e no menu mobile.
 */

/** No rodapé, só o primeiro parágrafo do "Sobre nós", resumido (o texto completo fica na página Sobre). */
function footerAbout(about?: string) {
  const first = (about ?? "").split(/\n\s*\n/)[0]?.trim() ?? "";
  return first.length > 200 ? `${first.slice(0, 197).trimEnd()}…` : first;
}

/** Marca + nome do site. A marca é o mesmo arquivo da aba, para o leitor reconhecer o veículo. */
function Logo({ name, dark }: { name: string; dark?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <img
        src={withBase("logo-mark.png")}
        alt=""
        width={110}
        height={34}
        className="h-[22px] w-auto shrink-0 md:h-[26px]"
        decoding="async"
      />
      <span
        className={`text-3xl font-black tracking-tight ${dark ? "text-ink-foreground" : "text-foreground"}`}
      >
        {name.toLowerCase()}
        <span className="text-primary">.</span>
      </span>
    </Link>
  );
}

/** Logo grande do masthead: só o nome, centralizado, maior que qualquer título da página. */
function MastheadLogo({ name }: { name: string }) {
  return (
    <Link to="/" aria-label={`${name} — Início`} className="inline-block">
      <span className="masthead-logo font-black tracking-tight text-foreground">
        {name.toLowerCase()}
        <span className="text-primary">.</span>
      </span>
    </Link>
  );
}

/** Selo discreto para assunto que ainda não tem artigo. */
function EmBreve() {
  if (!blogConfig.mostrarSeloEmBreve) return null;
  return (
    <span className="ml-1.5 whitespace-nowrap border border-border px-1 py-px text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
      em breve
    </span>
  );
}

const BUSCAS_POPULARES = ["reserva de emergência", "morar sozinho", "sair das dívidas"];

/** Gaveta de busca: campo com 42px de altura e fonte de 14px, máx. 580px. */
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
    navigate({ to: "/busca", search: { q: valor } });
    onClose();
  }

  return (
    <div className="border-b bg-background">
      <div className="site-gutter mx-auto max-w-6xl py-3">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            buscar(q);
          }}
          className="mx-auto flex max-w-[580px] items-center gap-2 rounded-full border-[1.5px] border-input bg-card px-3 py-1"
        >
          <Search className="h-[15px] w-[15px] shrink-0 text-muted-foreground" aria-hidden />
          <label htmlFor="busca-gaveta" className="sr-only">
            Buscar artigos
          </label>
          <input
            ref={inputRef}
            id="busca-gaveta"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder='Buscar artigos — tente "reserva" ou "dívidas"'
            autoComplete="off"
            type="search"
            className="search-drawer-input min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            className="search-drawer-button shrink-0 whitespace-nowrap rounded-full bg-primary px-4 font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Buscar
          </button>
        </form>
        <p className="mt-2 text-center text-[11.5px] text-muted-foreground">
          Populares:{" "}
          {BUSCAS_POPULARES.map((termo, i) => (
            <span key={termo}>
              {i > 0 && " · "}
              <button
                type="button"
                onClick={() => buscar(termo)}
                className="font-semibold text-foreground underline decoration-primary/50 underline-offset-2 hover:text-primary"
              >
                {termo}
              </button>
            </span>
          ))}{" "}
          — aperte Enter para ver os resultados
        </p>
      </div>
    </div>
  );
}

export function SiteHeader() {
  const { data: settings } = useQuery(settingsQuery());
  const { data: niches = [] } = useQuery(nichesQuery());
  const { data: totais = {} } = useQuery(nicheCountsQuery(niches));
  const [aberto, setAberto] = useState(false);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const painelRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const grupos = gruposDeAssuntos(niches, totais);
  const emAssunto = (g: { assuntos: { slug: string }[] }) =>
    g.assuntos.some((a) => pathname.replace(/\/$/, "") === `/nicho/${a.slug}`);

  const [dataHoje, setDataHoje] = useState("Finanças pessoais");
  const buscaRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setDataHoje(
      new Date().toLocaleDateString("pt-BR", {
        dateStyle: "full",
        timeZone: "America/Sao_Paulo",
      }),
    );
  }, []);

  // Fecha o menu ao trocar de página.
  useEffect(() => {
    setAberto(false);
    setBuscaAberta(false);
  }, [pathname]);

  // Esc fecha, e o Tab fica preso dentro do painel enquanto ele estiver aberto.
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

  return (
    <header className="bg-background">
      {/* Faixa fina do topo: data, frase da semana e links rápidos. */}
      <div className="border-b">
        <div className="site-gutter mx-auto flex max-w-6xl items-center justify-between gap-4 py-2 text-xs text-muted-foreground">
          <span>{dataHoje}</span>
          <span className="hidden font-serif italic md:block">
            Edição da semana — dinheiro, casa e mente, sem jargão
          </span>
          <nav aria-label="Links rápidos" className="hidden items-center gap-4 md:flex">
            <Link to="/arquivo" className="font-semibold hover:text-primary">
              Artigos
            </Link>
            <Link to="/sobre" className="font-semibold hover:text-primary">
              Sobre
            </Link>
            <a href={withBase("feed.xml")} className="font-semibold hover:text-primary">
              RSS
            </a>
          </nav>
        </div>
      </div>

      {/* Masthead: buscar | pauta. centralizado | assinar + tema + menu. */}
      <div className="site-gutter masthead-grid mx-auto max-w-6xl py-3 md:py-5">
        <div className="flex items-center gap-1 justify-self-start">
          <button
            type="button"
            ref={buscaRef}
            onClick={() => {
              setAberto(false);
              setBuscaAberta((v) => !v);
            }}
            aria-expanded={buscaAberta}
            aria-label="Buscar artigos"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Buscar</span>
          </button>
          <span className="hidden min-[900px]:inline-block">
            <ThemeToggle />
          </span>
        </div>

        <div className="flex flex-col items-center justify-self-center text-center">
          <MastheadLogo name={settings?.site_name ?? "Pauta"} />
          <p className="mt-1 hidden font-serif text-sm italic leading-snug text-muted-foreground md:block md:text-base">
            {blogConfig.pitch}
          </p>
        </div>

        <div className="flex items-center gap-1 justify-self-end">
          <span className="min-[900px]:hidden">
            <ThemeToggle />
          </span>
          <Link
            to="/ferramentas"
            className="hidden whitespace-nowrap rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
          >
            Calculadoras
          </Link>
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
            className="inline-flex h-10 w-10 items-center justify-center hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[900px]:hidden"
          >
            {aberto ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {/* Navegação em faixa própria, centrada, com filete duplo. */}
      <nav
        aria-label="Menu principal"
        className="nav-double sticky top-0 z-30 hidden bg-background/95 backdrop-blur min-[900px]:block"
      >
        <div className="site-gutter mx-auto flex max-w-6xl items-center justify-center gap-6">
          <Link
            to="/"
            className="flex h-12 items-center text-sm font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            activeProps={{ className: "text-primary" }}
          >
            Início
          </Link>
          {grupos.map((g) => (
            <DropdownMenu key={g.slug}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`${g.nome}: ${g.descricao}`}
                  className={`group flex h-12 cursor-pointer items-center gap-1 text-sm font-semibold outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring ${
                    emAssunto(g) ? "text-primary" : ""
                  }`}
                >
                  <span className="relative flex h-12 items-center">
                    {g.nome}
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-primary transition-opacity ${
                        emAssunto(g) ? "opacity-100" : "opacity-0 group-hover:opacity-40"
                      }`}
                    />
                  </span>
                  <ChevronDown className="h-4 w-4" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="center"
                sideOffset={8}
                className="w-[26rem] rounded-2xl p-4"
              >
                <p className="px-1 text-[11px] font-bold uppercase tracking-widest text-primary">
                  {g.nome}
                </p>
                <p className="mt-1 px-1 text-xs leading-relaxed text-muted-foreground">
                  {g.descricao}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-0.5">
                  {g.assuntos.map((a) => (
                    <DropdownMenuItem key={a.id} asChild>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: a.slug }}
                        className="flex w-full items-baseline rounded-md px-2 py-1.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
                      >
                        <span className="min-w-0">{a.nomeCurto}</span>
                        {a.emBreve && <EmBreve />}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>
                <DropdownMenuSeparator className="my-3" />
                <DropdownMenuItem asChild>
                  <Link
                    to="/assuntos"
                    className="block rounded-md px-2 py-1.5 text-sm font-bold text-primary"
                  >
                    Ver todos os assuntos →
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ))}
          <Link
            to="/arquivo"
            className="flex h-12 items-center text-sm font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            activeProps={{ className: "text-primary" }}
          >
            Artigos
          </Link>
          <Link
            to="/assuntos"
            className="flex h-12 items-center text-sm font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            activeProps={{ className: "text-primary" }}
          >
            Assuntos
          </Link>
          <Link
            to="/sobre"
            className="flex h-12 items-center text-sm font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            activeProps={{ className: "text-primary" }}
          >
            Sobre
          </Link>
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
          className="site-gutter max-h-[calc(100dvh-4rem)] overflow-y-auto border-t bg-background pb-6 pt-3 min-[900px]:hidden"
        >
          <button
            className="py-3 text-sm font-semibold"
            onClick={() => {
              setAberto(false);
              botaoRef.current?.focus();
            }}
          >
            Fechar menu
          </button>

          <nav aria-label="Assuntos" className="mt-2">
            {grupos.map((g) => (
              <details key={g.slug} className="border-b border-border py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-sm font-bold uppercase tracking-wider">
                  {g.nome}
                  <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
                </summary>
                <p className="pb-2 text-xs leading-relaxed text-muted-foreground">{g.descricao}</p>
                <ul className="pb-2">
                  {g.assuntos.map((a) => (
                    <li key={a.id}>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: a.slug }}
                        onClick={() => setAberto(false)}
                        className="flex items-baseline py-2 text-sm font-semibold hover:text-primary"
                      >
                        {a.nomeCurto}
                        {a.emBreve && <EmBreve />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </nav>

          <Link
            to="/assuntos"
            onClick={() => setAberto(false)}
            className="block border-b border-border py-3 text-sm font-bold text-primary"
          >
            Ver todos os assuntos →
          </Link>
          <Link
            to="/arquivo"
            onClick={() => setAberto(false)}
            className="block border-b border-border py-3 text-sm font-semibold"
          >
            Artigos
          </Link>
          <Link
            to="/sobre"
            onClick={() => setAberto(false)}
            className="block border-b border-border py-3 text-sm font-semibold"
          >
            Sobre
          </Link>
          {blogConfig.contato.email && (
            <a
              href={`mailto:${blogConfig.contato.email}`}
              onClick={() => setAberto(false)}
              className="block border-b border-border py-3 text-sm font-semibold"
            >
              Contato
            </a>
          )}
          <Link
            to="/privacidade"
            onClick={() => setAberto(false)}
            className="block border-b border-border py-3 text-sm font-semibold"
          >
            Privacidade
          </Link>

          <Link
            to="/ferramentas"
            onClick={() => setAberto(false)}
            className="mt-4 flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
          >
            <Calculator className="h-4 w-4" aria-hidden />
            Calculadoras e modelos
          </Link>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { data: settings } = useQuery(settingsQuery());
  const { data: niches = [] } = useQuery(nichesQuery());
  const { data: totais = {} } = useQuery(nicheCountsQuery(niches));
  const name = settings?.site_name ?? "Pauta";
  const grupos = gruposDeAssuntos(niches, totais);
  const contato = blogConfig.contato.email;

  return (
    <footer className="mt-[70px] rounded-t-[28px] bg-ink text-ink-foreground">
      <div className="site-gutter mx-auto grid max-w-6xl gap-10 py-14 md:grid-cols-2 lg:grid-cols-3">
        <div>
          <Logo name={name} dark />
          <p className="mt-3 text-sm text-ink-muted">{blogConfig.pitch}</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-muted">
            {footerAbout(settings?.about)}
          </p>
          <Link
            to="/sobre"
            className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
          >
            Conhecer o {name} →
          </Link>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Assuntos</h3>

          {/* Celular: acordeão por grupo. */}
          <div className="mt-3 md:hidden">
            {grupos.map((g) => (
              <details key={g.slug} className="border-b border-ink-muted/20 py-1">
                <summary className="cursor-pointer list-none py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
                  {g.nome}
                </summary>
                <ul className="pb-2">
                  {g.assuntos.map((a) => (
                    <li key={a.id}>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: a.slug }}
                        className="block py-1 text-sm text-ink-muted hover:text-primary"
                      >
                        {a.nomeCurto}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>

          {/* Desktop: colunas por grupo. */}
          <div className="mt-3 hidden gap-6 md:grid md:grid-cols-2">
            {grupos.map((g) => (
              <div key={g.slug}>
                <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
                  {g.nome}
                </p>
                <ul className="mt-1.5">
                  {g.assuntos.map((a) => (
                    <li key={a.id}>
                      <Link
                        to="/nicho/$slug"
                        params={{ slug: a.slug }}
                        className="block py-0.5 text-sm text-ink-muted hover:text-primary"
                      >
                        {a.nomeCurto}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <Link
            to="/assuntos"
            className="mt-3 inline-block text-xs font-bold uppercase tracking-widest text-primary hover:underline"
          >
            Todos os assuntos →
          </Link>
        </div>

        {/* Formulário compacto de e-mail. */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Acompanhe o Pauta</h3>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Receba os artigos no seu leitor de RSS, sem cadastro.
          </p>
          <a
            href={withBase("feed.xml")}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-ink-muted/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-ink-foreground hover:border-primary hover:text-primary"
          >
            <Rss className="h-3.5 w-3.5" aria-hidden />
            Abrir feed RSS
          </a>
        </div>
      </div>

      <div className="border-t border-ink-muted/20">
        <div className="site-gutter mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 py-5 text-xs text-ink-muted">
          <span>
            © {new Date().getFullYear()} {name}
          </span>
          <nav aria-label="Rodapé" className="flex flex-wrap gap-5">
            <Link to="/" className="hover:text-primary">
              Início
            </Link>
            <Link to="/arquivo" className="hover:text-primary">
              Artigos
            </Link>
            <Link to="/assuntos" className="hover:text-primary">
              Assuntos
            </Link>
            <Link to="/sobre" className="hover:text-primary">
              Sobre
            </Link>
            {contato && (
              <a href={`mailto:${contato}`} className="hover:text-primary">
                Contato
              </a>
            )}
            <a href={withBase("feed.xml")} className="hover:text-primary">
              RSS
            </a>
            <Link to="/privacidade" className="hover:text-primary">
              Privacidade
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

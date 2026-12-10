import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Mail, Menu, Search, X } from "lucide-react";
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

/** Selo discreto para assunto que ainda não tem artigo. */
function EmBreve() {
  if (!blogConfig.mostrarSeloEmBreve) return null;
  return (
    <span className="ml-1.5 whitespace-nowrap border border-border px-1 py-px text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
      em breve
    </span>
  );
}

/** Campo de busca do cabeçalho e do menu mobile. */
function BuscaForm({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        navigate({ to: "/busca", search: { q } });
        onDone?.();
      }}
      className="relative"
    >
      <label htmlFor={autoFocus ? "busca-mobile" : "busca-topo"} className="sr-only">
        Buscar artigos
      </label>
      <input
        id={autoFocus ? "busca-mobile" : "busca-topo"}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar"
        autoFocus={autoFocus}
        autoComplete="off"
        type="search"
        className="h-10 w-full border border-input bg-background pl-8 pr-3 text-sm outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-9 sm:border-0 sm:border-b sm:bg-transparent sm:pl-7 sm:focus-visible:ring-offset-0"
      />
      <Search
        className="pointer-events-none absolute left-2 top-3 h-4 w-4 text-muted-foreground sm:top-2.5 sm:left-0"
        aria-hidden
      />
    </form>
  );
}

export function SiteHeader() {
  const { data: settings } = useQuery(settingsQuery());
  const { data: niches = [] } = useQuery(nichesQuery());
  const { data: totais = {} } = useQuery(nicheCountsQuery(niches));
  const [aberto, setAberto] = useState(false);
  const painelRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Grupos vêm do arquivo de dados; assunto novo no banco não desaparece do menu.
  const grupos = gruposDeAssuntos(niches, totais);
  const emAssunto = (g: { assuntos: { slug: string }[] }) =>
    g.assuntos.some((a) => pathname === `/nicho/${a.slug}`);

  // Fecha o menu ao trocar de página.
  useEffect(() => {
    setAberto(false);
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
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 xl:gap-6">
        <Logo name={settings?.site_name ?? "Pauta"} />

        {/* Desktop: um menu por grupo, com descrição e os assuntos do grupo. */}
        <nav
          aria-label="Menu principal"
          className="ml-auto hidden min-[900px]:flex min-[900px]:items-center min-[900px]:gap-4 xl:gap-5"
        >
          {grupos.map((g) => (
            <DropdownMenu key={g.slug}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`${g.nome}: ${g.descricao}`}
                  className={`group flex h-16 cursor-pointer items-center gap-1 text-sm font-semibold outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                    emAssunto(g) ? "text-primary" : ""
                  }`}
                >
                  <span className="relative flex h-16 items-center">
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
              <DropdownMenuContent align="end" sideOffset={8} className="w-[26rem] rounded-2xl p-4">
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
            className="hidden text-sm font-semibold hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:inline-block"
            activeProps={{ className: "text-primary" }}
          >
            Artigos
          </Link>
          <Link
            to="/sobre"
            className="hidden text-sm font-semibold hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:inline-block"
            activeProps={{ className: "text-primary" }}
          >
            Sobre
          </Link>

          <div className="w-36 xl:w-44">
            <BuscaForm />
          </div>
          <ThemeToggle />
          <Link
            to="/assuntos"
            hash="receber"
            className="inline-flex items-center gap-1.5 bg-primary px-3 py-2 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden />
            Receber por e-mail
          </Link>
        </nav>

        {/* Telas estreitas: busca em ícone + hambúrguer. */}
        <div className="ml-auto flex items-center gap-1 min-[900px]:hidden">
          <Link
            to="/busca"
            search={{ q: "" }}
            aria-label="Buscar artigos"
            className="inline-flex h-10 w-10 items-center justify-center hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="h-5 w-5" aria-hidden />
          </Link>
          <ThemeToggle />
          <button
            ref={botaoRef}
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-mobile"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            className="inline-flex h-10 w-10 items-center justify-center hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            {aberto ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {aberto && (
        <div
          id="menu-mobile"
          ref={painelRef}
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t bg-background px-4 pb-6 pt-3 min-[900px]:hidden"
        >
          <BuscaForm onDone={() => setAberto(false)} autoFocus />

          <nav aria-label="Assuntos" className="mt-4">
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
            to="/assuntos"
            hash="receber"
            onClick={() => setAberto(false)}
            className="mt-4 flex items-center justify-center gap-2 bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
          >
            <Mail className="h-4 w-4" aria-hidden />
            Receber por e-mail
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
    <footer className="mt-20 bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2 lg:grid-cols-3">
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
          <h3 className="text-sm font-bold uppercase tracking-wider">Receber por e-mail</h3>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            {blogConfig.email.microcopy.rodape}. Sem spam, cancele quando quiser.
          </p>
          <Link
            to="/assuntos"
            hash="receber"
            className="mt-3 inline-flex items-center gap-2 border border-ink-muted/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-ink-foreground hover:border-primary hover:text-primary"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden />
            Quero receber
          </Link>
        </div>
      </div>

      <div className="border-t border-ink-muted/20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-ink-muted">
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

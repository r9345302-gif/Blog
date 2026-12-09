import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { nichesQuery, settingsQuery } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { groupNiches, navLabel } from "@/lib/niche-groups";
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
    <Link to="/" className="flex items-center gap-2" aria-label={name}>
      <img
        src={withBase("logo-mark.png")}
        alt=""
        width={110}
        height={34}
        className="h-[22px] w-auto shrink-0 md:h-[26px]"
        decoding="async"
      />
      <span className={`text-3xl font-black tracking-tight ${dark ? "text-ink-foreground" : "text-foreground"}`}>
        {name.toLowerCase()}
        <span className="text-primary">.</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const { data: settings } = useQuery(settingsQuery());
  const { data: niches = [] } = useQuery(nichesQuery());
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Fecha o menu mobile ao trocar de página e com Escape; o foco volta para o botão.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  // As seções (Casa, Cabeça, Renda e situação) ficam no topo; cada uma abre os seus assuntos.
  const groups = groupNiches(niches);
  const sectionActive = (g: { niches: { slug: string }[] }) => g.niches.some((n) => pathname === `/nicho/${n.slug}`);
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
        <Logo name={settings?.site_name ?? "Pauta"} />
        <nav className="hidden flex-1 items-center justify-end gap-5 md:flex lg:gap-6">
          {groups.map((g) => (
            <DropdownMenu key={g.label}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`group flex h-16 cursor-pointer items-center gap-1 text-sm font-semibold outline-none transition-colors hover:text-primary ${
                    sectionActive(g) ? "text-primary" : ""
                  }`}
                >
                  <span className="relative flex h-16 items-center">
                    {g.label}
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-primary transition-opacity ${
                        sectionActive(g) ? "opacity-100" : "opacity-0 group-hover:opacity-40"
                      }`}
                    />
                  </span>
                  <ChevronDown className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-2xl p-3">
                <DropdownMenuLabel className="px-2 py-1 text-[11px] uppercase tracking-widest text-muted-foreground">
                  {g.label}
                </DropdownMenuLabel>
                {g.niches.map((n) => (
                  <DropdownMenuItem key={n.id} asChild>
                    <Link
                      to="/nicho/$slug"
                      params={{ slug: n.slug }}
                      className="block w-full rounded-md px-2 py-1.5 text-sm font-semibold"
                    >
                      {navLabel(n)}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ))}
          <Link to="/sobre" className="hidden text-sm font-semibold hover:text-primary lg:inline-block" activeProps={{ className: "text-primary" }}>
            Sobre
          </Link>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ to: "/busca", search: { q } });
            }}
            className="relative"
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar"
              aria-label="Buscar artigos"
              className="h-9 w-36 border-b border-input bg-transparent pl-7 text-sm outline-none focus:w-48 focus:border-primary transition-all"
            />
            <Search className="absolute left-0 top-2.5 h-4 w-4 text-muted-foreground" />
          </form>
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
          <ThemeToggle />
          <button
            className="inline-flex h-9 w-9 items-center justify-center rounded-md outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <div id="menu-mobile" className="max-h-[75vh] overflow-y-auto border-t px-4 py-3 md:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setOpen(false);
              navigate({ to: "/busca", search: { q } });
            }}
            className="relative mb-2"
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar artigos"
              aria-label="Buscar artigos"
              className="h-10 w-full border border-input bg-card pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
          </form>
          {groups.map((g) => (
            <div key={g.label} className="py-2">
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{g.label}</p>
              {g.niches.map((n) => (
                <Link key={n.id} to="/nicho/$slug" params={{ slug: n.slug }} className="block py-1.5 font-semibold" onClick={() => setOpen(false)}>
                  {navLabel(n)}
                </Link>
              ))}
            </div>
          ))}
          <Link to="/sobre" className="block py-2 font-semibold" onClick={() => setOpen(false)}>
            Sobre
          </Link>
          <Link to="/busca" search={{ q: "" }} className="block py-2 font-semibold" onClick={() => setOpen(false)}>
            Buscar
          </Link>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { data: settings } = useQuery(settingsQuery());
  const { data: niches = [] } = useQuery(nichesQuery());
  const name = settings?.site_name ?? "Pauta";
  return (
    <footer className="mt-20 bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-3">
        <div>
          <Logo name={name} dark />
          <p className="mt-3 text-sm text-ink-muted">{settings?.site_tagline}</p>
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Sobre nós</h3>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">{footerAbout(settings?.about)}</p>
          <Link to="/sobre" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
            Conhecer o Pauta →
          </Link>
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Assuntos</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {groupNiches(niches)
              .flatMap((g) => g.niches)
              .map((n) => (
                <li key={n.id}>
                  <Link to="/nicho/$slug" params={{ slug: n.slug }} className="inline-block border border-ink-muted/40 px-3 py-1 text-xs hover:border-primary hover:text-primary">
                    {navLabel(n)}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-muted/20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-ink-muted">
          <span>© {new Date().getFullYear()} {name}</span>
          <nav className="flex flex-wrap gap-5">
            <Link to="/" className="hover:text-primary">Home</Link>
            <Link to="/arquivo" className="hover:text-primary">Todos os artigos</Link>
            <Link to="/sobre" className="hover:text-primary">Sobre</Link>
            <Link to="/privacidade" className="hover:text-primary">Privacidade</Link>
            <a href={withBase("feed.xml")} className="hover:text-primary">RSS</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}

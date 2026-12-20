import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import archivoLatin from "../assets/fonts/archivo-latin.woff2?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteFooter, SiteHeader } from "@/components/blog/SiteChrome";
import { ConsentBanner } from "@/components/blog/ConsentBanner";
// Toasts só existem no admin: fora dele, o sonner não entra no bundle público.
const Toaster = lazy(() =>
  import("@/components/ui/sonner").then((m) => ({ default: m.Toaster })),
);
import { nichesQuery, settingsQuery } from "@/lib/api";
import { aplicarTemaSalvo } from "@/lib/tema";
import { withBase } from "@/lib/utils";
import { loadSite } from "@/lib/seo";
import { prefetchArtigosVisiveis, registrarServiceWorker } from "@/lib/prefetch";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-black text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          O conteúdo que você procura não existe ou foi movido.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Esta página não carregou
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo deu errado. Tente novamente ou volte ao início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Tentar novamente
          </button>
          <a
            href={withBase("")}
            className="inline-flex items-center justify-center border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
          >
            Início
          </a>
        </div>
      </div>
    </div>
  );
}

// Abrir a conexão com o Storage antes de o HTML terminar de carregar economiza DNS/TLS na capa
// (a imagem grande do topo do artigo é o LCP da página).
const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;

// As fontes agora vêm do próprio site (src/fonts.css). Preload só da Archivo (títulos e
// interface, acima da dobra): a Newsreader variável pesa ~132 KB e o preload dela competia
// com a capa do artigo; com font-display: swap ela entra logo depois, sem bloquear a pintura.
const rootLinks = [
  {
    rel: "preload",
    href: archivoLatin,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous" as const,
  },
  ...(supabaseUrl
    ? [{ rel: "preconnect", href: supabaseUrl, crossOrigin: "anonymous" as const }]
    : []),
  { rel: "stylesheet", href: appCss },
  // Marca do site na aba: o .ico cobre navegador antigo, o PNG de 32 px fica nítido na aba
  // retina, o 192/512 serve para atalho e o apple-touch para a tela inicial do iPhone.
  { rel: "icon", href: withBase("favicon.ico"), type: "image/x-icon", sizes: "any" },
  { rel: "icon", href: withBase("icon-32.png"), type: "image/png", sizes: "32x32" },
  { rel: "icon", href: withBase("icon-192.png"), type: "image/png", sizes: "192x192" },
  { rel: "apple-touch-icon", href: withBase("apple-touch-icon.png"), sizes: "180x180" },
  { rel: "manifest", href: withBase("site.webmanifest") },
];

// Aplica o tema escolhido antes da primeira pintura (evita o flash branco em quem usa o
// escuro). Sem preferência salva, segue o sistema. Fica inline porque precisa rodar antes do CSS pintar.
// Usa classList.toggle com booleano (não só add): se a escolha salva for "claro", garante
// que .dark não fique — e usa a mesma chave/valores de src/lib/tema.ts ("tema"/"escuro"/"claro").
// Atenção: o React pode remover essa classe na hidratação (o <html> renderizado não tem
// className), por isso o tema salvo é reaplicado em RootComponent depois da hidratação.
const themeScript = `try{var t=localStorage.getItem('tema');document.documentElement.classList.toggle('dark',t==='escuro'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))}catch(e){}`;

// Speculation Rules: o Chrome pré-renderiza a página interna quando o leitor
// demonstra intenção (hover/toque), então a navegação de documento abre na
// hora. Admin e URLs com query ficam fora.
const speculationRules = JSON.stringify({
  prerender: [
    {
      where: {
        and: [
          { href_matches: "/*" },
          { not: { href_matches: "/admin/*" } },
          { not: { href_matches: "/*\\?*" } },
        ],
      },
      eagerness: "moderate",
    },
  ],
});

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(settingsQuery()),
      queryClient.ensureQueryData(nichesQuery()),
    ]);
    return { site: await loadSite(queryClient) };
  },
  // Padrões do site; cada página sobrescreve título, descrição e canonical (veja src/lib/seo.ts).
  head: ({ loaderData }) => {
    const site = loaderData?.site;
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: site ? `${site.name} — ${site.tagline}` : "Blog" },
        { name: "description", content: site?.about.slice(0, 160) || site?.tagline || "" },
        { property: "og:type", content: "website" },
        ...(site ? [{ property: "og:site_name", content: site.name }] : []),
        { name: "twitter:card", content: "summary" },
        // Cor da marca na barra do celular/desktop e do tema do navegador.
        { name: "theme-color", content: "#d9480f" },
      ],
      links: rootLinks,
      scripts: [
        { children: themeScript },
        { type: "speculationrules", children: speculationRules },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: o script inline do tema pode ter colocado .dark no <html>
    // antes da hidratação; sem isso o React remove a classe ao reconciliar o <html>.
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdmin = pathname.startsWith("/admin");

  // Tempo ocioso pré-carrega os artigos visíveis + registra o service worker:
  // o próximo clique abre da memória, não da rede.
  useEffect(() => {
    registrarServiceWorker();
    return prefetchArtigosVisiveis(router);
  }, [router, pathname]);

  // Reaplica o tema salvo depois da hidratação: sem isso, o React remove a classe
  // .dark que o script inline colocou no <html> e o tema escuro voltava ao claro
  // em todo reload (a escolha estava salva em localStorage, mas era descartada).
  useEffect(() => {
    aplicarTemaSalvo();
    function onStorage(e: StorageEvent) {
      if (e.key === "tema") aplicarTemaSalvo();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {isAdmin ? (
        <Outlet />
      ) : (
        <div className="flex min-h-screen flex-col">
          <a
            href="#conteudo"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-primary-btn focus:px-5 focus:py-3 focus:text-base focus:font-bold focus:text-white"
          >
            Pular para o conteúdo
          </a>
          <SiteHeader />
          <main id="conteudo" className="flex-1">
            <Outlet />
          </main>
          <SiteFooter />
          <ConsentBanner />
        </div>
      )}
      {isAdmin && (
        <Suspense fallback={null}>
          <Toaster />
        </Suspense>
      )}
    </QueryClientProvider>
  );
}

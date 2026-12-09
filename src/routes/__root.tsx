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
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import archivoLatin from "../assets/fonts/archivo-latin.woff2?url";
import newsreaderLatin from "../assets/fonts/newsreader-latin.woff2?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteFooter, SiteHeader } from "@/components/blog/SiteChrome";
import { Toaster } from "@/components/ui/sonner";
import { nichesQuery, settingsQuery } from "@/lib/api";
import { withBase } from "@/lib/utils";
import { loadSite } from "@/lib/seo";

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

// As fontes agora vêm do próprio site (src/fonts.css). Preload só do recorte `latin`, que é o que
// o texto em português usa: sem ele, o navegador só descobre a fonte depois de baixar o CSS.
const rootLinks = [
  {
    rel: "preload",
    href: archivoLatin,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous" as const,
  },
  {
    rel: "preload",
    href: newsreaderLatin,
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
        { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#1a1712" },
        // Política de segurança entregue por meta (o GitHub Pages não permite
        // cabeçalhos HTTP). O que ela cobre: nada de plugins (object-src),
        // nada de <base> de outro lugar (base-uri), formulários só para o
        // próprio site (form-action), estilos e fontes só do próprio site,
        // imagens do próprio site, data: ou https, e rede só para o próprio
        // site, o Supabase e as APIs do Google usadas pelo painel (teste da
        // chave do Gemini e PageSpeed). O referrer não leva a página de origem.
        // O que ela NÃO cobre, de propósito: não há script-src nem
        // default-src — o HTML pré-renderizado do TanStack Start embute
        // scripts inline de inicialização (hidratação e rolagem) que um
        // script-src 'self' bloquearia e quebraria a navegação; o GitHub
        // Pages não entrega nonce nem cabeçalho por resposta, então não há
        // como liberar esses scripts sem 'unsafe-inline'. Pelo mesmo motivo,
        // frame-ancestors e X-Content-Type-Options não funcionam por meta e
        // não estão aqui: fingir que protegem seria pior do que documentar.
        {
          "http-equiv": "Content-Security-Policy",
          content:
            "object-src 'none'; base-uri 'self'; form-action 'self'; style-src 'self'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://*.supabase.co https://*.googleapis.com; upgrade-insecure-requests",
        },
        { name: "referrer", content: "strict-origin-when-cross-origin" },
      ],
      links: rootLinks,
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        {/* Aplica o tema salvo (ou o do sistema) antes do CSS carregar, para
            não piscar o tema claro em quem usa escuro. O botão em
            ThemeToggle.tsx só lê e alterna essa mesma classe. O script é um
            arquivo externo (public/theme-init.js) para o site não depender
            de script inline. */}
        <script src={withBase("theme-init.js")} />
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
  const isAdmin = useRouterState({ select: (s) => s.location.pathname.startsWith("/admin") });

  return (
    <QueryClientProvider client={queryClient}>
      {isAdmin ? (
        <Outlet />
      ) : (
        <div className="flex min-h-screen flex-col">
          <SiteHeader />
          <main className="flex-1">
            <Outlet />
          </main>
          <SiteFooter />
        </div>
      )}
      <Toaster />
    </QueryClientProvider>
  );
}

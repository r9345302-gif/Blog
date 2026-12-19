import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

// Publicação em subpasta (ex.: GitHub Pages em /Blog/): o roteador precisa conhecer o prefixo.
// Na raiz do domínio o valor é "" e nada muda.
const basepath = import.meta.env.BASE_URL.replace(/\/+$/, "");

export const getRouter = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    rewrite: {
      output: ({ url }) => {
        if (!url.pathname.endsWith("/") && !/\.[a-z\d]+$/i.test(url.pathname)) url.pathname += "/";
        return url;
      },
    },
    // Pré-carrega chunk + dados ao passar o mouse/tocar no link: o clique
    // encontra a rota pronta em vez de esperar rede + Supabase (era o "2s").
    defaultPreload: "intent",
    defaultPreloadStaleTime: 30_000,
    ...(basepath ? { basepath } : {}),
  });

  // Sends loader-fetched query data to the browser so the first render matches the server.
  setupRouterSsrQueryIntegration({ router, queryClient, wrapQueryClient: false });

  return router;
};

import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches /post/$slug and /nicho/$slug", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/post/exemplo-9").at(-1)?.routeId).toBe("/post/$slug");
    expect(router.matchRoutes("/nicho/financas").at(-1)?.routeId).toBe("/nicho/$slug");
  });

  // matchRoutes recebe o caminho já sem o basepath (o roteador tira o /Blog
  // da location antes de casar as rotas); o que o basepath muda é o href
  // gerado pelos <Link> e o pathname da location.
  it("matches /post/$slug and /nicho/$slug under the /Blog basepath", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      basepath: "/Blog",
    });

    expect(router.matchRoutes("/post/exemplo-9").at(-1)?.routeId).toBe("/post/$slug");
    expect(router.matchRoutes("/nicho/financas").at(-1)?.routeId).toBe("/nicho/$slug");
  });

  // Regressão do bug relatado no site ao vivo (2026-12-09): clicar num post ou nicho
  // mudava a URL mas o conteúdo continuava sendo a home, e só abria após recarregar.
  // A navegação client-side precisa trocar a rota E resolver o loader da nova rota
  // (sem Supabase configurado, os dados vêm do exemplo em src/lib/sample-data.ts).
  it("navigates client-side from / to /post/$slug and /nicho/$slug", async () => {
    window.history.pushState({}, "", "/Blog/");
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      basepath: "/Blog",
    });
    await router.load();
    expect(router.state.matches.at(-1)?.routeId).toBe("/");

    await router.navigate({ to: "/post/$slug", params: { slug: "exemplo-9" } });
    expect(router.state.matches.at(-1)?.routeId).toBe("/post/$slug");
    expect(router.state.location.pathname).toContain("/post/exemplo-9");
    expect((router.state.matches.at(-1)?.loaderData as { slug?: string } | undefined)?.slug).toBe("exemplo-9");

    await router.navigate({ to: "/nicho/$slug", params: { slug: "financas" } });
    expect(router.state.matches.at(-1)?.routeId).toBe("/nicho/$slug");
    expect(router.state.location.pathname).toContain("/nicho/financas");
    expect((router.state.matches.at(-1)?.loaderData as { slug?: string } | undefined)?.slug).toBe("financas");

    await router.navigate({ to: "/" });
    expect(router.state.matches.at(-1)?.routeId).toBe("/");
  });
});

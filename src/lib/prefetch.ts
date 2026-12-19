import type { AnyRouter } from "@tanstack/react-router";

/**
 * Navegação percebida como instantânea: depois que a página abre, o tempo
 * ocioso do navegador pré-carrega (chunk + dados do loader) os artigos que
 * estão visíveis ou logo abaixo da dobra. Quando o leitor clica, a rota já
 * está na memória e a troca é imediata — sem esperar rede nem Supabase.
 *
 * Limites para não gastar dados à toa: no máximo 8 artigos por página, um de
 * cada vez, só em tempo ocioso, nunca com economia de dados ligada nem em
 * conexão 2G. Admin nunca entra.
 */
const MAX_PREFETCH = 8;
const jaPrefetchados = new Set<string>();

function podePrefetch(): boolean {
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return false;
  if (nav.connection?.effectiveType && /2g/.test(nav.connection.effectiveType)) return false;
  return true;
}

function slugDoLink(a: HTMLAnchorElement): string | null {
  try {
    const url = new URL(a.href);
    if (url.origin !== location.origin) return null;
    const m = /^\/post\/([a-z0-9-]+)\/?$/.exec(url.pathname);
    return m ? m[1]! : null;
  } catch {
    return null;
  }
}

export function prefetchArtigosVisiveis(router: AnyRouter): () => void {
  if (typeof window === "undefined" || !podePrefetch()) return () => {};
  if (location.pathname.startsWith("/admin")) return () => {};

  let cancelado = false;
  const fila: string[] = [];
  const vistos = new Set<string>();

  const coletar = () => {
    const limite = window.innerHeight + 600;
    document.querySelectorAll<HTMLAnchorElement>('a[href*="/post/"]').forEach((a) => {
      const slug = slugDoLink(a);
      if (!slug || vistos.has(slug) || jaPrefetchados.has(slug)) return;
      const r = a.getBoundingClientRect();
      if (r.bottom < -200 || r.top > limite) return;
      vistos.add(slug);
      if (fila.length < MAX_PREFETCH) fila.push(slug);
    });
  };

  const proximo = () => {
    if (cancelado) return;
    const slug = fila.shift();
    if (!slug) return;
    jaPrefetchados.add(slug);
    router
      .preloadRoute({ to: "/post/$slug", params: { slug } } as never)
      .catch(() => jaPrefetchados.delete(slug))
      .finally(() => {
        if (!cancelado) agendar();
      });
  };

  const agendar = () => {
    if (cancelado || !fila.length) return;
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => proximo(), { timeout: 2000 });
    } else {
      setTimeout(proximo, 300);
    }
  };

  // Espera a primeira pintura/hidratação assentarem antes de gastar rede.
  const inicio = setTimeout(() => {
    coletar();
    agendar();
  }, 800);

  return () => {
    cancelado = true;
    clearTimeout(inicio);
  };
}

/** Service worker leve: assets com hash em cache, HTML sempre da rede. */
export function registrarServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!import.meta.env.PROD) return;
  if (location.pathname.startsWith("/admin")) return;
  const registrar = () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(registrar, { timeout: 4000 });
  } else {
    setTimeout(registrar, 2000);
  }
}

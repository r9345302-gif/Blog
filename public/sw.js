/* Pauta — service worker leve.
 * Estratégia pensada para nunca servir artigo velho:
 * - HTML (navegação): rede primeiro; cache só como reserva offline.
 * - Assets com hash no nome (/assets/*) e fontes: cache primeiro (são imutáveis).
 * - Capas do Storage: stale-while-revalidate (mostra a guardada, atualiza atrás).
 * - Admin e qualquer coisa que não seja GET: passa direto, sem cache.
 */
const VERSAO = "pauta-v1";
const CACHE_ASSETS = `${VERSAO}-assets`;
const CACHE_PAGINAS = `${VERSAO}-paginas`;
const CACHE_IMAGENS = `${VERSAO}-imagens`;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const chaves = await caches.keys();
      await Promise.all(
        chaves.filter((c) => !c.startsWith(VERSAO)).map((c) => caches.delete(c)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.startsWith("/admin")) return;

  // Navegação: rede primeiro (artigo novo aparece na hora), cache é só reserva.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const resp = await fetch(req);
          if (resp.ok) {
            const cache = await caches.open(CACHE_PAGINAS);
            cache.put(req, resp.clone());
          }
          return resp;
        } catch {
          const cache = await caches.open(CACHE_PAGINAS);
          const guardada = await cache.match(req, { ignoreSearch: true });
          if (guardada) return guardada;
          throw new Error("offline sem cache");
        }
      })(),
    );
    return;
  }

  // Assets versionados do próprio site: imutáveis, cache primeiro.
  if (url.origin === self.location.origin && url.pathname.startsWith("/assets/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_ASSETS);
        const guardado = await cache.match(req);
        if (guardado) return guardado;
        const resp = await fetch(req);
        if (resp.ok) cache.put(req, resp.clone());
        return resp;
      })(),
    );
    return;
  }

  // Capas/imagens do Storage: mostra a guardada e revalida atrás.
  if (url.hostname.endsWith(".supabase.co") && url.pathname.includes("/storage/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_IMAGENS);
        const guardada = await cache.match(req);
        const rede = fetch(req)
          .then((resp) => {
            if (resp.ok) cache.put(req, resp.clone());
            return resp;
          })
          .catch(() => guardada);
        return guardada || rede;
      })(),
    );
  }
});

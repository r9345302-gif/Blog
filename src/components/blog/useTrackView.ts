import { useEffect } from "react";
import { sessionId } from "@/lib/api";
import { TempoEngajado, deveContarVisita } from "@/lib/track-view";

/**
 * Registra uma visita anônima com o tempo engajado (aba visível), enviada
 * ao sair. Correções de 29/12/2026, depois de o painel mostrar médias de
 * poucos segundos que não eram leitura:
 * - prerender especulativo (hover/toque) não conta até a página abrir de
 *   verdade (`prerenderingchange`); descartado sem abrir, nunca conta;
 * - o próprio admin não conta: entrar no painel marca este navegador com
 *   `pauta-nao-contar` e as visitas dele saem da estatística;
 * - bots e previews (WhatsApp etc.) não contam;
 * - o tempo pausa com a aba oculta e retoma ao voltar (antes, trocar de
 *   aba encerrava a visita e voltar não contava mais nada);
 * - o envio usa fetch com keepalive direto no RPC: o import dinâmico do
 *   cliente Supabase no pagehide era morto pelo navegador ao fechar a aba,
 *   perdendo justamente as leituras longas de quem fecha no fim.
 */
export function useTrackView(postId: string, path: string) {
  useEffect(() => {
    if (!postId || postId.startsWith("p")) return;
    let limpar: (() => void) | null = null;
    let cancelado = false;

    const comecar = () => {
      if (cancelado || limpar) return;
      const naoContar = (() => {
        try {
          return localStorage.getItem("pauta-nao-contar") === "1";
        } catch {
          return false;
        }
      })();
      if (
        !deveContarVisita({
          userAgent: navigator.userAgent,
          naoContar,
          prerenderizando: false,
        })
      )
        return;

      const tempo = new TempoEngajado(Date.now(), document.visibilityState === "visible");
      let sent = false;
      const send = () => {
        if (sent) return;
        sent = true;
        const payload = {
          _post_id: postId,
          _path: path,
          _session: sessionId(),
          _seconds: tempo.segundos(Date.now()),
          _referrer: document.referrer || null,
        };
        const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
        const key = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
          import.meta.env["VITE_SUPABASE_ANON_KEY"]) as string | undefined;
        if (url && key) {
          void fetch(`${url}/rest/v1/rpc/track_view`, {
            method: "POST",
            keepalive: true,
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          }).catch(() => {});
        } else {
          void import("@/lib/supabase").then(({ supabase }) =>
            supabase?.rpc("track_view", payload),
          );
        }
      };
      const onVisibility = () =>
        tempo.mudouVisibilidade(Date.now(), document.visibilityState === "visible");
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("pagehide", send);
      limpar = () => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("pagehide", send);
        send();
      };
    };

    const doc = document as Document & { prerendering?: boolean };
    if (doc.prerendering) {
      document.addEventListener("prerenderingchange", comecar, { once: true });
    } else {
      comecar();
    }
    return () => {
      cancelado = true;
      document.removeEventListener("prerenderingchange", comecar);
      limpar?.();
    };
  }, [postId, path]);
}

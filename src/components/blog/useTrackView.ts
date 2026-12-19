import { useEffect } from "react";
import { sessionId } from "@/lib/api";

/** Records one anonymous view with the time spent, sent when the reader leaves. */
export function useTrackView(postId: string, path: string) {
  useEffect(() => {
    if (postId.startsWith("p")) return;
    const start = Date.now();
    let sent = false;
    const send = () => {
      if (sent) return;
      sent = true;
      // O cliente Supabase só é baixado na hora de enviar a visita (saída da
      // página), nunca no carregamento do artigo.
      void import("@/lib/supabase").then(({ supabase }) =>
        supabase?.rpc("track_view", {
          _post_id: postId,
          _path: path,
          _session: sessionId(),
          _seconds: Math.round((Date.now() - start) / 1000),
          _referrer: document.referrer || null,
        }),
      );
    };
    const onHide = () => document.visibilityState === "hidden" && send();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", send);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", send);
      send();
    };
  }, [postId, path]);
}

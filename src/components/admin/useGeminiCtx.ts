import { supabase } from "@/lib/supabase";
import type { Ctx, PipelineNiche } from "@/lib/pipeline-core";

/**
 * Builds a pipeline context for manual runs from the admin panel (uses the admin's session).
 * A chave é a do próprio nicho (cada assunto tem a sua cota); não existe chave geral.
 */
export async function buildCtx(niche: PipelineNiche): Promise<Ctx> {
  const db = supabase!;
  const [{ data: ownKey }, { data: settings }] = await Promise.all([
    db.from("niche_api_keys").select("api_key,model").eq("niche_id", niche.id).maybeSingle(),
    db.from("site_settings").select("*").eq("id", 1).single(),
  ]);
  const apiKey = String(ownKey?.api_key ?? "").trim();
  if (!apiKey) throw new Error(`Cadastre a chave do Gemini deste nicho (${niche.name}) em nicho → Inteligência artificial.`);
  return {
    db,
    gemini: { apiKey, model: String(ownKey?.model ?? "").trim() || "gemini-2.5-flash" },
    niche,
    settings,
    source: "admin",
  };
}

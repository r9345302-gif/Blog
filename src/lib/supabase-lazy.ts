import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase sob demanda.
 *
 * As páginas públicas são pré-renderizadas e os dados já vêm serializados no
 * HTML: na abertura, nenhuma consulta roda (o cache do React Query está
 * fresco). Importar o cliente estaticamente fazia o navegador baixar e
 * interpretar ~71 KB (gzip) de supabase-js em toda página, antes de a
 * página responder. Aqui ele só é baixado quando uma consulta realmente
 * acontece — navegação para outra rota, busca, comentários ou admin.
 */
let load: Promise<SupabaseClient | null> | null = null;

export function getSupabase(): Promise<SupabaseClient | null> {
  if (!load) {
    const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    const key = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
      import.meta.env["VITE_SUPABASE_ANON_KEY"]) as string | undefined;
    // Sem configuração, nem baixa o cliente: o site usa o conteúdo de exemplo.
    load = url && key ? import("./supabase").then((m) => m.supabase) : Promise.resolve(null);
  }
  return load;
}

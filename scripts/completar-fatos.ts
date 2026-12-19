/**
 * Gancho temporário (pedido do Augusto em 2026-12-19): completar o bloco
 * "O tema em números" dos artigos já publicados com menos de 3 dados,
 * extraindo só números literais do próprio texto (completarHeroFacts).
 * Roda em lotes a cada rodada do robô, fora da cadência (não publica
 * artigo novo, só completa hero_facts). Post sem 3 números sustentáveis
 * no texto fica como está e é logado — nunca inventar dado.
 *
 * Remoção: quando o log disser que não resta nenhum, apagar este arquivo,
 * a chamada em scripts/generate.ts e scripts/tests/completar-fatos.check.ts.
 */
import { completarHeroFacts, normalizeFacts, type HeroFact } from "../src/lib/pipeline-core.ts";

const LOTE = 6;

interface PostFatos {
  id: string;
  slug: string;
  title: string;
  niche_id: string;
  content: string;
  hero_facts?: unknown;
}


export async function completarFatosAntigos(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any,
): Promise<{ atualizados: number; restantes: number; semSustento: string[] }> {
  const { data: posts, error } = await db
    .from("posts")
    .select("id,slug,title,niche_id,content,hero_facts")
    .eq("status", "published")
    .order("published_at", { ascending: true })
    .limit(200);
  if (error) throw error;
  // Inclui quem tem 3 mas com dado fraco/genérico (ano solto, número por
  // extenso, label vazio): normalizeFacts reprova e o completador refaz.
  const pendentes = ((posts ?? []) as PostFatos[]).filter(
    (p) => normalizeFacts(p.hero_facts, p.content ?? "").length < 3,
  );
  if (!pendentes.length) {
    console.log("📌 FATOS: nenhum artigo publicado com menos de 3 dados; gancho pode ser removido.");
    return { atualizados: 0, restantes: 0, semSustento: [] };
  }
  const { data: keyRows } = await db.from("niche_api_keys").select("niche_id,api_key,model");
  const keys = new Map<string, { apiKey: string; model: string }>();
  for (const k of keyRows ?? []) {
    const apiKey = String(k.api_key ?? "").trim();
    if (k.niche_id && apiKey)
      keys.set(k.niche_id, { apiKey, model: String(k.model ?? "").trim() || "gemini-2.5-flash" });
  }
  const qualquerChave = [...keys.values()][0];
  let atualizados = 0;
  const semSustento: string[] = [];
  let tentativas = 0;
  for (const post of pendentes) {
    if (atualizados >= LOTE || tentativas >= pendentes.length) break;
    tentativas++;
    const gemini = keys.get(post.niche_id) ?? qualquerChave;
    if (!gemini) {
      console.log("📌 FATOS: sem chave do Gemini cadastrada; nada feito nesta rodada.");
      break;
    }
    let fatos: HeroFact[] = [];
    try {
      fatos = await completarHeroFacts(gemini, post.title, post.content ?? "", post.hero_facts);
    } catch (e) {
      console.log(`📌 FATOS: falha ao completar ${post.slug}: ${e instanceof Error ? e.message : e}`);
      continue;
    }
    if (fatos.length < 3) {
      semSustento.push(post.slug);
      console.log(
        `📌 FATOS: ${post.slug} sem 3 números sustentáveis no texto (${fatos.length}/3); mantido como está.`,
      );
      continue;
    }
    const { error: upErr } = await db
      .from("posts")
      .update({ hero_facts: fatos })
      .eq("id", post.id)
      .eq("status", "published");
    if (upErr) {
      console.log(`📌 FATOS: erro ao gravar ${post.slug}: ${upErr.message}`);
      continue;
    }
    atualizados++;
    console.log(
      `📌 FATOS: ${post.slug} completado para 3 dados (${fatos.map((f) => f.value).join(" · ")}).`,
    );
  }
  const restantes = pendentes.length - atualizados;
  console.log(
    `📌 FATOS: ${atualizados} artigo(s) completado(s) nesta rodada; restam ${restantes} com menos de 3 dados.`,
  );
  return { atualizados, restantes, semSustento };
}

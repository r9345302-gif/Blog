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

/**
 * Ajuste pontual (aprovado em 2026-12-21): dois artigos enriquecidos em
 * 2026-12-21 ficaram com o bloco de dados reaproveitando número antigo
 * fraco, porque a extração era do texto inteiro. Aqui o bloco é refeito
 * só com números do trecho novo enriquecido (exemplo fictício declarado,
 * conta conferível), validados literalmente contra o conteúdo publicado
 * via normalizeFacts. Idempotente: só age enquanto o marcador fraco
 * estiver no bloco; depois do ajuste, nunca mais toca nesses artigos e
 * não duplica o enriquecimento (só hero_facts muda).
 */
export const AJUSTES_DADOS_FRACOS: Record<
  string,
  { marcadores: string[]; fatos: HeroFact[] }
> = {
  "como-organizar-financas-sem-planilhas": {
    marcadores: ["5 a 6"],
    fatos: [
      { value: "R$ 1.540", label: "Contas fixas no exemplo de renda de R$ 2.800, 55% do total" },
      { value: "R$ 420", label: "Reserva mensal do exemplo, 15% da renda, separada no dia do salário" },
      { value: "15 minutos", label: "Conferência semanal do papel na geladeira, sem planilha" },
    ],
  },
  "dividas-caras-e-baratas-qual-credor-pagar-primeiro": {
    marcadores: ["300%", "130%"],
    fatos: [
      { value: "R$ 300", label: "Juros de um mês da dívida de R$ 2.000 a 15% no exemplo fictício" },
      { value: "R$ 60", label: "Juros da mesma dívida renegociada a 3% ao mês no exemplo" },
      { value: "R$ 240", label: "Diferença mensal entre a dívida cara e a barata no exemplo" },
    ],
  },
};

/** true se o bloco atual ainda carrega o número fraco antigo do ajuste. */
export function precisaAjusteDados(slug: string, heroFacts: unknown): boolean {
  const ajuste = AJUSTES_DADOS_FRACOS[slug];
  if (!ajuste || !Array.isArray(heroFacts)) return false;
  const valores = heroFacts.map((f) =>
    String((f as { value?: unknown })?.value ?? ""),
  );
  return ajuste.marcadores.some((m) => valores.some((v) => v.includes(m)));
}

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
  // Ajustes pontuais primeiro: são determinísticos e não gastam Gemini.
  const pendentes = ((posts ?? []) as PostFatos[])
    .filter(
      (p) =>
        precisaAjusteDados(p.slug, p.hero_facts) ||
        normalizeFacts(p.hero_facts, p.content ?? "").length < 3,
    )
    .sort(
      (a, b) =>
        Number(precisaAjusteDados(b.slug, b.hero_facts)) -
        Number(precisaAjusteDados(a.slug, a.hero_facts)),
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
    if (precisaAjusteDados(post.slug, post.hero_facts)) {
      const ajuste = AJUSTES_DADOS_FRACOS[post.slug]!;
      const validados = normalizeFacts(ajuste.fatos, post.content ?? "");
      if (validados.length < 3) {
        console.log(
          `📌 FATOS: ajuste de ${post.slug} não validou 3 dados no texto publicado (${validados.length}/3); mantido como está.`,
        );
        continue;
      }
      const { error: upErr } = await db
        .from("posts")
        .update({ hero_facts: validados })
        .eq("id", post.id)
        .eq("status", "published");
      if (upErr) {
        console.log(`📌 FATOS: erro ao ajustar dados de ${post.slug}: ${upErr.message}`);
        continue;
      }
      atualizados++;
      console.log(
        `📌 FATOS: ${post.slug} bloco refeito com dados do trecho enriquecido (${validados.map((f) => f.value).join(" · ")}).`,
      );
      continue;
    }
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

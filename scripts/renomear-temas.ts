/**
 * Gancho temporário (pedido do Augusto em 2026-12-19): renomear os temas
 * (nichos) com nomes criativos, mantendo slug/URL. Atualiza `niches.name` e
 * `niches.description` por slug, de forma idempotente — rodar de novo não
 * muda nada. A descrição continua citando o público do tema para não perder
 * compreensão nem busca. Os nomes de exibição do site também vivem em
 * src/data/assuntos.ts (nome_curto), já atualizados no mesmo commit.
 *
 * Remoção: quando o log disser que todos já estão renomeados, apagar este
 * arquivo, a chamada em scripts/generate.ts e o teste.
 */

export const TEMAS_RENOMEADOS: Record<string, { nome: string; descricao: string }> = {
  "financas-para-quem-mora-sozinho": {
    nome: "Meu canto, minhas contas",
    descricao:
      "Para quem mora sozinho: aluguel, contas da casa e reserva sem dividir com ninguém, sem viver no limite.",
  },
  "financas-para-neurodivergentes": {
    nome: "Carteira em foco",
    descricao:
      "Sistemas de dinheiro que respeitam o seu cérebro: TDAH, impulsividade e culpa fora da equação.",
  },
  "financas-para-casais": {
    nome: "Dois bolsos, um plano",
    descricao:
      "Para casais: dinheiro a dois sem briga, metas em comum e contas divididas com justiça.",
  },
  "financas-para-familias": {
    nome: "Família no azul",
    descricao:
      "Para famílias: filhos, pais idosos e a reserva que protege a casa inteira, sem sair do azul.",
  },
  "financas-para-autonomos": {
    nome: "PJ sem drama",
    descricao:
      "Para autônomos e PJ: renda variável com vida estável, pró-labore, impostos e reserva.",
  },
  "sair-das-dividas": {
    nome: "Adeus, dívida",
    descricao:
      "Sair das dívidas em passos pequenos: mapear, negociar e não voltar, na ordem certa.",
  },
  "primeiros-passos": {
    nome: "Dinheiro do zero",
    descricao:
      "Primeiros passos com dinheiro: primeiro salário, primeira reserva e primeiro orçamento, sem tropeçar.",
  },
  "financas-para-introvertidos": {
    nome: "Bolso sem plateia",
    descricao:
      "Para introvertidos: trabalho, reuniões e dinheiro sem precisar virar outra pessoa.",
  },
};

type Db = { from: (table: string) => any };

export async function renomearTemas(
  db: Db,
  log: (msg: string) => void = console.log,
): Promise<{ atualizados: number }> {
  const { data: niches, error } = await db.from("niches").select("id,name,slug,description");
  if (error) throw new Error(`renomear temas: ${error.message}`);
  let atualizados = 0;
  for (const niche of niches ?? []) {
    const alvo = TEMAS_RENOMEADOS[niche.slug];
    if (!alvo) continue;
    if (niche.name === alvo.nome && niche.description === alvo.descricao) continue;
    const { error: updateError } = await db
      .from("niches")
      .update({ name: alvo.nome, description: alvo.descricao })
      .eq("id", niche.id);
    if (updateError) throw new Error(`renomear temas: ${updateError.message}`);
    atualizados++;
    log(`📌 TEMAS: "${niche.name}" (${niche.slug}) renomeado para "${alvo.nome}".`);
  }
  if (!atualizados) {
    log("📌 TEMAS: todos os temas já estão com os nomes novos; gancho pode ser removido.");
  }
  return { atualizados };
}

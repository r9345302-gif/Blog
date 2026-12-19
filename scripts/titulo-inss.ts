/**
 * Gancho temporário (2026-12-19): reescreve título/meta do artigo de INSS
 * para casar com a consulta real do Search Console ("pj paga inss").
 * Idempotente e só manutenção: não publica artigo novo nem fura a cadência.
 * Remover após a confirmação ao vivo (este arquivo, a chamada em
 * generate.ts e scripts/tests/titulo-inss.check.ts).
 */
export const INSS_SLUG = "inss-pro-labore-quanto-pagar";
export const INSS_TITULO = "PJ paga INSS? Quanto custa no pró-labore e como recolher";
// Números já presentes no artigo (alíquotas de 11% e 20%, opção MEI).
export const INSS_META =
  "Sim: quem retira pró-labore recolhe INSS. Veja quanto custa nas alíquotas de 11% e 20%, quando o MEI basta e como emitir a guia sem sufocar o caixa.";

export type PostTitulo = { id: string; title: string; meta_description: string };

export function precisaAtualizar(post: PostTitulo | null): boolean {
  return !!post && (post.title !== INSS_TITULO || post.meta_description !== INSS_META);
}

type Db = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: string) => {
        maybeSingle: () => Promise<{ data: PostTitulo | null; error: { message: string } | null }>;
      };
    };
    update: (vals: Record<string, string>) => {
      eq: (col: string, val: string) => Promise<{ error: { message: string } | null }>;
    };
  };
};

export async function atualizarTituloInss(db: Db): Promise<string> {
  const { data: post, error } = await db
    .from("posts")
    .select("id,title,meta_description")
    .eq("slug", INSS_SLUG)
    .maybeSingle();
  if (error) return `📌 TÍTULO INSS: erro ao ler o artigo (${error.message}); nada alterado.`;
  if (!post) return `📌 TÍTULO INSS: artigo ${INSS_SLUG} não encontrado; nada alterado.`;
  if (!precisaAtualizar(post))
    return `📌 TÍTULO INSS: já atualizado em rodada anterior ("${INSS_TITULO}").`;
  const { error: upErr } = await db
    .from("posts")
    .update({ title: INSS_TITULO, meta_description: INSS_META })
    .eq("id", post.id);
  if (upErr) return `📌 TÍTULO INSS: erro ao atualizar (${upErr.message}); nada alterado.`;
  return `📌 TÍTULO INSS: título/meta atualizados para "${INSS_TITULO}" (slug ${INSS_SLUG} mantido).`;
}

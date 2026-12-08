/**
 * De onde vêm as imagens do artigo, por nicho (`niches.image_source`):
 *
 * - `auto` (ou vazio): no modo Fontes de referência, usa a imagem da página original;
 * - `stock`: banco gratuito (Pexels/Unsplash) — nunca a imagem do blog de referência;
 * - `ai`: capa gerada por IA — a imagem da fonte não é usada;
 * - `none`: sem capa (capa de cores) — a imagem da fonte não é usada.
 *
 * A escolha vale para a capa e para as imagens do corpo. Fonte única dessa decisão, para que
 * os três passos do robô (capa da fonte, banco e IA) não disputem o mesmo artigo.
 */

export type ImageSource = "auto" | "none" | "stock" | "ai";

/** A capa pode vir da página de referência? Só no modo "auto" (comportamento clássico do modo fontes). */
export function usesSourceCover(imageSource?: string | null): boolean {
  return !imageSource || imageSource === "auto";
}

/**
 * As imagens do corpo podem vir da página de referência? Sim no "auto"; também no "none", que
 * desliga só a capa. Com "stock" ou "ai" o leitor escolheu outra origem e o miolo não puxa
 * imagens do outro blog.
 */
export function usesSourceBodyImages(imageSource?: string | null): boolean {
  return !imageSource || imageSource === "auto" || imageSource === "none";
}

/**
 * O banco de fotos deve (re)colocar a capa deste artigo? Sim quando o nicho pede banco e a capa
 * está vazia ou ainda é uma capa da fonte ("Imagem: dominio"). Assim, ao trocar a opção para
 * Pexels/Unsplash, os artigos já reescritos trocam de capa uma única vez — depois o crédito passa
 * a ser "Foto: ... / Pexels" e o artigo sai da fila.
 */
export function stockReplacesCover(
  post: { cover_url?: string | null; cover_credit?: string | null },
  imageSource?: string | null,
): boolean {
  if (imageSource !== "stock") return false;
  if (!post.cover_url) return true;
  return /^Imagem:/i.test(String(post.cover_credit ?? ""));
}

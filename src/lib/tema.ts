/**
 * Tema claro/escuro — uma única fonte de verdade.
 *
 * Chave e valores usados em TODOS os lugares (não pode divergir):
 * - chave: "tema"
 * - valores: "escuro" | "claro"
 * O script inline de `src/routes/__root.tsx` e o `public/theme-init.js`
 * (caso um dia seja carregado) usam a mesma chave e os mesmos valores.
 *
 * Por que existe `aplicarTemaSalvo()` além do script inline?
 * O script inline roda antes da primeira pintura e coloca `.dark` no <html>,
 * mas o React reconcilia o <html> na hidratação e pode remover essa classe
 * (o <html> renderizado pelo React não tem className) — foi assim que o
 * tema escuro escolhido voltava ao claro em todo reload. Reaplicar o tema
 * salvo num useEffect depois da hidratação é o que faz a escolha persistir
 * de verdade.
 */

export const CHAVE_TEMA = "tema";

/** O tema salvo é escuro? Sem preferência salva, segue o sistema. */
export function temaEscuroSalvo(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const salvo = window.localStorage.getItem(CHAVE_TEMA);
    if (salvo === "escuro") return true;
    if (salvo === "claro") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

/** Aplica o tema salvo (ou o do sistema) ao <html> e devolve se ficou escuro. */
export function aplicarTemaSalvo(): boolean {
  if (typeof document === "undefined") return false;
  const escuro = temaEscuroSalvo();
  document.documentElement.classList.toggle("dark", escuro);
  return escuro;
}

/** Inverte o tema, salva a escolha e avisa as outras instâncias do botão. */
export function alternarTema(): boolean {
  const novo = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", novo);
  try {
    window.localStorage.setItem(CHAVE_TEMA, novo ? "escuro" : "claro");
  } catch {
    /* modo privado */
  }
  window.dispatchEvent(new CustomEvent("tema-mudou", { detail: novo }));
  return novo;
}

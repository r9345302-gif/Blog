import { useCallback, useEffect, useState } from "react";

/**
 * Salvos para ler depois — só neste navegador, sem cadastro e sem banco.
 * A chave por artigo (`pauta:salvo:<slug>`) já existia no botão Salvar do
 * artigo e no filtro "Salvos" do arquivo; aqui ela ganha um dono único para
 * a header (contador), a home, o "Comece por aqui" e o artigo concordarem.
 */
const PREFIXO = "pauta:salvo:";
const EVENTO = "pauta:salvos-mudaram";

export function listarSalvos(): string[] {
  try {
    const slugs: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const chave = localStorage.key(i);
      if (chave?.startsWith(PREFIXO) && localStorage.getItem(chave) === "1") {
        slugs.push(chave.slice(PREFIXO.length));
      }
    }
    return slugs;
  } catch {
    return [];
  }
}

export function estaSalvo(slug: string): boolean {
  try {
    return localStorage.getItem(`${PREFIXO}${slug}`) === "1";
  } catch {
    return false;
  }
}

/** Alterna o salvo. Retorna o novo estado, ou null se o navegador recusou gravar. */
export function alternarSalvo(slug: string): boolean | null {
  const novo = !estaSalvo(slug);
  try {
    if (novo) localStorage.setItem(`${PREFIXO}${slug}`, "1");
    else localStorage.removeItem(`${PREFIXO}${slug}`);
  } catch {
    return null;
  }
  window.dispatchEvent(new CustomEvent(EVENTO));
  return novo;
}

/** Lista reativa de slugs salvos (vazia no SSR/pré-render, completa após montar). */
export function useSalvos(): string[] {
  const [salvos, setSalvos] = useState<string[]>([]);
  useEffect(() => {
    const atualizar = () => setSalvos(listarSalvos());
    atualizar();
    window.addEventListener(EVENTO, atualizar);
    window.addEventListener("storage", atualizar);
    return () => {
      window.removeEventListener(EVENTO, atualizar);
      window.removeEventListener("storage", atualizar);
    };
  }, []);
  return salvos;
}

export function useSalvo(slug: string): [boolean, () => boolean | null] {
  const salvos = useSalvos();
  const alternar = useCallback(() => alternarSalvo(slug), [slug]);
  return [salvos.includes(slug), alternar];
}

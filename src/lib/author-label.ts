/** Nome do tipo de perfil, como aparece para o leitor. */
export function kindLabel(kind: string): string {
  return kind === "pessoa" ? "Pessoa" : kind === "assistente_ia" ? "Assistente de IA" : "Equipe editorial";
}

/**
 * Função cadastrada no perfil, mas só quando acrescenta informação — se for igual
 * ao tipo do perfil ("Equipe editorial"), não repete na tela.
 */
export function extraRole(a: { kind: string; role_label?: string | null }): string {
  const role = (a.role_label ?? "").trim();
  return role && role.toLowerCase() !== kindLabel(a.kind).toLowerCase() ? role : "";
}

/** Linha abaixo do nome do perfil: "Equipe editorial · Redação". */
export function authorSubtitle(a: { kind: string; role_label?: string | null }): string {
  const role = extraRole(a);
  return role ? `${kindLabel(a.kind)} · ${role}` : kindLabel(a.kind);
}

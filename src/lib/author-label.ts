/** Nome do tipo de perfil, como aparece para o leitor. */
export function kindLabel(kind: string): string {
  return kind === "pessoa" ? "Pessoa" : kind === "assistente_ia" ? "Assistente de IA" : "Equipe editorial";
}

/**
 * Linha abaixo do nome do perfil ("Equipe editorial · Redação"), sem repetir
 * quando a função cadastrada é igual ao tipo do perfil.
 */
export function authorSubtitle(a: { kind: string; role_label?: string | null }): string {
  const kind = kindLabel(a.kind);
  const role = (a.role_label ?? "").trim();
  return role && role.toLowerCase() !== kind.toLowerCase() ? `${kind} · ${role}` : kind;
}

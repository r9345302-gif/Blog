/**
 * Compatibilidade: a lógica de grupos saiu daqui e foi para `src/lib/taxonomy.ts`,
 * que combina o banco com os arquivos de dados (`src/data/grupos.ts` e
 * `src/data/assuntos.ts`). Este arquivo só reexporta, para não quebrar import antigo.
 */
export { navLabel, groupNiches } from "@/lib/taxonomy";

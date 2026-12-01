/** Public authors only. Failures must not silently produce a partial author list. */
export async function activeAuthorSlugs(db: { from: (table: string) => any }): Promise<string[]> {
  const slugs: string[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("authors").select("slug").eq("active", true).order("slug").range(offset, offset + 499);
    if (error) throw new Error(`Autores: ${error.message}. Confira supabase/patches/008-autores.sql (ANTES do código).`);
    slugs.push(...data.map((a: { slug: string }) => a.slug));
    if (data.length < 500) return slugs;
  }
}

export function missingAuthorPages(slugs: string[], files: string[]): string[] {
  const found = new Set(files.flatMap((file) => {
    const match = file.match(/\/autor\/([^/]+)\/index\.html$/) ?? file.match(/\/autor\/([^/]+)\.html$/);
    return match ? [decodeURIComponent(String(match[1]))] : [];
  }));
  return slugs.filter((slug) => !found.has(slug));
}
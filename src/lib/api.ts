import { queryOptions } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { defaultSettings } from "./sample-defaults";
import type { Author, Comment, Niche, Post, SiteSettings, Tag } from "./types";
import {
  adjacentPosts,
  topNicheTags,
  type NavigationKey,
  type PostNavigation,
  type RelatedPost,
} from "./related";

/**
 * Posts/nichos de exemplo só existem para o modo demonstração (sem banco configurado). Ficam em um
 * chunk separado, baixado sob demanda: no site de verdade eles não pesam no carregamento.
 */
type SampleData = typeof import("./sample-data");
let sampleLoad: Promise<SampleData> | null = null;
const loadSample = () => (sampleLoad ??= import("./sample-data"));

const POST_COLS =
  "id,niche_id,title,slug,excerpt,meta_description,author_name,author_id,author:authors(slug,name,kind,role_label,avatar_url),status,featured,word_count,published_at,created_at,updated_at,cover_url,cover_thumb_url,cover_alt,cover_credit,hero_facts,niche:niches(id,name,slug,color),post_tags(tags(id,name,slug))";

type RawPost = Omit<Post, "tags"> & { post_tags?: { tags: Tag | null }[]; content?: string };

function normalize(p: RawPost): Post {
  const { post_tags, ...rest } = p;
  return {
    ...rest,
    content: p.content ?? "",
    tags: (post_tags ?? []).map((pt) => pt.tags).filter(Boolean) as Tag[],
  } as Post;
}

/**
 * Erro de leitura no servidor (build / pré-renderização) NÃO pode virar conteúdo de exemplo nem página vazia
 * publicada: o build precisa falhar (e o site antigo continua no ar). No navegador, o site apenas degrada.
 * Dados de exemplo só aparecem quando o Supabase não está configurado (sem as variáveis de ambiente).
 */
const isServer = typeof window === "undefined";
function onReadError<T>(what: string, message: string, fallback: T): T {
  if (isServer) throw new Error(`[api] falha ao ler ${what}: ${message}`);
  console.warn(`[api] ${what} indisponível:`, message);
  return fallback;
}

// Colunas de nichos que o visitante pode ler (o banco bloqueia as demais: prompts, agenda do robô e erros ficam só para o admin).
const NICHE_PUBLIC_COLS = "id,name,slug,description,color,sort_order,active";

export async function fetchSettings(): Promise<SiteSettings> {
  if (!supabase) return defaultSettings;
  const { data, error } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error)
    return onReadError<SiteSettings>("configurações do site", error.message, defaultSettings);
  return data ? { ...defaultSettings, ...data } : defaultSettings;
}

export async function fetchNiches(): Promise<Niche[]> {
  if (!supabase) return (await loadSample()).sampleNiches;
  const { data, error } = await supabase
    .from("niches")
    .select(NICHE_PUBLIC_COLS)
    .eq("active", true)
    .order("sort_order")
    .order("name");
  if (error) return onReadError<Niche[]>("nichos", error.message, []);
  return data as Niche[];
}

interface PostFilter {
  limit?: number;
  offset?: number;
  nicheId?: string | undefined;
  tagSlug?: string;
  authorId?: string;
  search?: string;
}

async function samplePostsFiltered(f: PostFilter, limit: number, offset: number): Promise<Post[]> {
  const { samplePosts } = await loadSample();
  let list = samplePosts;
  if (f.authorId) list = list.filter((p) => p.author_id === f.authorId);
  if (f.nicheId) list = list.filter((p) => p.niche_id === f.nicheId);
  if (f.tagSlug) list = list.filter((p) => p.tags?.some((t) => t.slug === f.tagSlug));
  if (f.search) {
    const q = f.search.toLowerCase();
    list = list.filter((p) => (p.title + p.excerpt).toLowerCase().includes(q));
  }
  return list.slice(offset, offset + limit);
}

export async function fetchPosts(f: PostFilter = {}): Promise<Post[]> {
  const limit = f.limit ?? 12;
  const offset = f.offset ?? 0;
  if (!supabase) return samplePostsFiltered(f, limit, offset);
  let cols = POST_COLS;
  if (f.tagSlug) cols = cols.replace("post_tags(tags(", "post_tags!inner(tags!inner(");
  let q = supabase
    .from("posts")
    .select(cols)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (f.authorId) q = q.eq("author_id", f.authorId);
  if (f.nicheId) q = q.eq("niche_id", f.nicheId);
  if (f.tagSlug) q = q.eq("post_tags.tags.slug", f.tagSlug);
  if (f.search)
    q = q.or(
      `title.ilike.%${f.search.replace(/[%,()]/g, " ")}%,excerpt.ilike.%${f.search.replace(/[%,()]/g, " ")}%`,
    );
  const { data, error } = await q;
  if (error) return onReadError<Post[]>("posts", error.message, []);
  return (data as unknown as RawPost[]).map(normalize);
}

export async function fetchPost(slug: string): Promise<Post | null> {
  if (!supabase) return (await loadSample()).samplePosts.find((p) => p.slug === slug) ?? null;
  const { data, error } = await supabase
    .from("posts")
    .select(POST_COLS + ",content")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) return onReadError<Post | null>("post", error.message, null);
  return data ? normalize(data as unknown as RawPost) : null;
}

export async function fetchTag(slug: string): Promise<Tag | null> {
  if (!supabase) {
    const { samplePosts } = await loadSample();
    for (const p of samplePosts) {
      const t = p.tags?.find((x) => x.slug === slug);
      if (t) return t;
    }
    return null;
  }
  const { data, error } = await supabase.from("tags").select("*").eq("slug", slug).maybeSingle();
  if (error) return onReadError<Tag | null>("tag", error.message, null);
  return (data as Tag) ?? null;
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("comments")
    .select("*")
    .eq("post_id", postId)
    .order("created_at");
  if (error) throw error;
  return data as Comment[];
}

/**
 * Quantos artigos publicados cada assunto tem. Serve para o contador das páginas de
 * assunto, o "em breve" e a grade "Todos os assuntos" da home.
 *
 * É uma contagem exata por assunto (cabeçalho `head: true`, sem baixar linhas): oito ou
 * vinte consultas leves, paralelas, com cache de 5 minutos pelo React Query.
 */
export async function fetchNicheCounts(niches: { id: string }[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (!supabase) {
    const { samplePosts } = await loadSample();
    for (const n of niches) out[n.id] = samplePosts.filter((p) => p.niche_id === n.id).length;
    return out;
  }
  await Promise.all(
    niches.map(async (n) => {
      const { count, error } = await supabase!
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .eq("niche_id", n.id);
      out[n.id] = error ? 0 : (count ?? 0);
    }),
  );
  return out;
}

export const nicheCountsQuery = (niches: { id: string }[]) =>
  queryOptions({
    queryKey: ["niche-counts", niches.map((n) => n.id).join(",")],
    queryFn: () => fetchNicheCounts(niches),
    staleTime: 5 * 60_000,
  });

/** Tag com o total do site inteiro (não só de um assunto) — é o número que a página da tag mostra. */
export interface TagCount {
  slug: string;
  name: string;
  total: number;
  /** Slugs dos assuntos em que a tag aparece. */
  assuntos: string[];
}

/**
 * Conta quantas vezes cada tag aparece nos artigos publicados, somando o site todo.
 * Uma passada paginada; o resultado é cacheado por 5 minutos.
 */
export async function fetchTagCounts(): Promise<TagCount[]> {
  const acc = new Map<string, TagCount>();
  const add = (slug: string, name: string, assunto: string) => {
    const row = acc.get(slug) ?? { slug, name, total: 0, assuntos: [] };
    row.total += 1;
    if (assunto && !row.assuntos.includes(assunto)) row.assuntos.push(assunto);
    acc.set(slug, row);
  };

  if (!supabase) {
    const { samplePosts } = await loadSample();
    for (const p of samplePosts)
      for (const t of p.tags ?? []) add(t.slug, t.name, p.niche?.slug ?? "");
    return [...acc.values()].sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"),
    );
  }

  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase!
      .from("posts")
      .select("niche:niches(slug),post_tags(tags(slug,name))")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) return onReadError<TagCount[]>("tags do site", error.message, []);
    const rows = (data ?? []) as unknown as {
      niche?: { slug: string } | null;
      post_tags?: { tags: { slug: string; name: string } | null }[] | null;
    }[];
    for (const row of rows) {
      for (const pt of row.post_tags ?? []) {
        if (pt.tags) add(pt.tags.slug, pt.tags.name, row.niche?.slug ?? "");
      }
    }
    if (rows.length < pageSize) break;
  }
  return [...acc.values()].sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"),
  );
}

export const tagCountsQuery = () =>
  queryOptions({ queryKey: ["tag-counts"], queryFn: fetchTagCounts, staleTime: 5 * 60_000 });

export const settingsQuery = () =>
  queryOptions({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: 60_000 });
export const nichesQuery = () =>
  queryOptions({ queryKey: ["niches"], queryFn: fetchNiches, staleTime: 60_000 });
export const postsQuery = (f: PostFilter = {}) =>
  queryOptions({ queryKey: ["posts", f], queryFn: () => fetchPosts(f), staleTime: 30_000 });
export const postQuery = (slug: string) =>
  queryOptions({ queryKey: ["post", slug], queryFn: () => fetchPost(slug), staleTime: 30_000 });

export async function fetchNicheTagStats(nicheId: string) {
  if (!supabase) {
    const { samplePosts } = await loadSample();
    return topNicheTags(samplePosts.filter((post) => post.niche_id === nicheId));
  }

  const taggedPosts: { tags: Tag[] }[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("posts")
      .select("post_tags(tags(id,name,slug))")
      .eq("niche_id", nicheId)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) return onReadError("tags do nicho", error.message, []);
    const rows = (data ?? []) as unknown as { post_tags?: { tags: Tag | null }[] | null }[];
    taggedPosts.push(
      ...rows.map((row) => ({
        tags: (row.post_tags ?? [])
          .map((item) => item.tags)
          .filter((tag): tag is Tag => tag !== null),
      })),
    );
    if (rows.length < pageSize) return topNicheTags(taggedPosts);
  }
}

export const nicheTagStatsQuery = (nicheId: string) =>
  queryOptions({
    queryKey: ["niche-tag-stats", nicheId],
    queryFn: () => fetchNicheTagStats(nicheId),
    staleTime: 60_000,
  });

export async function fetchAdjacentPosts(current: NavigationKey): Promise<PostNavigation> {
  if (!current.niche_id || !current.published_at) return { previous: null, next: null };
  if (!supabase) return adjacentPosts(current, (await loadSample()).samplePosts);

  const db = supabase;
  const select = "id,niche_id,title,slug,excerpt,published_at";
  // Closest older/newer post, optionally restricted to the same niche.
  const one = async (
    sameNiche: boolean,
    older: boolean,
  ): Promise<{ post: RelatedPost | null; error: string | null }> => {
    let query = db
      .from("posts")
      .select(select)
      .eq("status", "published")
      .neq("id", current.id);
    if (sameNiche) query = query.eq("niche_id", current.niche_id);
    query = older
      ? query.lt("published_at", current.published_at).order("published_at", { ascending: false })
      : query.gt("published_at", current.published_at).order("published_at", { ascending: true });
    const { data, error } = await query.limit(1);
    return { post: (data?.[0] as unknown as RelatedPost | undefined) ?? null, error: error?.message ?? null };
  };
  const fail = (message: string): PostNavigation =>
    onReadError<PostNavigation>("navegação entre artigos", message, { previous: null, next: null });

  const [olderNiche, newerNiche] = await Promise.all([one(true, true), one(true, false)]);
  if (olderNiche.error) return fail(olderNiche.error);
  if (newerNiche.error) return fail(newerNiche.error);
  // Same-niche first; when the niche has no neighbour on a side, fall back
  // to the closest post on the whole site — a single-post niche would
  // otherwise leave the article with no previous/next navigation at all.
  let previous = olderNiche.post;
  let next = newerNiche.post;
  if (!previous) {
    const site = await one(false, true);
    if (site.error) return fail(site.error);
    previous = site.post;
  }
  if (!next) {
    const site = await one(false, false);
    if (site.error) return fail(site.error);
    next = site.post;
  }
  return { previous, next };
}

export const postNavigationQuery = (current: NavigationKey) =>
  queryOptions({
    queryKey: ["post-navigation", current.id, current.niche_id, current.published_at],
    queryFn: () => fetchAdjacentPosts(current),
  });

export const tagQuery = (slug: string) =>
  queryOptions({ queryKey: ["tag", slug], queryFn: () => fetchTag(slug) });

/** Total exato de artigos publicados com a tag (o contador da página não pode parar em 12). */
export async function fetchTagTotal(slug: string): Promise<number> {
  if (!supabase) {
    const { samplePosts } = await loadSample();
    return samplePosts.filter((p) => p.tags?.some((t) => t.slug === slug)).length;
  }
  const { count, error } = await supabase
    .from("posts")
    .select("id,post_tags!inner(tags!inner(slug))", { count: "exact", head: true })
    .eq("status", "published")
    .eq("post_tags.tags.slug", slug);
  return error ? 0 : (count ?? 0);
}

export const tagTotalQuery = (slug: string) =>
  queryOptions({
    queryKey: ["tag-total", slug],
    queryFn: () => fetchTagTotal(slug),
    staleTime: 5 * 60_000,
  });
export const commentsQuery = (postId: string) =>
  queryOptions({ queryKey: ["comments", postId], queryFn: () => fetchComments(postId) });

export function sessionId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("blog_sid");
  if (!id) {
    id = crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem("blog_sid", id);
  }
  return id;
}

export function formatDate(iso: string | null, lang = "pt-BR") {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(lang, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const AUTHOR_PUBLIC_COLS =
  "id,slug,name,kind,role_label,bio,avatar_url,links,disclosure,active,sort_order";
export async function fetchAuthors(): Promise<Author[]> {
  if (!supabase) return [];
  const rows: Author[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from("authors")
      .select(AUTHOR_PUBLIC_COLS)
      .eq("active", true)
      .order("sort_order")
      .order("id")
      .range(offset, offset + 499);
    if (error) return onReadError<Author[]>("autores", error.message, []);
    rows.push(...(data as Author[]));
    if (data.length < 500) return rows;
  }
}
export async function fetchAuthor(slug: string): Promise<Author | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("authors")
    .select(AUTHOR_PUBLIC_COLS)
    .eq("active", true)
    .eq("slug", slug)
    .maybeSingle();
  if (error) return onReadError<Author | null>("autor", error.message, null);
  return data as Author | null;
}
export const authorsQuery = () => queryOptions({ queryKey: ["authors"], queryFn: fetchAuthors });
export const authorQuery = (slug: string) =>
  queryOptions({ queryKey: ["author", slug], queryFn: () => fetchAuthor(slug) });

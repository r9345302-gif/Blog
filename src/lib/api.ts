import { queryOptions } from "@tanstack/react-query";
import { getSupabase } from "./supabase-lazy";
import { edicao, nomeTema, normalizarBusca, temasDaEdicao } from "./edicao";
import { ASSUNTOS } from "@/data/assuntos";
import { corrigirLinksInternos, linkContextual, removerComentariosHtml } from "./internal-links";
import { corrigirAcentos, corrigirAcentosConteudo, corrigirAcentosFatos, limparFormulaDescricao, limparResiduoFatos, limparResiduoIngles, metaExibicao, tituloExibicao } from "./seo-rules";
import { withBase } from "./utils";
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

// Colunas do cartão (listas/home/relacionados): sem meta, autor, hero_facts nem
// crédito — nada disso aparece no cartão, mas tudo era serializado no HTML de
// cada página que lista artigos. A página do artigo usa POST_COLS completa.
const CARD_COLS =
  "id,niche_id,title,slug,excerpt,word_count,published_at,updated_at,cover_url,cover_thumb_url,cover_alt,niche:niches(id,name,slug,color),post_tags(tags(id,name,slug))";

type RawPost = Omit<Post, "tags"> & { post_tags?: { tags: Tag | null }[]; content?: string };
declare const __PALAVRAS_EDICAO__: Record<string, number>;

function normalize(p: RawPost): Post {
  const { post_tags, ...rest } = p;
  const edit = edicao(p.slug, p.updated_at);
  const art = edit?.alt.startsWith("@") ? edit.alt.slice(1) : "";
  const file = `capas/${art}.webp`;
  const original = (post_tags ?? []).flatMap(({ tags: t }) => (t ? [t] : []));
  const tags = temasDaEdicao(
    p.slug,
    p.updated_at,
    original.map((t) => t.slug),
  ).map((slug) => {
    const t = original.find((t) => t.slug === slug);
    return { slug, id: t?.id ?? slug, name: nomeTema(slug, t?.name ?? slug.replaceAll("-", " ")) };
  });
  const base = {
    ...rest,
    ...(edit
      ? {
          title: edit.title,
          excerpt: edit.excerpt,
          meta_description: edit.excerpt,
          word_count:
            typeof __PALAVRAS_EDICAO__ === "undefined"
              ? p.word_count
              : (__PALAVRAS_EDICAO__[p.slug] ?? p.word_count),
          hero_facts: [],
          cover_alt: art ? "" : edit.alt,
          ...(art
            ? { cover_url: withBase(file), cover_thumb_url: "", cover_credit: "Ilustração: Pauta" }
            : {}),
        }
      : {}),
    content: p.content ?? "",
    // A edição de lançamento manda na meta também: sem isto a linha abaixo
    // sobrescrevia edit.excerpt e a SERP voltava à meta antiga do banco.
    meta_description: edit ? edit.excerpt : (p.meta_description ?? ""),
    author_name: p.author_name ?? "",
    status: p.status ?? "published",
    featured: p.featured ?? false,
    created_at: p.created_at ?? p.published_at ?? "",
    tags,
  } as Post;
  // Acentuação inequívoca na leitura pública: 16 dos 44 títulos ao vivo em
  // 19/12/2026 estavam sem acento ("oscilacao", "divida", "emergencia") e é
  // esse título que o Google mostra. Corrige a exibição (título, resumo,
  // meta, alt e âncoras do corpo) sem reescrever o banco; o robô já grava
  // corrigido nos artigos novos.
  return {
    ...base,
    // Título diferenciado anti-canibalização e meta/resumo sem fórmula
    // "Descubra/Aprenda" do estoque antigo (SEO 23/12/2026), só na leitura.
    title: corrigirAcentos(tituloExibicao(p.slug, base.title ?? "")),
    excerpt: corrigirAcentos(limparFormulaDescricao(base.excerpt ?? "")),
    meta_description: corrigirAcentos(
      metaExibicao(p.slug, base.meta_description ?? "", base.excerpt ?? ""),
    ),
    cover_alt: corrigirAcentos(base.cover_alt ?? ""),
    // Resíduo de bastidor em inglês nunca chega ao leitor, mesmo se a
    // manutenção ainda não limpou o banco (CPF, 28–30/12/2026: rótulo
    // "(Text excerpt)" e "Checkpoint :" no corpo). O robô limpa na origem.
    content: limparResiduoIngles(corrigirAcentosConteudo(base.content ?? "")),
    hero_facts: corrigirAcentosFatos(limparResiduoFatos(base.hero_facts ?? [])),
  };
}

/**
 * Erro de leitura no servidor (build / pré-renderização) NÃO pode virar conteúdo de exemplo nem página vazia
 * publicada: o build precisa falhar (e o site antigo continua no ar). No navegador, o site apenas degrada.
 * Dados de exemplo só aparecem quando o Supabase não está configurado (sem as variáveis de ambiente).
 */
const isServer = typeof window === "undefined";

/**
 * Cache de leitura só no servidor (build/prerender, 30/12/2026): cada
 * página gerada relia settings, nichos, contagens e listas do Supabase,
 * multiplicando egress e logs por ~130 páginas a cada deploy. No build,
 * a mesma consulta devolve a mesma promessa; no navegador, nada muda
 * (o React Query já cuida do cache com staleTime).
 */
const serverCache = new Map<string, Promise<unknown>>();
function cachedServer<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!isServer) return load();
  const hit = serverCache.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const promise = load();
  serverCache.set(key, promise);
  return promise;
}
function onReadError<T>(what: string, message: string, fallback: T): T {
  if (isServer) throw new Error(`[api] falha ao ler ${what}: ${message}`);
  console.warn(`[api] ${what} indisponível:`, message);
  return fallback;
}

// Colunas de nichos que o visitante pode ler (o banco bloqueia as demais: prompts, agenda do robô e erros ficam só para o admin).
const NICHE_PUBLIC_COLS = "id,name,slug,description,color,sort_order,active";

export function fetchSettings(): Promise<SiteSettings> {
  return cachedServer("settings", fetchSettingsUncached);
}

async function fetchSettingsUncached(): Promise<SiteSettings> {
  const supabase = await getSupabase();
  if (!supabase) return defaultSettings;
  const { data, error } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error)
    return onReadError<SiteSettings>("configurações do site", error.message, defaultSettings);
  if (!data) return defaultSettings;
  const settings = { ...defaultSettings, ...data };
  settings.ai_disclosure = settings.ai_disclosure?.replace(
    " e revisada pela equipe editorial antes da publicação",
    "",
  );
  settings.about = settings.about?.replace(
    /Todo dado tem fonte e link[^\n]+/,
    "Os artigos podem incluir exemplos simulados e referências públicas. O Pauta usa apoio de inteligência artificial na redação. Confira as regras aplicáveis ao seu caso nas fontes oficiais.",
  );
  settings.editorial_policy = settings.editorial_policy?.replace(
    /Números e fatos vêm das fontes citadas[^\n]+/,
    "Valores ilustrativos não são previsões nem recomendações individuais.",
  );
  return settings;
}

export function fetchNiches(): Promise<Niche[]> {
  return cachedServer("niches", fetchNichesUncached);
}

async function fetchNichesUncached(): Promise<Niche[]> {
  const supabase = await getSupabase();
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
  /** Artigos específicos por slug (guia em destaque e indicações do quiz). */
  slugs?: string[];
}

async function samplePostsFiltered(f: PostFilter, limit: number, offset: number): Promise<Post[]> {
  const { samplePosts } = await loadSample();
  let list = samplePosts;
  if (f.authorId) list = list.filter((p) => p.author_id === f.authorId);
  if (f.nicheId) list = list.filter((p) => p.niche_id === f.nicheId);
  if (f.tagSlug) list = list.filter((p) => p.tags?.some((t) => t.slug === f.tagSlug));
  if (f.slugs?.length) list = list.filter((p) => f.slugs!.includes(p.slug));
  if (f.search) list = buscar(list, f.search);
  return list.slice(offset, offset + limit);
}

export function buscar(posts: Post[], search: string) {
  const terms = normalizarBusca(search).split(" ").filter(Boolean);
  if (!terms.length) return [];
  return posts.filter((p) => {
    const corpus = normalizarBusca(
      [p.title, p.excerpt, p.niche?.name, ...(p.tags ?? []).map((t) => t.name)].join(" "),
    );
    return terms.every((t) => corpus.includes(t));
  });
}

export function fetchPosts(f: PostFilter = {}): Promise<Post[]> {
  return cachedServer(`posts:${JSON.stringify(f)}`, () => fetchPostsUncached(f));
}

async function fetchPostsUncached(f: PostFilter = {}): Promise<Post[]> {
  const supabase = await getSupabase();
  const limit = f.limit ?? 12;
  const offset = f.offset ?? 0;
  if (!supabase) return samplePostsFiltered(f, limit, offset);
  if (f.search || f.tagSlug) {
    const matches: Post[] = [];
    const { search, tagSlug, ...other } = f;
    for (let start = 0; matches.length < offset + limit; start += 100) {
      const rows = await fetchPosts({ ...other, offset: start, limit: 100 });
      const filtered = tagSlug ? rows.filter((p) => p.tags?.some((t) => t.slug === tagSlug)) : rows;
      matches.push(...(search ? buscar(filtered, search) : filtered));
      if (rows.length < 100) break;
    }
    return matches.slice(offset, offset + limit);
  }
  let q = supabase
    .from("posts")
    .select(CARD_COLS)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  if (f.authorId) q = q.eq("author_id", f.authorId);
  if (f.slugs?.length) q = q.in("slug", f.slugs);
  if (f.nicheId) q = q.eq("niche_id", f.nicheId);
  const { data, error } = await q;
  if (error) return onReadError<Post[]>("posts", error.message, []);
  return (data as unknown as RawPost[]).map(normalize);
}

export function fetchPost(slug: string): Promise<Post | null> {
  return cachedServer(`post:${slug}`, () => fetchPostUncached(slug));
}

async function fetchPostUncached(slug: string): Promise<Post | null> {
  const supabase = await getSupabase();
  if (!supabase) return (await loadSample()).samplePosts.find((p) => p.slug === slug) ?? null;
  const { data, error } = await supabase
    .from("posts")
    .select(POST_COLS + ",content")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) return onReadError<Post | null>("post", error.message, null);
  if (!data) return null;
  const post = normalize(data as unknown as RawPost);
  const edit = edicao(post.slug, post.updated_at);
  if (edit) {
    const { revisarConteudo } = await import("./revisao-conteudo");
    post.content = revisarConteudo(slug, post.content);
    post.word_count = post.content.split(/\s+/).length;
    post.updated_at = edit.data;
  }
  // Link interno trocado no banco (slug de artigo em /nicho/) não pode virar
  // 404 no site nem derrubar o prerender: corrige o destino na leitura.
  post.content = linkContextual(
    slug,
    corrigirLinksInternos(
      removerComentariosHtml(post.content),
      ASSUNTOS.map((a) => a.slug),
    ),
  );
  return post;
}

export async function fetchTag(slug: string): Promise<Tag | null> {
  const supabase = await getSupabase();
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
  return data ? { ...data, name: nomeTema(slug, data.name) } : null;
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  const supabase = await getSupabase();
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
 * Uma consulta paginada só de IDs substitui uma requisição por assunto.
 */
export function fetchNicheCounts(niches: { id: string }[]): Promise<Record<string, number>> {
  return cachedServer(`niche-counts:${niches.map((n) => n.id).join(",")}`, () =>
    fetchNicheCountsUncached(niches),
  );
}

async function fetchNicheCountsUncached(
  niches: { id: string }[],
): Promise<Record<string, number>> {
  const supabase = await getSupabase();
  const out: Record<string, number> = {};
  if (!supabase) {
    const { samplePosts } = await loadSample();
    for (const n of niches) out[n.id] = samplePosts.filter((p) => p.niche_id === n.id).length;
    return out;
  }
  for (const n of niches) out[n.id] = 0;
  for (let start = 0; ; start += 500) {
    const { data, error } = await supabase
      .from("posts")
      .select("niche_id")
      .eq("status", "published")
      .order("id")
      .range(start, start + 499);
    if (error) return onReadError("contagem de artigos", error.message, {});
    for (const p of data)
      if (p.niche_id && Object.hasOwn(out, p.niche_id))
        out[p.niche_id] = (out[p.niche_id] ?? 0) + 1;
    if (data.length < 500) break;
  }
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
export function fetchTagCounts(): Promise<TagCount[]> {
  return cachedServer("tag-counts", fetchTagCountsUncached);
}

async function fetchTagCountsUncached(): Promise<TagCount[]> {
  const supabase = await getSupabase();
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
      .select("slug,updated_at,niche:niches(slug),post_tags(tags(slug,name))")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) return onReadError<TagCount[]>("tags do site", error.message, []);
    const rows = (data ?? []) as unknown as {
      slug: string;
      updated_at: string;
      niche?: { slug: string } | null;
      post_tags?: { tags: { slug: string; name: string } | null }[] | null;
    }[];
    for (const row of rows) {
      const original = (row.post_tags ?? []).flatMap(({ tags: t }) => (t ? [t] : []));
      for (const slug of temasDaEdicao(
        row.slug,
        row.updated_at,
        original.map((t) => t.slug),
      )) {
        add(
          slug,
          nomeTema(slug, original.find((t) => t.slug === slug)?.name ?? slug.replaceAll("-", " ")),
          row.niche?.slug ?? "",
        );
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
  queryOptions({ queryKey: ["settings"], queryFn: fetchSettings, staleTime: 5 * 60_000 });
export const nichesQuery = () =>
  queryOptions({ queryKey: ["niches"], queryFn: fetchNiches, staleTime: 5 * 60_000 });
export const postsQuery = (f: PostFilter = {}) =>
  queryOptions({ queryKey: ["posts", f], queryFn: () => fetchPosts(f), staleTime: 5 * 60_000 });
export const postQuery = (slug: string) =>
  queryOptions({ queryKey: ["post", slug], queryFn: () => fetchPost(slug), staleTime: 5 * 60_000 });

export async function fetchNicheTagStats(nicheId: string) {
  const supabase = await getSupabase();
  if (!supabase) {
    const { samplePosts } = await loadSample();
    return topNicheTags(samplePosts.filter((post) => post.niche_id === nicheId));
  }

  const taggedPosts: { tags: Tag[] }[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("posts")
      .select("slug,updated_at,post_tags(tags(id,name,slug))")
      .eq("niche_id", nicheId)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) return onReadError("tags do nicho", error.message, []);
    const rows = (data ?? []) as unknown as {
      slug: string;
      updated_at: string;
      post_tags?: { tags: Tag | null }[] | null;
    }[];
    taggedPosts.push(
      ...rows.map((row) => ({
        tags: temasDaEdicao(
          row.slug,
          row.updated_at,
          (row.post_tags ?? []).flatMap((t) => (t.tags ? [t.tags.slug] : [])),
        ).map((slug) => ({
          slug,
          id: slug,
          name: nomeTema(
            slug,
            row.post_tags?.find((t) => t.tags?.slug === slug)?.tags?.name ??
              slug.replaceAll("-", " "),
          ),
        })),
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
  const supabase = await getSupabase();
  if (!current.niche_id || !current.published_at) return { previous: null, next: null };
  if (!supabase) return adjacentPosts(current, (await loadSample()).samplePosts);

  const db = supabase;
  const select = "id,niche_id,title,slug,excerpt,published_at,updated_at";
  // Closest older/newer post, optionally restricted to the same niche.
  const one = async (
    sameNiche: boolean,
    older: boolean,
  ): Promise<{ post: RelatedPost | null; error: string | null }> => {
    let query = db.from("posts").select(select).eq("status", "published").neq("id", current.id);
    if (sameNiche) query = query.eq("niche_id", current.niche_id);
    query = older
      ? query.lt("published_at", current.published_at).order("published_at", { ascending: false })
      : query.gt("published_at", current.published_at).order("published_at", { ascending: true });
    const { data, error } = await query.limit(1);
    const row = data?.[0] as unknown as (RelatedPost & { updated_at: string }) | undefined;
    const edit = row && edicao(row.slug, row.updated_at);
    return {
      post: row && edit ? { ...row, title: edit.title, excerpt: edit.excerpt } : (row ?? null),
      error: error?.message ?? null,
    };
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
  const supabase = await getSupabase();
  if (!supabase) {
    const { samplePosts } = await loadSample();
    return samplePosts.filter((p) => p.tags?.some((t) => t.slug === slug)).length;
  }
  return (await fetchTagCounts()).find((t) => t.slug === slug)?.total ?? 0;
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
  const supabase = await getSupabase();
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
  const supabase = await getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("authors")
    .select(AUTHOR_PUBLIC_COLS)
    .eq("active", true)
    .eq("slug", slug)
    .maybeSingle();
  if (error) return onReadError<Author | null>("autor", error.message, null);
  if (data?.slug === "redacao-pauta") {
    data.bio = data.bio.replace(/Usa dados de fontes oficiais[^\n]+/, "").trim();
    data.disclosure =
      "Conteúdo produzido com apoio de inteligência artificial. Não substitui orientação individual.";
  }
  return data as Author | null;
}
export const authorsQuery = () => queryOptions({ queryKey: ["authors"], queryFn: fetchAuthors });
export const authorQuery = (slug: string) =>
  queryOptions({ queryKey: ["author", slug], queryFn: () => fetchAuthor(slug) });

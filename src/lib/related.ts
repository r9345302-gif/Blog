import type { Post, Tag } from "./types";

export type RelatedPost = Pick<Post, "id" | "slug" | "title" | "excerpt" | "niche_id" | "published_at" | "tags">;
export type NavigationKey = Pick<RelatedPost, "id" | "niche_id" | "published_at">;
export type PostNavigation = { previous: RelatedPost | null; next: RelatedPost | null };
export type PopularNicheTag = { tag: Tag; postCount: number };

function publishedTime(post: Pick<RelatedPost, "published_at">): number {
  const parsed = Date.parse(post.published_at ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function newestFirst(a: RelatedPost, b: RelatedPost): number {
  return publishedTime(b) - publishedTime(a) || a.title.localeCompare(b.title);
}

/** Picks tag/niche matches first, then fills from the newest niche and site posts. */
export function relatedPosts(
  current: RelatedPost,
  candidates: readonly RelatedPost[],
  options: { limit?: number } = {},
): RelatedPost[] {
  const requestedLimit = options.limit ?? 3;
  const limit = Number.isFinite(requestedLimit) ? Math.max(0, Math.floor(requestedLimit)) : 3;
  if (limit === 0) return [];

  const unique = new Map<string, RelatedPost>();
  for (const candidate of candidates) {
    if (candidate.id === current.id || candidate.slug === current.slug || unique.has(candidate.id)) continue;
    unique.set(candidate.id, candidate);
  }

  const currentTags = new Set((current.tags ?? []).map((tag) => tag.slug));
  const scored = [...unique.values()]
    .map((post) => {
      const candidateTags = new Set((post.tags ?? []).map((tag) => tag.slug));
      const sharedTags = [...candidateTags].filter((slug) => currentTags.has(slug)).length;
      const sameNiche = current.niche_id !== null && post.niche_id === current.niche_id;
      return { post, score: sharedTags * 5 + (sameNiche ? 3 : 0) };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || newestFirst(a.post, b.post))
    .map((entry) => entry.post);

  const recent = [...unique.values()].sort(newestFirst);
  const sameNiche = current.niche_id
    ? recent.filter((post) => post.niche_id === current.niche_id)
    : [];
  const result: RelatedPost[] = [];
  const used = new Set<string>();
  const append = (posts: readonly RelatedPost[]) => {
    for (const post of posts) {
      if (result.length >= limit) return;
      if (used.has(post.id)) continue;
      used.add(post.id);
      result.push(post);
    }
  };

  append(scored);
  append(sameNiche);
  append(recent);
  return result;
}

/** Returns the closest older/newer published articles. Each side prefers the
 * same niche; when the niche has no neighbour on that side, it falls back to
 * the closest article on the whole site — otherwise navigation is always
 * empty while a niche has a single post (the case for every niche today). */
export function adjacentPosts(current: NavigationKey, candidates: readonly RelatedPost[]): PostNavigation {
  const currentTime = Date.parse(current.published_at ?? "");
  if (!current.niche_id || !Number.isFinite(currentTime)) return { previous: null, next: null };

  const seen = new Set<string>();
  const eligible = candidates.filter((post) => {
    if (post.id === current.id || seen.has(post.id) || !post.published_at) return false;
    seen.add(post.id);
    return Number.isFinite(Date.parse(post.published_at));
  });
  const pick = (pool: readonly RelatedPost[], older: boolean): RelatedPost | null => {
    const sorted = pool
      .filter((post) => (older ? publishedTime(post) < currentTime : publishedTime(post) > currentTime))
      .sort((a, b) =>
        older
          ? publishedTime(b) - publishedTime(a) || a.title.localeCompare(b.title)
          : publishedTime(a) - publishedTime(b) || a.title.localeCompare(b.title),
      );
    return sorted[0] ?? null;
  };
  const sameNiche = eligible.filter((post) => post.niche_id === current.niche_id);
  return {
    previous: pick(sameNiche, true) ?? pick(eligible, true),
    next: pick(sameNiche, false) ?? pick(eligible, false),
  };
}

/** Counts each tag once per post and sorts by frequency, then by tag name. */
export function topNicheTags(posts: readonly { tags?: readonly Tag[] | null }[], limit = 8): PopularNicheTag[] {
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 8;
  const counts = new Map<string, PopularNicheTag>();
  for (const post of posts) {
    const seen = new Set<string>();
    for (const tag of post.tags ?? []) {
      const key = tag.id || tag.slug;
      if (seen.has(key)) continue;
      seen.add(key);
      const current = counts.get(key);
      if (current) current.postCount += 1;
      else counts.set(key, { tag, postCount: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.postCount - a.postCount || a.tag.name.localeCompare(b.tag.name))
    .slice(0, safeLimit);
}
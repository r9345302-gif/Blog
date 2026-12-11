import { describe, expect, it } from "vitest";
import { adjacentPosts, relatedPosts, topNicheTags, type RelatedPost } from "./related";

const tag = (slug: string) => ({ id: slug, name: slug, slug });
const post = (id: string, extra: Partial<RelatedPost> = {}): RelatedPost => ({
  id,
  slug: id,
  title: id,
  excerpt: `${id} resumo`,
  niche_id: "niche-a",
  published_at: "2026-11-01T00:00:00Z",
  tags: [],
  ...extra,
});

describe("relatedPosts", () => {
  it("prioriza tags em comum sobre o mesmo nicho e desempata pela recência", () => {
    const current = post("current", { tags: [tag("anime")] });
    const picked = relatedPosts(current, [
      post("same-niche", { published_at: "2026-11-02T00:00:00Z" }),
      post("same-tag-old", { niche_id: "niche-b", tags: [tag("anime")] }),
      post("same-tag-new", { niche_id: "niche-b", published_at: "2026-11-03T00:00:00Z", tags: [tag("anime")] }),
    ], { limit: 2 });
    expect(picked.map((item) => item.id)).toEqual(["same-tag-new", "same-tag-old"]);
  });

  it("nunca inclui o artigo atual e remove candidatos repetidos", () => {
    const current = post("current");
    const candidate = post("next");
    expect(relatedPosts(current, [current, candidate, candidate]).map((item) => item.id)).toEqual(["next"]);
  });

  it("completa primeiro com o nicho e depois com os posts recentes do site", () => {
    const current = post("current", { tags: [] });
    const picked = relatedPosts(current, [
      post("site-new", { niche_id: "niche-b", published_at: "2026-11-05T00:00:00Z" }),
      post("niche-old", { published_at: "2026-10-30T00:00:00Z" }),
      post("niche-new", { published_at: "2026-11-02T00:00:00Z" }),
    ]);
    expect(picked.map((item) => item.id)).toEqual(["niche-new", "niche-old", "site-new"]);
  });

  it("respeita o limite e o padrão de três resultados", () => {
    const candidates = [post("a"), post("b"), post("c"), post("d")];
    expect(relatedPosts(post("current"), candidates)).toHaveLength(3);
    expect(relatedPosts(post("current"), candidates, { limit: 1 })).toHaveLength(1);
    expect(relatedPosts(post("current"), candidates, { limit: 0 })).toEqual([]);
  });
});

describe("adjacentPosts", () => {
  it("escolhe o artigo mais próximo anterior e seguinte, preferindo o mesmo nicho", () => {
    const current = post("current", { published_at: "2026-11-03T00:00:00Z" });
    const result = adjacentPosts(current, [
      post("older-far", { published_at: "2026-11-01T00:00:00Z" }),
      post("older-near", { published_at: "2026-11-02T00:00:00Z" }),
      post("newer-near", { published_at: "2026-11-04T00:00:00Z" }),
      post("newer-far-site", { niche_id: "niche-b", published_at: "2026-11-05T00:00:00Z" }),
      current,
    ]);
    expect(result.previous?.id).toBe("older-near");
    expect(result.next?.id).toBe("newer-near");
  });

  it("prefere o vizinho do mesmo nicho mesmo quando outro do site é mais próximo", () => {
    const current = post("current", { published_at: "2026-11-03T00:00:00Z" });
    const result = adjacentPosts(current, [
      post("older-niche-far", { published_at: "2026-11-01T00:00:00Z" }),
      post("older-site-near", { niche_id: "niche-b", published_at: "2026-11-02T00:00:00Z" }),
      current,
    ]);
    expect(result.previous?.id).toBe("older-niche-far");
    expect(result.next).toBeNull();
  });

  it("usa o artigo mais próximo do site quando o nicho não tem vizinho naquele lado", () => {
    const current = post("current", { published_at: "2026-11-03T00:00:00Z" });
    const result = adjacentPosts(current, [
      post("older-site", { niche_id: "niche-b", published_at: "2026-11-02T00:00:00Z" }),
      post("newer-site", { niche_id: "niche-c", published_at: "2026-11-04T00:00:00Z" }),
      current,
    ]);
    expect(result.previous?.id).toBe("older-site");
    expect(result.next?.id).toBe("newer-site");
  });

  it("não sugere navegação quando o post não tem nicho ou data", () => {
    expect(adjacentPosts(post("current", { niche_id: null }), [post("other")])).toEqual({ previous: null, next: null });
    expect(adjacentPosts(post("current", { published_at: null }), [post("other")])).toEqual({ previous: null, next: null });
  });
});

describe("topNicheTags", () => {
  it("conta no máximo uma vez por post e ordena por frequência", () => {
    const result = topNicheTags([
      { tags: [tag("anime"), tag("anime"), tag("manga")] },
      { tags: [tag("anime")] },
      { tags: [tag("manga")] },
    ]);
    expect(result.map(({ tag: item, postCount }) => [item.slug, postCount])).toEqual([['anime', 2], ['manga', 2]]);
  });

  it("respeita o limite de tags", () => {
    expect(topNicheTags([{ tags: [tag("a"), tag("b")] }], 1)).toHaveLength(1);
  });
});
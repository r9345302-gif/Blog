import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ settingsQuery: () => ({}) }));

import { seoHead, type SiteMeta } from "@/lib/seo";
import { buildTitle, clampText, isThinTag, latestByNiche, limparFormulaDescricao, limparMetaBusca, metaExibicao, tituloExibicao, wasUpdated } from "@/lib/seo-rules";

const site: SiteMeta = {
  name: "Blog",
  tagline: "",
  about: "",
  origin: "https://x.github.io/Blog",
  lang: "pt-BR",
  ogImage: "",
};

describe("clampText", () => {
  it("texto curto volta igual", () => expect(clampText("Olá mundo", 20)).toBe("Olá mundo"));
  it("texto longo corta em palavra inteira, sem reticências", () => {
    const r = clampText("um dois três quatro cinco seis sete", 20);
    expect(r).toBe("um dois três quatro");
    expect([...r].length).toBeLessThanOrEqual(20);
    expect(r).not.toContain("…");
  });
  it("prefere terminar em frase completa", () => {
    const r = clampText("Primeira frase do texto. Segunda frase que já não cabe no limite.", 45);
    expect(r).toBe("Primeira frase do texto.");
  });
  it("sem espaço corta no limite", () =>
    expect(clampText("a".repeat(30), 10)).toBe("a".repeat(10)));
  it("conta acentos como um caractere", () =>
    expect(clampText("ação ação ação", 14)).toBe("ação ação ação"));
});

describe("título", () => {
  it("curto mantém o nome do site", () => expect(buildTitle("Post", "Blog")).toBe("Post — Blog"));
  it("omite a marca sem perder a última palavra da pergunta", () => {
    const title = "Como dividir as despesas do casamento com salários muito diferentes?";
    expect(buildTitle(title, "Blog")).toBe(title);
  });
});

describe("seoHead", () => {
  const base = {
    site,
    title: "Post",
    description: "Desc",
    path: "/post/a",
    image: "https://img/a.jpg",
  };
  it("sem os campos novos não gera robots, alt nem article:*", () => {
    const m = JSON.stringify(seoHead(base).meta);
    expect(m).not.toMatch(/robots|image:alt|article:/);
  });
  it("com os campos novos gera as tags", () => {
    const { meta } = seoHead({
      ...base,
      robots: "index,follow,max-image-preview:large",
      imageAlt: "Capa",
      articleSection: "Animes",
      articleTags: ["a", "b"],
    });
    expect(meta).toContainEqual({
      name: "robots",
      content: "index,follow,max-image-preview:large",
    });
    expect(meta).toContainEqual({ property: "og:image:alt", content: "Capa" });
    expect(meta).toContainEqual({ property: "article:section", content: "Animes" });
    expect(meta.filter((x) => "property" in x && x.property === "article:tag")).toHaveLength(2);
  });
  it("OG antiga vira og-pauta-v2.png para furar cache de preview", () => {
    const { meta } = seoHead({ ...base, image: "https://pautablog.com.br/og-pauta.png" });
    expect(meta).toContainEqual({
      property: "og:image",
      content: "https://pautablog.com.br/og-pauta-v2.png",
    });
    expect(meta).toContainEqual({ property: "og:image:width", content: "1200" });
  });
  it("descrição longa vai até 155", () => {
    const { meta } = seoHead({ ...base, description: "palavra ".repeat(40) });
    const d = meta.find((x) => "name" in x && x.name === "description") as { content: string };
    expect([...d.content].length).toBeLessThanOrEqual(155);
  });
});

describe("canonical", () => {
  it("página termina com barra, como o servidor entrega", () => {
    const links = seoHead({ site, title: "Post", description: "Desc", path: "/post/a" }).links;
    expect(links.find((l) => l.rel === "canonical")?.href).toBe("https://x.github.io/Blog/post/a/");
  });
  it("não duplica a barra quando o caminho já vem com uma", () => {
    const links = seoHead({ site, title: "Post", description: "Desc", path: "/post/a/" }).links;
    expect(links.find((l) => l.rel === "canonical")?.href).toBe("https://x.github.io/Blog/post/a/");
  });
  it("home continua na raiz", () => {
    const links = seoHead({
      site,
      title: "Início",
      description: "Desc",
      path: "/",
      bareTitle: true,
    }).links;
    expect(links.find((l) => l.rel === "canonical")?.href).toBe("https://x.github.io/Blog/");
  });
});

describe("regras", () => {
  it("tag com 1 ou 2 posts é fina; com 3 não", () => {
    expect(isThinTag(2)).toBe(true);
    expect(isThinTag(3)).toBe(false);
  });
  it("atualizado só após 24h", () => {
    expect(wasUpdated("2026-01-01T00:00:00Z", "2026-01-01T23:00:00Z")).toBe(false);
    expect(wasUpdated("2026-01-01T00:00:00Z", "2026-01-02T00:00:00Z")).toBe(true);
  });
});

describe("SEO 23/12/2026", () => {
  it("meta com fórmula vira resumo limpo ou perde a fórmula", () => {
    expect(limparFormulaDescricao("Descubra como guardar dinheiro.", "Guarde 10% no dia do salário.")).toBe(
      "Guarde 10% no dia do salário.",
    );
    expect(limparFormulaDescricao("Aprenda a economizar no mercado.")).toBe("Economizar no mercado.");
    expect(limparFormulaDescricao("Guarde 10% no dia do salário.")).toBe("Guarde 10% no dia do salário.");
  });
  it("título diferenciado e meta corrigida por slug", () => {
    expect(tituloExibicao("como-organizar-as-contas-tdah", "x")).toContain("automação");
    expect(tituloExibicao("outro", "Título")).toBe("Título");
    expect(metaExibicao("conversas-dificeis-dinheiro-saude-casal", "meta errada")).toContain("casal");
  });
  it("meta sem isca de clique em qualquer posição (26/12/2026)", () => {
    expect(
      limparMetaBusca("Fazer o levantamento completo de suas dívidas. Clique e confira!"),
    ).toBe("Fazer o levantamento completo de suas dívidas.");
    expect(
      limparMetaBusca("Sim: quem retira pró-labore recolhe INSS. Veja quanto custa nas alíquotas de 11% e 20%."),
    ).toContain("11% e 20%");
    expect(metaExibicao("primeiro-salario-como-organizar", "meta com isca. Clique e confira!")).not.toMatch(
      /clique/i,
    );
    expect(tituloExibicao("primeiro-salario-como-organizar", "x")).toContain("quanto guardar");
  });
  it("lastmod usa publicação, não toque de manutenção", () => {
    const m = latestByNiche([
      { niche_id: "a", published_at: "2026-12-10T00:00:00Z", updated_at: "2026-12-23T00:00:00Z" },
      { niche_id: "a", published_at: "2026-12-12T00:00:00Z", updated_at: "2026-12-12T00:00:00Z" },
    ]);
    expect(m.get("a")).toBe("2026-12-12T00:00:00Z");
  });
});

import { describe, expect, it } from "vitest";
import { dividirNoMeio } from "./ArticleBody";

const bloco = (n: number) => "palavra ".repeat(n).trim();

describe("dividirNoMeio", () => {
  it("artigo curto não ganha ponte", () => {
    expect(dividirNoMeio("curto\n\n## Meio\n\nfim")).toBeNull();
  });
  it("divide antes de um subtítulo perto do meio, sem perder texto", () => {
    const md = `${bloco(300)}\n\n## Primeira parte\n\n${bloco(300)}\n\n## Segunda parte\n\n${bloco(300)}`;
    const d = dividirNoMeio(md);
    expect(d).not.toBeNull();
    expect(d!.depois.startsWith("##")).toBe(true);
    expect(d!.antes.length + d!.depois.length).toBeGreaterThan(md.length - 10);
  });
});

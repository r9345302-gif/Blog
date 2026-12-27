import { describe, expect, it } from "vitest";

import { corrigirLinksInternos, removerComentariosHtml } from "@/lib/internal-links";

const nichos = ["financas-para-neurodivergentes", "sair-das-dividas", "primeiros-passos"];

describe("corrigirLinksInternos", () => {
  it("slug de artigo embaixo de /nicho/ vira /post/ (caso que derrubou o prerender)", () => {
    const md =
      "Veja [como automatizar contas fixas](/nicho/automatizar-contas-fixas-morando-sozinho) e " +
      "[contas automáticas](/nicho/como-organizar-contas-automaticas/).";
    expect(corrigirLinksInternos(md, nichos)).toBe(
      "Veja [como automatizar contas fixas](/post/automatizar-contas-fixas-morando-sozinho/) e " +
        "[contas automáticas](/post/como-organizar-contas-automaticas/).",
    );
  });

  it("assunto de verdade e artigo comum só ganham a barra final canônica", () => {
    const md =
      "[todos os artigos](/nicho/financas-para-neurodivergentes) e [guia](/post/primeiro-salario-como-organizar)";
    expect(corrigirLinksInternos(md, nichos)).toBe(
      "[todos os artigos](/nicho/financas-para-neurodivergentes/) e [guia](/post/primeiro-salario-como-organizar/)",
    );
  });

  it("assunto embaixo de /post/ vira /nicho/, preservando âncora", () => {
    expect(corrigirLinksInternos("[dívidas](/post/sair-das-dividas#trilha)", nichos)).toBe(
      "[dívidas](/nicho/sair-das-dividas/#trilha)",
    );
  });

  it("link externo e texto sem link não mudam", () => {
    const md = "Veja [fonte](https://example.com/nicho/qualquer) e texto puro.";
    expect(corrigirLinksInternos(md, nichos)).toBe(md);
  });
});

describe("removerComentariosHtml", () => {
  it("marcador interno não chega ao leitor (26/12/2026)", () => {
    const md = "Texto.\n\n<!-- pauta-links-alvo -->\n\n- [guia](/post/guia/)";
    expect(removerComentariosHtml(md)).not.toContain("pauta-links-alvo");
    expect(removerComentariosHtml(md)).toContain("[guia](/post/guia/)");
  });
});

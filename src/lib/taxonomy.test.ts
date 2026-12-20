import { describe, expect, it } from "vitest";
import { agrupar, montarAssuntos } from "@/lib/taxonomy";
import type { Niche } from "@/lib/types";

/** Nicho mínimo — o que a taxonomia realmente usa do banco. */
function nicho(slug: string, name: string, extra: Partial<Niche> = {}): Niche {
  return {
    id: `id-${slug}`,
    name,
    slug,
    description: "",
    audience: "",
    tone: "",
    post_structure: null,
    extra_instructions: "",
    min_words: 1500,
    author_name: "Redação",
    interval_days: 7,
    publish_hour: 9,
    default_tags: [],
    require_review: false,
    sensitive: false,
    active: true,
    color: "#d9480f",
    sort_order: 0,
    next_run_at: new Date().toISOString(),
    paused_reason: null,
    ...extra,
  };
}

describe("taxonomia do menu", () => {
  it("usa o rótulo curto e o grupo do arquivo de dados", () => {
    const [a] = montarAssuntos([
      nicho("financas-para-quem-mora-sozinho", "Finanças para quem mora sozinho"),
    ]);
    expect(a?.nomeCurto).toBe("Meu canto, minhas contas");
    expect(a?.nome).toBe("Meu canto, minhas contas");
    expect(a?.grupoSlug).toBe("casa");
    expect(a?.descricaoCurta.length).toBeLessThanOrEqual(120);
  });

  it("assunto novo no banco não some: entra em Outros assuntos", () => {
    const lista = montarAssuntos([nicho("investir-na-bolsa", "Investir na bolsa")]);
    expect(lista).toHaveLength(1);
    expect(lista[0]?.grupoSlug).toBe("outros");
    expect(lista[0]?.semDados).toBe(true);
    expect(lista[0]?.nomeCurto).toBe("Investir na bolsa");
  });

  it("assunto sem artigo fica marcado como em breve, com a contagem do banco", () => {
    const lista = montarAssuntos([nicho("sair-das-dividas", "Sair das dívidas")], {
      "id-sair-das-dividas": 0,
    });
    expect(lista[0]?.emBreve).toBe(true);
    expect(lista[0]?.total).toBe(0);
  });

  it("agrupa na ordem dos grupos e descarta grupo vazio", () => {
    const grupos = agrupar(
      montarAssuntos([
        nicho("financas-para-casais", "Finanças para casais"),
        nicho("primeiros-passos", "Primeiros passos"),
      ]),
    );
    expect(grupos.map((g) => g.slug)).toEqual(["casa", "bolso"]);
    expect(grupos[0]?.assuntos[0]?.nomeCurto).toBe("Dois bolsos, um plano");
  });

  it("mantém os nomes atuais dos grupos", () => {
    const grupos = agrupar(
      montarAssuntos([nicho("financas-para-introvertidos", "Finanças para introvertidos")]),
    );
    expect(grupos[0]?.nome).toBe("Mente");
  });
});

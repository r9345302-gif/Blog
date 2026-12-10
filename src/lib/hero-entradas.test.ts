import { describe, expect, it } from "vitest";
import { chamadaEntrada, entradasDoHero } from "@/lib/hero-entradas";
import type { Assunto, GrupoComAssuntos } from "@/lib/taxonomy";

/** Assunto mínimo — o que o hero usa da taxonomia. */
function assunto(
  slug: string,
  nomeCurto: string,
  grupoNome: string,
  total: number,
  grupoSlug = grupoNome.toLowerCase(),
): Assunto {
  return {
    id: `id-${slug}`,
    slug,
    nome: nomeCurto,
    nomeCurto,
    grupoSlug,
    grupoNome,
    descricaoCurta: `${nomeCurto} em uma linha.`,
    descricaoLonga: "",
    ordem: 1,
    cor: "#d9480f",
    total,
    emBreve: total === 0,
    semDados: false,
  };
}

function grupo(nome: string, assuntos: Assunto[]): GrupoComAssuntos {
  return { slug: nome.toLowerCase(), nome, descricao: "", assuntos };
}

describe("entradas do hero", () => {
  it("começa com um assunto por grupo, na ordem do menu", () => {
    const entradas = entradasDoHero([
      grupo("Casa", [
        assunto("casais", "Casais", "Casa", 0),
        assunto("sozinho", "Morar sozinho", "Casa", 2),
      ]),
      grupo("Mente", [assunto("neuro", "Neurodivergentes", "Mente", 1)]),
      grupo("Bolso", [assunto("dividas", "Sair das dívidas", "Bolso", 5)]),
    ]);
    expect(entradas.map((e) => e.titulo)).toEqual([
      "Morar sozinho",
      "Neurodivergentes",
      "Sair das dívidas",
    ]);
  });

  it("completa as vagas com outros assuntos que já têm artigo", () => {
    const entradas = entradasDoHero([
      grupo("Casa", [
        assunto("sozinho", "Morar sozinho", "Casa", 2),
        assunto("casais", "Casais", "Casa", 1),
      ]),
      grupo("Mente", [assunto("neuro", "Neurodivergentes", "Mente", 0)]),
      grupo("Bolso", []),
    ]);
    expect(entradas.map((e) => e.titulo)).toEqual(["Morar sozinho", "Casais"]);
  });

  it("não gasta vaga com assunto sem artigo quando existe artigo no blog", () => {
    const entradas = entradasDoHero([
      grupo("Casa", [assunto("sozinho", "Morar sozinho", "Casa", 1)]),
      grupo("Mente", [assunto("neuro", "Neurodivergentes", "Mente", 0)]),
      grupo("Bolso", [assunto("dividas", "Sair das dívidas", "Bolso", 0)]),
    ]);
    expect(entradas.map((e) => e.titulo)).toEqual(["Morar sozinho"]);
    expect(entradas.every((e) => !e.emBreve)).toBe(true);
  });

  it("sem nenhum artigo, mostra só dois assuntos como prévia", () => {
    const entradas = entradasDoHero([
      grupo("Casa", [
        assunto("sozinho", "Morar sozinho", "Casa", 0),
        assunto("casais", "Casais", "Casa", 0),
      ]),
      grupo("Mente", [assunto("neuro", "Neurodivergentes", "Mente", 0)]),
    ]);
    expect(entradas.map((e) => e.titulo)).toEqual(["Morar sozinho", "Casais"]);
    expect(entradas.every((e) => e.emBreve)).toBe(true);
  });

  it("respeita o limite de três entradas", () => {
    const entradas = entradasDoHero(
      [
        grupo(
          "Casa",
          [1, 2, 3, 4].map((n) => assunto(`a${n}`, `Assunto ${n}`, "Casa", n)),
        ),
      ],
      3,
    );
    expect(entradas).toHaveLength(3);
  });
});

describe("chamada do cartão", () => {
  const base = {
    titulo: "Assunto",
    texto: "",
    grupo: "Casa",
    slug: "assunto",
    emBreve: false,
    total: 1,
  };

  it("distingue um artigo de vários", () => {
    expect(chamadaEntrada({ ...base, total: 1 })).toBe("Ler o artigo");
    expect(chamadaEntrada({ ...base, total: 4 })).toBe("Ler os artigos");
  });

  it("assunto sem artigo convida a conhecer, sem prometer leitura", () => {
    expect(chamadaEntrada({ ...base, total: 0, emBreve: true })).toBe("Conhecer o assunto");
  });
});

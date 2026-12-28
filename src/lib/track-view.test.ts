import { describe, expect, it } from "vitest";
import { TempoEngajado, deveContarVisita, mediaPonderada } from "./track-view";

describe("deveContarVisita", () => {
  const base = { userAgent: "Mozilla/5.0 Chrome/140", naoContar: false, prerenderizando: false };
  it("conta leitor comum", () => expect(deveContarVisita(base)).toBe(true));
  it("não conta o próprio admin", () =>
    expect(deveContarVisita({ ...base, naoContar: true })).toBe(false));
  it("não conta prerender especulativo ainda não aberto", () =>
    expect(deveContarVisita({ ...base, prerenderizando: true })).toBe(false));
  it("não conta bot/preview", () =>
    expect(deveContarVisita({ ...base, userAgent: "WhatsApp/2.0" })).toBe(false));
});

describe("TempoEngajado", () => {
  it("pausa com aba oculta e retoma ao voltar", () => {
    const t = new TempoEngajado(0, true);
    t.mudouVisibilidade(10_000, false);
    t.mudouVisibilidade(70_000, true);
    expect(t.segundos(80_000)).toBe(20);
  });
});

describe("mediaPonderada", () => {
  it("post com 20 visitas pesa mais que post com 1", () => {
    expect(
      mediaPonderada([
        { views: 20, avg_seconds: 60 },
        { views: 1, avg_seconds: 1 },
      ]),
    ).toBeCloseTo(57.2, 1);
  });
});

/**
 * Regressão 02/01/2027: meta de artigo novo saiu com "ate trinta por cento
 * da renda liquida" e outra com "patrimonio". Causa: palavras fora do
 * dicionário e das famílias do detector, saneamento acentuando só o título
 * e tags/destaques sem trava nenhuma. Pacote pequeno: acentuação em todos
 * os campos, sem tocar no restante.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  problemasDeAcentoCampos,
  problemasDeAcentoMeta,
  sanearConteudo,
} from "../../src/lib/pipeline-core.ts";
import {
  corrigirAcentos,
  corrigirAcentosFatos,
  palavrasSuspeitasSemAcento,
} from "../../src/lib/seo-rules.ts";

test("redação real: ate/renda liquida/patrimonio corrigem", () => {
  assert.equal(
    corrigirAcentos("parcela ate trinta por cento da renda liquida"),
    "parcela até trinta por cento da renda líquida",
  );
  assert.equal(
    corrigirAcentos("proteja seu patrimonio e o salario liquido"),
    "proteja seu patrimônio e o salário líquido",
  );
  // Verbo não acentua: "ele liquida a dívida" continua verbo.
  assert.equal(corrigirAcentos("ele liquida a divida"), "ele liquida a dívida");
  assert.deepEqual(
    problemasDeAcentoMeta(
      "Resumo limpo.",
      "Parcela até trinta por cento da renda líquida, sem comprometer o patrimônio.",
    ),
    [],
  );
});

test("detector: família -ável/-ível suspeita, palavra correta fora", () => {
  // -ida ficou fora do detector: particípio correto (esquecida, seguida,
  // vestida) é comum demais e o falso positivo queimava correção/janela;
  // adjetivo -ida conhecido entra no dicionário (rápida, tímida, rígida).
  assert.equal(corrigirAcentos("resposta timida e rigida"), "resposta tímida e rígida");
  assert.deepEqual(palavrasSuspeitasSemAcento("plano amigavel e flexivel"), [
    "amigavel",
    "flexivel",
  ]);
  assert.deepEqual(
    palavrasSuspeitasSemAcento("a partida esquecida na avenida foi medida"),
    [],
  );
  assert.deepEqual(palavrasSuspeitasSemAcento("valor responsavel e variavel"), []);
});

test("saneamento acentua título, resumo, meta, corpo e destaques", () => {
  const s = sanearConteudo({
    title: "Credito com garantia sem golpe",
    excerpt: "Proteja seu patrimonio sem pressa.",
    meta_description: "Parcela ate trinta por cento da renda liquida.",
    content:
      "Um texto de abertura direto.\n\n## O que conferir\n\nO salario liquido entra e o patrimonio fica protegido. Veja [reserva de emergencia](/post/reserva/).",
    hero_facts: [
      { value: "30%", label: "teto da parcela sobre a renda liquida", source: "Banco Central" },
    ],
  });
  assert.match(s.campos.title, /Crédito/);
  assert.match(s.campos.excerpt, /patrimônio/);
  assert.match(s.campos.meta_description, /até trinta por cento da renda líquida/);
  assert.match(s.campos.content, /salário líquido/);
  assert.match(s.campos.content, /patrimônio fica/);
  // URL do link interno não ganha acento (quebraria o destino).
  assert.match(s.campos.content, /\(\/post\/reserva\/\)/);
  assert.match(JSON.stringify(s.campos.hero_facts), /renda líquida/);
});

test("tags e destaques têm trava de acento", () => {
  assert.deepEqual(
    problemasDeAcentoCampos([
      { campo: "tags", texto: "salário líquido patrimônio" },
      { campo: "destaques", texto: "30% teto sobre a renda líquida" },
    ]),
    [],
  );
  const defeitos = problemasDeAcentoCampos([
    { campo: "tags", texto: "patrimonio" },
    { campo: "destaques", texto: "resposta rapida" },
  ]);
  assert.equal(defeitos.length, 2);
  assert.match(defeitos[0]!, /tags/);
  assert.match(defeitos[1]!, /destaques/);
});

test("destaques: correção compartilhada value/label/source", () => {
  assert.deepEqual(
    corrigirAcentosFatos([
      { value: "30%", label: "sobre a renda liquida", source: "Orgao oficial" },
    ]),
    [{ value: "30%", label: "sobre a renda líquida", source: "Órgão oficial" }],
  );
});

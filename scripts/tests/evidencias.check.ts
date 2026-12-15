import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditarFatos,
  chaveDePauta,
  normalizeFacts,
  pesquisarFontes,
  tagsEditoriais,
} from "../../src/lib/pipeline-core.ts";
import { edicao, normalizarBusca, revisoes, revisoesNovas } from "../../src/lib/edicao.ts";
import { revisarConteudo } from "../../src/lib/revisao-conteudo.ts";
import { centavos, dividir } from "../../src/lib/calculos.ts";
import { verificarPaginas } from "../internal-link-check.ts";

test("build: HTML vazio, noindex no sitemap e destino ausente impedem o deploy", () => {
  const base = "https://teste.local";
  const locs = [base + "/", base + "/post/a/"];
  const html = (url: string) =>
    `<link rel="canonical" href="${url}"><main><h1>Pauta</h1><a href="/post/a/">Ler</a></main>`;
  const pages = new Map([
    ["/", html(locs[0]!)],
    ["/post/a/", html(locs[1]!)],
  ]);
  const check = () => verificarPaginas(pages, locs, base, "", ["a"]);
  assert.deepEqual(check(), []);
  pages.set("/", "<main></main>");
  pages.set("/post/a/", '<meta name="robots" content="noindex"><a href="/erro/">Outro</a>');
  const erros = check().join(" ");
  for (const e of ["home sem artigos", "H1", "canonical", "noindex", "/erro/"])
    assert.ok(erros.includes(e));
});

test("consulta só domínios fixos, sem chave; não aceita outra competência nem recorte incompleto", async (t) => {
  let ano = 2026;
  let valor = "81,05";
  let final = "Os valores das tabelas";
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(new URL(url).hostname, "www.gov.br");
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    assert.deepEqual([...new Headers(init.headers).keys()], ["user-agent"]);
    return new Response(
      `<main>TABELAS VÁLIDAS A PARTIR DA COMPETÊNCIA JANEIRO DE ${ano} alíquota progressiva Microempreendedor Individual R$ 1.621,00 5% R$ ${valor} Plano Simplificado ${final}</main>`,
      { headers: { "content-type": "text/html" } },
    );
  });
  const run = () => pesquisarFontes("MEI em https://exemplo.com/", undefined, 2026);
  assert.match((await run()).fontes[0]!.trecho, /81,05/);
  valor = "81,50";
  assert.equal((await run()).fontes.length, 0);
  valor = "81,05";
  ano = 2025;
  assert.equal((await run()).falhas.length, 1);
  ano = 2026;
  final = "";
  assert.equal((await run()).fontes.length, 0);
});

test("PDF diferente ou página bloqueada não validam o cheque especial", async (t) => {
  let status = 200;
  t.mock.method(globalThis, "fetch", async () => new Response("8% ao mês", { status }));
  for (status of [200, 403, 500]) {
    const p = await pesquisarFontes("cheque especial");
    assert.equal(p.fontes.length, 0);
    assert.equal(p.falhas.length, 1);
  }
});

test("parecer positivo não legitima URL falsa, números pequenos, unidade trocada ou trecho inventado", async (t) => {
  const frase = "O CET inclui tarifas e impostos.";
  const fonte = {
    nome: "BCB",
    url: "https://www.bcb.gov.br/a",
    trecho: "O CET inclui tarifas e impostos. Exemplo: 8 meses.",
  };
  const prova = { id: 0, url: fonte.url, trecho: frase };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(new URL(url).hostname, "generativelanguage.googleapis.com");
    assert.equal(new Headers(init.headers).get("x-goog-api-key"), "teste");
    assert.equal(JSON.parse(String(init.body)).generationConfig.temperature, 0);
    const unidades = JSON.parse(
      JSON.parse(String(init.body)).contents[0].parts[0].text.split("Dados:\n")[1],
    ).unidades;
    const text = JSON.stringify({
      aprovado: true,
      pendencias: [],
      orientacoes: unidades.slice(1).map((u: { id: number }) => u.id),
      comprovacoes: [prova],
    });
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  const check = (s: string) =>
    auditarFatos({ apiKey: "teste", model: "m" }, [s], {
      fontes: [fonte],
      falhas: [],
      consultadas: [fonte.url],
    });
  assert.deepEqual(await check(frase), []);
  assert.ok((await check(`${frase} O prazo é de 8 dias.`)).length);
  prova.trecho = fonte.trecho;
  assert.ok((await check("A carência é de 8 dias.")).length);
  for (const n of ["8%", "0,8%", "R$ 8", "R$ 8,00", "doze por cento"])
    assert.ok((await check(`${frase} ${n}`)).length);
  prova.url += ".fake";
  assert.ok((await check(frase)).length);
  prova.url = fonte.url;
  prova.trecho = "O CET não inclui tarifas e impostos.";
  assert.ok((await check(frase)).length);
  assert.deepEqual(normalizeFacts([{ value: "8%", label: "taxa" }], "São 8 parcelas"), []);
  assert.deepEqual(normalizeFacts([{ value: "81,05", label: "valor" }], "Total: 8105"), []);
});

test("orientação genérica não dispensa prova de afirmação financeira nem de número por extenso", async (t) => {
  const fonte = {
    nome: "BCB",
    url: "https://www.bcb.gov.br/a",
    trecho:
      "O Custo Efetivo Total inclui tarifas e impostos. O contrato prevê dois meses de carência.",
  };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const unidades = JSON.parse(body.contents[0].parts[0].text.split("Dados:\n")[1]).unidades;
    const text = JSON.stringify({
      aprovado: true,
      pendencias: [],
      orientacoes: unidades.map((u: { id: number }) => u.id),
      comprovacoes: [],
    });
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  const check = (s: string) =>
    auditarFatos({ apiKey: "teste", model: "m" }, [s], {
      fontes: [fonte],
      falhas: [],
      consultadas: [fonte.url],
    });
  assert.match(
    (await check("O empréstimo inclui tarifas e impostos.")).join(" "),
    /afirmação sem trecho oficial/,
  );
  assert.match(
    (await check("O benefício é pago em até doze parcelas.")).join(" "),
    /afirmação sem trecho oficial/,
  );
  assert.deepEqual(
    await check("Defina um limite de gastos."),
    [],
    "recomendação prática sem cifra continua sendo orientação",
  );
});

test("recorte oficial de outro assunto não comprova a afirmação", async (t) => {
  const frase = "O empréstimo inclui tarifas e impostos.";
  const fonte = {
    nome: "BCB",
    url: "https://www.bcb.gov.br/a",
    trecho: "Outro assunto completamente diferente sobre poupança e metas.",
  };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const unidades = JSON.parse(body.contents[0].parts[0].text.split("Dados:\n")[1]).unidades;
    const prova = { id: unidades[0].id, url: fonte.url, trecho: fonte.trecho };
    const text = JSON.stringify({
      aprovado: true,
      pendencias: [],
      orientacoes: unidades.slice(1).map((u: { id: number }) => u.id),
      comprovacoes: [prova],
    });
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  });
  const out = await auditarFatos({ apiKey: "teste", model: "m" }, [frase], {
    fontes: [fonte],
    falhas: [],
    consultadas: [fonte.url],
  });
  assert.match(out.join(" "), /trecho oficial não corresponde à afirmação/);
});

test("títulos reordenados e tags equivalentes não geram duplicatas", () => {
  assert.equal(
    chaveDePauta("Organizar o primeiro salário em 2026"),
    chaveDePauta("Primeiro salário: como organizar?"),
  );
  assert.deepEqual(tagsEditoriais(["Dívidas", "dividas", "Juros"], ["Pix", "Filhos"]), [
    "Dívidas",
    "Juros",
  ]);
  assert.equal(normalizarBusca("DÍVIDAS"), normalizarBusca("dividas"));
});

test("edição: nenhum texto original em lugar da revisão; links válidos e edições futuras preservadas", () => {
  const slugs = new Set([...Object.keys(revisoes), ...Object.keys(revisoesNovas)]);
  for (const slug of slugs) {
    const md = revisarConteudo(slug, "original");
    assert.notEqual(md, "original", slug);
    assert.ok(md.includes("## "), slug);
    for (const [, s, barra] of md.matchAll(/\]\(\/post\/([^/)\s]+)(\/?)\)/g)) {
      assert.ok(slugs.has(s!), s);
      assert.equal(barra, "/", `link interno sem barra final: ${s}`);
    }
    assert.doesNotMatch(md, /\]\(\/nicho\/|cheque especial de doze/i);
    assert.equal(edicao(slug, "2026-12-18T00:00:00Z"), undefined);
  }
  for (const [slug, { atualizado }] of Object.entries(revisoesNovas)) {
    assert.ok(edicao(slug, atualizado), `revisão nova não aplicada: ${slug}`);
    assert.equal(
      edicao(slug, "2026-12-15T12:00:00.000000+00:00"),
      undefined,
      `revisão nova aplicada após edição: ${slug}`,
    );
  }
  assert.ok(
    edicao(
      "como-organizar-o-dinheiro-com-tdah",
      revisoesNovas["como-organizar-o-dinheiro-com-tdah"]!.atualizado,
    ),
  );
  assert.ok(edicao("primeiro-salario-como-organizar", "2026-12-13T20:55:10.269555+00:00"));
  assert.equal(edicao("primeiro-salario-como-organizar", "2026-12-14T00:00:00+00:00"), undefined);
});

test("repartição preserva centavos; valores malformados não entram na simulação", () => {
  assert.equal(centavos("R$ 1.234,05"), 123405);
  assert.equal(centavos("1.2.3"), null);
  assert.deepEqual(dividir(300, 700, 500000), [150000, 350000]);
  assert.deepEqual(dividir(1, 1, 101), [51, 50]);
  assert.equal(dividir(0, 0, 500), null);
});

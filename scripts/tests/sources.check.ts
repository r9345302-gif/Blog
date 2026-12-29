/**
 * Testes do modo "Fontes de referência": leitura de páginas, checagens de cópia/números e o ciclo completo.
 * Rodar: node --experimental-strip-types --test scripts/tests/*.check.ts
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- banco e estado falsos de teste com estruturas dinâmicas */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  copiedPhrases,
  inventedNumbers,
  NothingNewError,
  runNiche,
} from "../../src/lib/pipeline-core.ts";
import {
  extractArticle,
  isArticlePage,
  isFeed,
  largestFromSrcset,
  orderSourceQueue,
  parseFeed,
  robotsAllows,
  sameSiteLinks,
} from "../sources.ts";
import { imageProvider } from "../covers.ts";
import { originalVariants, COVER_TAG, miniCoverPath } from "../source-covers.ts";
import { createFakeGemini } from "./support/fake-gemini.mjs";
import { createClient } from "./support/fake-supabase.mjs";
import { D, freshDb, iso, niche } from "./support/sim.ts";

const g = globalThis as any;

test("feed RSS e Atom: pega os endereços dos itens", () => {
  const rss = `<?xml version="1.0"?><rss><channel><item><title>A</title><link>https://b.com/a</link></item><item><link><![CDATA[https://b.com/b]]></link></item></channel></rss>`;
  assert.equal(isFeed(rss), true);
  assert.deepEqual(parseFeed(rss), ["https://b.com/a", "https://b.com/b"]);
  const atom = `<feed><entry><link rel="alternate" href="https://b.com/c"/></entry></feed>`;
  assert.deepEqual(parseFeed(atom), ["https://b.com/c"]);
  assert.equal(isFeed("<!doctype html><html></html>"), false);
});

test("fila de fontes: a ordem do painel manda e fonte removida fica por último", () => {
  const items = [
    { url: "https://velho.com/a", created_at: "2026-01-01" },
    { url: "https://b.com/1", created_at: "2026-01-02" },
    { url: "https://a.com/2", created_at: "2026-01-03" },
    { url: "https://a.com/1", created_at: "2026-01-04" },
  ];
  const out = orderSourceQueue(items, ["https://a.com/rss/", "https://b.com/rss/"]);
  assert.deepEqual(
    out.map((x) => x.url),
    ["https://a.com/2", "https://a.com/1", "https://b.com/1", "https://velho.com/a"],
  );
});

test("fila de fontes: endereço inválido não quebra a ordenação", () => {
  const out = orderSourceQueue(
    [
      { url: "nao-e-url", created_at: "2025-01-01" },
      { url: "https://a.com/x", created_at: "2026-01-01" },
    ],
    ["https://a.com/feed/"],
  );
  assert.deepEqual(
    out.map((x) => x.url),
    ["https://a.com/x", "nao-e-url"],
  );
});

test("extractArticle: texto do <article>, sem menu/rodapé, com título e descrição da imagem", () => {
  const html = `<html><head><meta property="og:title" content="Título X"><meta property="og:image:alt" content="Um notebook na mesa"></head>
  <body><nav><p>menu menu menu menu menu menu menu</p></nav><article><h2>Primeira seção</h2><p>Este é um parágrafo com bastante texto real aqui.</p></article>
  <footer><p>rodapé rodapé rodapé rodapé rodapé rodapé</p></footer></body></html>`;
  const a = extractArticle(html);
  assert.equal(a.title, "Título X");
  assert.equal(a.imageAlt, "Um notebook na mesa");
  assert.equal(a.text, "## Primeira seção\n\nEste é um parágrafo com bastante texto real aqui.");
});

test("extractArticle: guarda a imagem principal (og:image) para virar capa", () => {
  const html = `<html><head><meta property="og:image" content="https://b.com/foto.jpg"><meta property="og:type" content="article"></head><body><article><h1>T</h1><p>Texto suficiente para o artigo ser considerado válido aqui.</p></article></body></html>`;
  assert.equal(extractArticle(html).imageUrl, "https://b.com/foto.jpg");
});

test("extractArticle: capa prefere a imagem que cita o personagem do título", () => {
  const html = `<html><head><meta property="og:title" content="Fato curioso sobre o casamento de Ino em Naruto">
    <meta property="og:image" content="https://b.com/maxresdefault-1.jpg"></head>
    <body><article><img src="https://b.com/ino-sai-740x415.jpg" width="740" alt="">
    <p>Texto suficiente para o artigo ser considerado válido aqui.</p></article></body></html>`;
  assert.equal(
    extractArticle(html, "https://b.com/post").imageUrl,
    "https://b.com/ino-sai-740x415.jpg",
  );
});

test("extractArticle: miniatura de YouTube perde para a imagem do personagem no texto", () => {
  const html = `<html><head><meta property="og:title" content="Casamento de Ino em Naruto">
    <meta property="og:image" content="https://b.com/ino-sai-740x415.jpg"></head>
    <body><article><img src="https://i.ytimg.com/vi/abc/maxresdefault.jpg" width="1280" alt="cosplay da Ino">
    <img src="https://b.com/ino-sai-740x415.jpg" width="740" alt="">
    <p>Texto suficiente para o artigo ser considerado válido aqui.</p></article></body></html>`;
  assert.equal(
    extractArticle(html, "https://b.com/post").imageUrl,
    "https://b.com/ino-sai-740x415.jpg",
  );
});

test("extractArticle: capa prefere o personagem do começo do título ao conceito", () => {
  const html = `<html><head><meta property="og:title" content="Sasuke com o Mangekyou Sharingan Eterno">
    <meta property="og:image" content="https://b.com/mangekyou-sharingan-eterno-madara.jpg"></head>
    <body><article>
      <img src="https://b.com/mangekyou-sharingan-eterno-madara.jpg" width="696" alt="">
      <img src="https://b.com/Sasuke-Wakens-His-Mangekyo-Sharingan.jpg" width="740" alt="">
      <p>Texto suficiente para o artigo ser considerado válido aqui.</p></article></body></html>`;
  assert.equal(
    extractArticle(html, "https://b.com/post").imageUrl,
    "https://b.com/Sasuke-Wakens-His-Mangekyo-Sharingan.jpg",
  );
});

test("extractArticle: capa usa a maior imagem do srcset, não a miniatura do corpo", () => {
  const html = `<html><head><meta property="og:title" content="Sasuke com o Mangekyou Sharingan Eterno"></head>
    <body><article>
      <img src="https://b.com/Sasuke-Wakens-740x400.jpg"
        srcset="https://b.com/Sasuke-Wakens-740x400.jpg 740w, https://b.com/Sasuke-Wakens-910x491.jpg 910w, https://b.com/Sasuke-Wakens.jpg 1452w" width="740" alt="">
      <p>Texto suficiente para o artigo ser considerado válido aqui.</p></article></body></html>`;
  assert.equal(
    extractArticle(html, "https://b.com/post").imageUrl,
    "https://b.com/Sasuke-Wakens.jpg",
  );
});

test("largestFromSrcset: escolhe a maior largura e aceita endereço relativo", () => {
  assert.equal(
    largestFromSrcset("/a/foto-330x178.jpg 330w, /a/foto-910x491.jpg 910w, /a/foto.jpg 1452w"),
    "/a/foto.jpg",
  );
  assert.equal(
    largestFromSrcset("https://b.com/a.jpg 1x, https://b.com/a-2x.jpg 2x"),
    "https://b.com/a-2x.jpg",
  );
  assert.equal(largestFromSrcset(""), "");
});

test("originalVariants: tira o sufixo de tamanho que o WordPress põe na miniatura", () => {
  assert.deepEqual(originalVariants("https://b.com/wp/2019/10/Sasuke-740x400.jpg"), [
    "https://b.com/wp/2019/10/Sasuke.jpg",
  ]);
  assert.deepEqual(originalVariants("https://b.com/foto.png?w=740"), []);
  assert.deepEqual(originalVariants("https://b.com/foto.jpg"), []);
});

test("miniaturas: a pequena tem o mesmo nome da normal, com -mini, e a tag acompanha", () => {
  assert.equal(miniCoverPath("sources/meu-post-hd2-thumb.webp"), "sources/meu-post-hd2-mini.webp");
  assert.equal(
    miniCoverPath("sources/outra-hd2-thumb.webp?x=1"),
    "sources/outra-hd2-thumb.webp?x=1",
    "sem o fim esperado, não mexe",
  );
  assert.match(
    `sources/meu-post-${COVER_TAG}-thumb.webp`,
    /-hd\d+-thumb\.webp$/,
    "a tag entra no nome do arquivo",
  );
});

test("extractArticle: aceita imagem com caminho relativo e descarta logotipo", () => {
  const html = `<html><head><meta property="og:title" content="Might Guy em Naruto"></head>
    <body><article><img src="/wp-content/logo-critical-720.jpg" width="720" alt="logo">
    <img src="/wp-content/might-guy.jpg" width="720" alt="Might Guy abre os portões">
    <p>Texto suficiente para o artigo ser considerado válido aqui.</p></article></body></html>`;
  assert.equal(
    extractArticle(html, "https://b.com/post").imageUrl,
    "https://b.com/wp-content/might-guy.jpg",
  );
});

test("isArticlePage: aceita artigo e recusa listas de categoria/tag/busca", () => {
  const article = `<html><head><meta property="og:type" content="article"></head><body><article><h1>Post</h1><p>texto</p></article></body></html>`;
  assert.equal(isArticlePage(article, "https://b.com/slug-do-post"), true);
  assert.equal(isArticlePage(article, "https://b.com/category/anime/naruto/"), false);
  assert.equal(isArticlePage(article, "https://b.com/tag/naruto"), false);
  assert.equal(isArticlePage(article, "https://b.com/search?q=naruto"), false);
  const list = `<html><head><meta property="og:type" content="website"></head><body><article>a</article><article>b</article><h1>Arquivos</h1></body></html>`;
  assert.equal(isArticlePage(list, "https://b.com/arquivos"), false);
  const noMarkup = `<html><body><article><h1>Post</h1><p>texto</p></article></body></html>`;
  assert.equal(isArticlePage(noMarkup, "https://b.com/2024/meu-post"), true);
});

test("sameSiteLinks: só links do mesmo site que parecem artigos", () => {
  const html = `<a href="/2024/meu-artigo">a</a><a href="https://outro.com/x-artigo">b</a><a href="/tag/abc">c</a><a href="/img/foto.jpg">d</a><a href="/">e</a>`;
  assert.deepEqual(sameSiteLinks(html, "https://b.com/"), ["https://b.com/2024/meu-artigo"]);
});

test("sameSiteLinks: ignora o menu e mantém só a área da fonte (anime, não games)", () => {
  const html = `
    <nav><a href="/detonados/outro-jogo-detonado-e-guias/">menu</a></nav>
    <main>
      <a href="/anime/naruto-episodio-1/">Naruto 1</a>
      <a href="/anime/sasuke-e-naruto-final/">Naruto final</a>
      <a href="/games/um-jogo-qualquer/">outro</a>
      <a href="/contato/">contato</a>
    </main>`;
  const links = sameSiteLinks(html, "https://criticalhits.com.br/category/anime/naruto/", 5);
  assert.deepEqual(links, [
    "https://criticalhits.com.br/anime/naruto-episodio-1/",
    "https://criticalhits.com.br/anime/sasuke-e-naruto-final/",
  ]);
});

test("sameSiteLinks: com links suficientes do tema, deixa de fora o resto da editoria", () => {
  const naruto = ["a", "b", "c", "d", "e"]
    .map((x) => `<a href="/anime/naruto-tema-${x}/">${x}</a>`)
    .join("");
  const html = `<article>${naruto}<a href="/anime/akame-ga-kill/vampire-survivors-guia/">jogo</a></article>`;
  const links = sameSiteLinks(html, "https://criticalhits.com.br/category/anime/naruto/", 20);
  assert.equal(links.length, 5);
  assert.equal(
    links.every((l) => l.includes("naruto-tema")),
    true,
  );
});

test("sameSiteLinks: endereço por data não limita a área", () => {
  const html = `<article><a href="/2023/outro-artigo">a</a><a href="/2024/meu-artigo">b</a></article>`;
  assert.deepEqual(sameSiteLinks(html, "https://b.com/2024/meu-artigo"), [
    "https://b.com/2023/outro-artigo",
  ]);
});

test("robots.txt: respeita Disallow e Allow para todos os robôs", () => {
  const r =
    "User-agent: *\nDisallow: /privado\nAllow: /privado/ok\n\nUser-agent: Outro\nDisallow: /";
  assert.equal(robotsAllows(r, "/blog/x"), true);
  assert.equal(robotsAllows(r, "/privado/a"), false);
  assert.equal(robotsAllows(r, "/privado/ok/b"), true);
});

test("robots.txt: '*' e '$' valem como curinga (categoria liberada, paginação bloqueada)", () => {
  const r =
    "User-agent: *\nDisallow: /category/*/page/\nDisallow: /tag/*/page/\nDisallow: /*?s=\nDisallow: /page/";
  // A fonte cadastrada é um arquivo de categoria: precisa ser liberada.
  assert.equal(robotsAllows(r, "/category/anime/naruto/"), true);
  // Já a paginação desse mesmo arquivo continua bloqueada.
  assert.equal(robotsAllows(r, "/category/anime/naruto/page/2/"), false);
  assert.equal(robotsAllows(r, "/tag/naruto/page/3/"), false);
  assert.equal(robotsAllows(r, "/blog/qualquer?utm_source=x"), true);
  assert.equal(robotsAllows(r, "/blog/busca?s=naruto"), false);
  assert.equal(robotsAllows(r, "/page/2"), false);
});

test("checagem de cópia: acha trechos de 6 palavras iguais ao original", () => {
  const orig = "O novo celular tem bateria de longa duração e tela grande.";
  assert.equal(
    copiedPhrases("Escrevi algo totalmente diferente sobre telefones.", [orig]).length,
    0,
  );
  assert.ok(
    copiedPhrases("Veja: o novo celular tem bateria de longa duração!", [orig]).length >= 1,
  );
});

test("checagem de cópia: nomes próprios e fatos com nome não contam como cópia", () => {
  const orig =
    "Might Guy abre o oitavo portão e usa o Elefante do Anoitecer contra Madara Uchiha no episódio 419.";
  assert.deepEqual(
    copiedPhrases("Naquele instante, Might Guy abre o oitavo portão diante de todos.", [orig]),
    [],
  );
  assert.ok(
    copiedPhrases("No original: Might Guy abre o oitavo portão e usa o Elefante do Anoitecer.", [
      orig,
    ]).length >= 1,
  );
});

test("números inventados: verifica também os valores pequenos, mas ignora numeração de listas", () => {
  const orig = "Custa R$ 1.299 e foi lançado em 2019.";
  assert.deepEqual(inventedNumbers("1. Por R$ 1299, desde 2019, com 3 cores.", [orig]), ["3"]);
  assert.deepEqual(inventedNumbers("Por R$ 4.999 desde 2019.", [orig]), ["4999"]);
});

test("gerador de capas: Cloudflare (grátis) quando há chave; IMAGE_PROVIDER força a escolha", () => {
  assert.equal(imageProvider({}), "gemini");
  assert.equal(
    imageProvider({ CLOUDFLARE_ACCOUNT_ID: "a", CLOUDFLARE_AI_TOKEN: "t" }),
    "cloudflare",
  );
  assert.equal(
    imageProvider({
      IMAGE_PROVIDER: "pollinations",
      CLOUDFLARE_ACCOUNT_ID: "a",
      CLOUDFLARE_AI_TOKEN: "t",
    }),
    "pollinations",
  );
});

// ---------------------------------------------------------------- ciclo completo com fonte falsa
const SOURCE_TEXT =
  "O aparelho custa R$ 1.299 desde 2019 e traz bateria reforçada para quem viaja muito. " +
  "Numa simulação da loja, separar 30% do valor, guardar R$ 500 por mês e esperar 6 meses aparece como caminho de compra planejada. " +
  "Mais detalhes técnicos sobre o produto analisado aqui. ".repeat(30);

async function world(nicheExtra: Record<string, unknown>, gem: Record<string, string>, items = 1) {
  const db = freshDb();
  db.source_items = [];
  db.niches.push(
    niche("Tech", {
      next_run_at: iso(D(0, 9)),
      source_mode: true,
      sources: ["https://b.com/feed"],
      ...nicheExtra,
    }),
  );
  const st: any = { now: D(0, 9), db, idc: 0, lock: 0, calls: 0 };
  g.__SIM = { st };
  const realFetch = g.fetch;
  const realTimeout = g.setTimeout;
  g.fetch = createFakeGemini({ st, behaviors: gem });
  g.setTimeout = (cb: () => void) => {
    queueMicrotask(cb);
    return 0;
  };
  const fetchSources = async () => {
    const out = [];
    for (let i = 0; i < items; i++) {
      const row = { id: "s" + i, niche_id: "n-Tech", url: `https://b.com/p${i}`, status: "new" };
      db.source_items.push(row);
      out.push({ id: row.id, url: row.url, title: `Original ${i}`, text: SOURCE_TEXT });
    }
    return out;
  };
  const ctx = {
    db: createClient(),
    gemini: { apiKey: "k", model: "m" },
    niche: db.niches[0],
    settings: db.site_settings[0],
    source: "robot" as const,
    fetchSources,
  };
  return {
    st,
    ctx,
    restore: () => {
      g.fetch = realFetch;
      g.setTimeout = realTimeout;
    },
  };
}

test("modo fontes: reescreve, cita a fonte, guarda a palavra-chave da foto e não reutiliza a página", async () => {
  const w = await world({ min_words: 600 }, {});
  try {
    const r = await runNiche(w.ctx);
    assert.equal(r.status, "published");
    const post = w.st.db.posts[0];
    assert.match(
      post.content,
      /\*\*Fontes consultadas:\*\* \[Original 0\]\(https:\/\/b\.com\/p0\)/,
    );
    assert.deepEqual(post.source_urls, ["https://b.com/p0"]);
    assert.equal(post.photo_keyword, "laptop");
    assert.equal(w.st.db.source_items[0].status, "used");
    assert.equal(w.st.db.ideas.length, 0, "não usa o brainstorm");
  } finally {
    w.restore();
  }
});

test("modo fontes: preço repetido do blog é removido pelo saneamento, não publicado como atual", async () => {
  const w = await world({ min_words: 600 }, { "*": "preco-blog" });
  try {
    assert.equal((await runNiche(w.ctx)).status, "published");
    assert.doesNotMatch(w.st.db.posts[0].content, /R\$ 1\.299|desde 2019/);
  } finally {
    w.restore();
  }
});

test("modo fontes: sem citar fontes quando desligado", async () => {
  const w = await world({ min_words: 600, cite_sources: false }, {});
  try {
    await runNiche(w.ctx);
    assert.ok(!w.st.db.posts[0].content.includes("Fontes consultadas"));
  } finally {
    w.restore();
  }
});

test("modo fontes: texto copiado descarta automático sem pendente", async () => {
  const w = await world({ min_words: 600 }, { "*": "copia" });
  try {
    assert.equal((await runNiche(w.ctx)).status, "descartado");
    assert.equal(w.st.db.posts.length, 0);
    assert.ok(w.st.db.pipeline_runs.some((x: any) => /trechos iguais ao original/.test(x.message)));
  } finally {
    w.restore();
  }
});

test("modo fontes: número ausente na fonte é saneado e não publica inventado", async () => {
  const w = await world({ min_words: 600 }, { "*": "inventa" });
  try {
    const r = await runNiche(w.ctx);
    assert.equal(
      r.status,
      "published",
      `${r.motivo} | ${w.st.db.pipeline_runs.map((x: any) => x.message).join(" || ")}`,
    );
    assert.doesNotMatch(w.st.db.posts[0].content, /R\$ 4\.999|desde 2019/);
    assert.ok(
      w.st.db.pipeline_runs.some((x: any) =>
        /números que não estão nas fontes: 4999/.test(x.message),
      ),
    );
  } finally {
    w.restore();
  }
});

test("modo fontes: número fora da fonte é saneado e publica automático mesmo com revisão do nicho", async () => {
  const w = await world({ min_words: 600, require_review: true }, { "*": "inventa" });
  try {
    assert.equal((await runNiche(w.ctx)).status, "published");
    assert.doesNotMatch(w.st.db.posts[0].content, /R\$ 4\.999|desde 2019/);
  } finally {
    w.restore();
  }
});

test("modo fontes: sem página nova não é falha (NothingNewError)", async () => {
  const w = await world({}, {}, 0);
  try {
    await assert.rejects(() => runNiche(w.ctx), NothingNewError);
  } finally {
    w.restore();
  }
});

test("modo fontes desligado: continua o fluxo normal de ideias", async () => {
  const w = await world({ source_mode: false, min_words: 1200 }, {});
  try {
    await runNiche(w.ctx);
    assert.equal(w.st.db.ideas.length, 5);
  } finally {
    w.restore();
  }
});

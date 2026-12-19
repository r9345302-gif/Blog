/** Feeds RSS/Atom do site. Rodar: node --experimental-strip-types --test scripts/tests/*.check.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { atomXml, escapeXml, rssXml } from "../../src/lib/feed.ts";

const site = {
  base: "https://exemplo.com/Blog",
  name: "Pauta",
  tagline: "Dinheiro, casa e cabeça",
  about: "Finanças pessoais em oito assuntos.",
  lang: "pt-BR",
};

const posts = [
  { slug: "antigo", title: "Artigo antigo", excerpt: "Resumo antigo", published_at: "2026-01-02T12:00:00Z" },
  { slug: "novo", title: "Artigo novo", excerpt: "Resumo novo", published_at: "2026-03-04T12:00:00Z", updated_at: "2026-03-05T12:00:00Z" },
];

test("escapeXml: caracteres especiais viram entidades", () => {
  assert.equal(escapeXml(`A & B <c> "d" 'e'`), "A &amp; B &lt;c&gt; &quot;d&quot; &apos;e&apos;");
  assert.equal(escapeXml(undefined as any), "");
});

test("RSS: só publicado, do mais novo para o mais antigo, com link, guid e pubDate", () => {
  const xml = rssXml(site, posts, new Date("2026-12-08T10:00:00Z"));
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<rss version="2.0"/);
  assert.ok(xml.includes("<link>https://exemplo.com/Blog/</link>"));
  assert.ok(xml.includes('<atom:link href="https://exemplo.com/Blog/feed.xml" rel="self" type="application/rss+xml" />'));
  assert.ok(xml.includes("<language>pt-BR</language>"));
  assert.ok(xml.includes("<lastBuildDate>Tue, 08 Dec 2026 10:00:00 GMT</lastBuildDate>"));
  assert.ok(xml.indexOf("Artigo novo") < xml.indexOf("Artigo antigo"), "mais novo primeiro");
  assert.ok(xml.includes("<guid isPermaLink=\"true\">https://exemplo.com/Blog/post/novo/</guid>"));
  assert.ok(xml.includes("<pubDate>Wed, 04 Mar 2026 12:00:00 GMT</pubDate>"));
  assert.equal((xml.match(/<item>/g) ?? []).length, 2);
});

test("RSS: título com acento e & não quebra o XML", () => {
  const xml = rssXml(site, [{ slug: "a", title: "Casa & dinheiro: o guia", excerpt: "Renda < fixa", published_at: "2026-02-01T00:00:00Z" }]);
  assert.ok(xml.includes("Casa &amp; dinheiro: o guia"));
  assert.ok(xml.includes("Renda &lt; fixa"));
});

test("feeds: no máximo 50 itens, do mais recente para trás", () => {
  const muitos = Array.from({ length: 60 }, (_, i) => ({
    slug: `p${i}`,
    title: `Post ${i}`,
    published_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
  }));
  const xml = rssXml(site, muitos);
  assert.equal((xml.match(/<item>/g) ?? []).length, 50);
  assert.ok(xml.includes("/post/p59/<"), "o mais novo (p59) está no feed");
  assert.ok(!xml.includes("/post/p9/</link>"), "o mais antigo ficou de fora");
});

test("feeds vazios continuam XML válido (sem itens)", () => {
  const rss = rssXml(site, []);
  const atom = atomXml(site, []);
  assert.ok(!rss.includes("<item>"));
  assert.ok(rss.includes("</channel>"));
  assert.ok(!atom.includes("<entry>"));
  assert.ok(atom.includes("</feed>"));
});

test("Atom: id, self, updated e summary por artigo; updated é o mais recente", () => {
  const xml = atomXml(site, posts, new Date("2026-12-08T10:00:00Z"));
  assert.ok(xml.includes('xml:lang="pt-BR"'));
  assert.ok(xml.includes('<link rel="self" href="https://exemplo.com/Blog/atom.xml" />'));
  assert.ok(xml.includes("<id>https://exemplo.com/Blog/</id>"));
  assert.ok(xml.includes("<updated>2026-03-05T12:00:00.000Z</updated>"), "usa updated_at do artigo mais novo");
  assert.ok(xml.includes("<summary>Resumo novo</summary>"));
  assert.ok(xml.includes("<id>https://exemplo.com/Blog/post/novo/</id>"));
  assert.equal((xml.match(/<entry>/g) ?? []).length, 2);
});

test("feeds: link, guid e id com exatamente uma barra final, sem barra dupla", () => {
  // Regressão do deploy de 19/12/2026: postUrl ganhou a barra canônica e o
  // <link>/href acrescentava outra, gerando .../post/<slug>// nos dois feeds.
  const comBarras = { ...site, base: "https://exemplo.com/Blog///" };
  const post = [{ slug: "/novo/", title: "Artigo novo", published_at: "2026-03-04T12:00:00Z" }];
  const rss = rssXml(comBarras, post);
  const atom = atomXml(comBarras, post);
  for (const xml of [rss, atom]) {
    assert.ok(
      !xml.replaceAll("https://", "").replaceAll("http://", "").includes("//"),
      "nenhuma barra dupla fora do esquema",
    );
    assert.ok(!xml.includes("/post/novo//"), "slug sem barra dupla");
  }
  assert.ok(rss.includes("<link>https://exemplo.com/Blog/post/novo/</link>"));
  assert.ok(rss.includes('<guid isPermaLink="true">https://exemplo.com/Blog/post/novo/</guid>'));
  assert.ok(atom.includes('<link href="https://exemplo.com/Blog/post/novo/" />'));
  assert.ok(atom.includes("<id>https://exemplo.com/Blog/post/novo/</id>"));
});

test("data inválida não aparece como Invalid Date", () => {
  const xml = rssXml(site, [{ slug: "x", title: "X", published_at: "ontem" }]);
  assert.ok(!xml.includes("Invalid Date"));
  assert.ok(!xml.includes("<pubDate>"), "sem data válida, o item fica sem pubDate");
});

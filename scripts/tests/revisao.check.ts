/**
 * Prevenção de travamento em revisão (2026-12-17): saneamento permanente,
 * auditoria estruturada com retry enxuto, exemplo fictício isento, acento
 * determinístico, fontes oficiais de taxas, reprocessamento do pendente mais
 * antigo e alerta de fila. Inclui os testes migrados do gancho temporário.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  auditarFatosDetalhado,
  corrigirAcentos,
  corrigirAcentosConteudo,
  pesquisarFontes,
  sanearConteudo,
  sanearPendente,
} from "../../src/lib/pipeline-core.ts";
import { D, Sim, freshDb, iso, niche } from "./support/sim.ts";

const base = (content: string) => ({
  title: "Título do artigo",
  excerpt: "Resumo do artigo.",
  meta_description: "Descrição do artigo.",
  content,
  hero_facts: [{ label: "Destaque", value: "80% dos adultos com TDAH" }],
});

test("saneamento remove estatística sem fonte e destaque numérico", () => {
  const r = sanearPendente(
    "como-organizar-as-contas-tdah",
    base(
      "Muita gente se organiza no papel. Cerca de 80% dos adultos com TDAH relatam dificuldade com contas. Comece pelo básico.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /80\s*%/);
  assert.match(r.campos.content, /muitas pessoas adultas com TDAH/);
  assert.doesNotMatch(JSON.stringify(r.campos.hero_facts), /80\s*%/);
  assert.ok(r.alteracoes.length > 0);
});

test("saneamento tira taxas específicas e deixa aviso", () => {
  const r = sanearPendente(
    "guardar-cem-reais-reserva-de-emergencia",
    base(
      "Com a Selic a 14,25% ao ano, a poupança rende 0,5% ao mês. Um CDB de 100% do CDI pode ser uma opção com liquidez.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /14,25|0,5%|100% do CDI/);
  assert.match(r.campos.content, /Taxas mudam/);
});

test("saneamento marca exemplo do casal como fictício e remove bloqueio judicial", () => {
  const r = sanearPendente(
    "conta-conjunta-ou-separada-casamento",
    base(
      "Quem ganha R$ 1.500 entra com 60% das contas. Em caso de dívida, pode haver bloqueio judicial da conta conjunta. Conversem antes.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /bloqueio judicial/i);
  assert.match(r.campos.content, /Exemplo fictício/);
  assert.match(r.campos.content, /R\$ 1\.500/);
});

test("saneamento remove valores DAS/salário mínimo e afirmação de saúde", () => {
  const pj = sanearPendente(
    "dinheiro-que-sobra-alta-faturamento-pj",
    base(
      "O DAS do MEI fica em R$ 86,05 neste ano. O salário mínimo de R$ 1.621 serve de referência. Separe o imposto todo mês.",
    ),
  );
  assert.equal(pj.residuos.length, 0);
  assert.doesNotMatch(pj.campos.content, /86,05|1\.621/);
  assert.match(pj.campos.content, /Confira antes de pagar/);

  const saude = sanearPendente(
    "conversas-dificeis-dinheiro-saude-casal",
    base(
      "Falar de dinheiro pode elevar a pressão arterial do casal. Escolham um horário calmo para conversar.",
    ),
  );
  assert.equal(saude.residuos.length, 0);
  assert.doesNotMatch(saude.campos.content, /pressão arterial/i);
  assert.match(saude.campos.content, /horário calmo/);
});

test("saneamento sem afirmação específica registra o motivo e não inventa alteração", () => {
  const r = sanearPendente(
    "formalizar-reajuste-salarial-email-rh",
    base(
      "Escreva um e-mail curto para o RH pedindo a formalização do reajuste combinado. Guarde a resposta por escrito.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.match(r.alteracoes.join(" "), /auditoria factual indisponível/);
});

test("saneamento pega redação real: cem por cento do CDI por extenso", () => {
  const r = sanearPendente(
    "guardar-cem-reais-reserva-de-emergencia",
    base(
      "Considere o exemplo de uma conta digital gratuita que rende cem por cento do CDI de forma automática. A poupança rende menos do que contas digitais gratuitas que oferecem liquidez diária e rendem cem por cento do CDI.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /cem por cento do CDI/i);
});

test("saneamento pega redação real: bloqueio de valores em conta conjunta", () => {
  const r = sanearPendente(
    "conta-conjunta-ou-separada-casamento",
    base(
      "### A conta conjunta pode ser bloqueada se um dos dois tiver dívidas?\nSim, a justiça pode determinar o bloqueio de valores em contas conjuntas se um dos titulares sofrer execução de dívidas. O saldo total da conta corre o risco de indisponibilidade até que a origem dos recursos seja comprovada por via judicial. Conversem antes de abrir.",
    ),
  );
  assert.equal(r.residuos.length, 0);
  assert.doesNotMatch(r.campos.content, /bloqueio de valores|indisponibilidade|execução de dívidas/i);
  assert.match(r.campos.content, /Conversem antes/);
});

test("saneamento genérico: frase exata da auditoria sai; problema no título vira resíduo", () => {
  const r = sanearConteudo(
    {
      title: "Como organizar as contas",
      excerpt: "Resumo.",
      meta_description: "Descrição.",
      content: "O prazo é de 9 dias. Comece anotando os gastos da semana.",
    },
    { frasesProblematicas: ["O prazo é de 9 dias."] },
  );
  assert.doesNotMatch(r.campos.content, /9 dias/);
  assert.match(r.campos.content, /anotando os gastos/);

  const central = sanearConteudo(
    {
      title: "O prazo é de 9 dias para organizar as contas",
      excerpt: "Resumo.",
      meta_description: "Descrição.",
      content: "Comece anotando os gastos da semana.",
    },
    { frasesProblematicas: ["O prazo é de 9 dias para organizar as contas"] },
  );
  assert.ok(central.residuos.some((x) => /título/.test(x)), "regra central não é apagada");
});

test("acento inequívoco é corrigido; aluguel não é mexido", () => {
  assert.equal(
    corrigirAcentos("Dividas e salario: orcamento, cartao e pro-labore"),
    "Dívidas e salário: orçamento, cartão e pró-labore",
  );
  assert.equal(corrigirAcentos("Aluguel sem fiador"), "Aluguel sem fiador");
  assert.equal(corrigirAcentos("DIVIDAS"), "DÍVIDAS");
});

test("terminações -ção/-são/-ência/-ância e palavras do título de 18/12 são corrigidas", () => {
  assert.equal(
    corrigirAcentos(
      "Como organizar as contas com oscilacao de energia: divida, emergencia, acao, decisao e importancia",
    ),
    "Como organizar as contas com oscilação de energia: dívida, emergência, ação, decisão e importância",
  );
  assert.equal(
    corrigirAcentos("Negociar beneficios se a resposta for nao: sistemas automaticos e cerebro"),
    "Negociar benefícios se a resposta for não: sistemas automáticos e cérebro",
  );
  assert.equal(corrigirAcentos("Oscilacao e Protecao"), "Oscilação e Proteção");
  // Sem radical antes da terminação, não inventa acento.
  assert.equal(corrigirAcentos("sao"), "sao");
});

test("correção no corpo não toca em URL, slug nem código", () => {
  const md =
    "Veja [plano de acao](/post/vergonha-do-nome-negativado-plano-de-acao/) e " +
    "[reserva de emergencia](/post/guardar-cem-reais-reserva-de-emergencia/). " +
    "Fonte: https://exemplo.com/oscilacao `codigo sem acento: acao`";
  assert.equal(
    corrigirAcentosConteudo(md),
    "Veja [plano de ação](/post/vergonha-do-nome-negativado-plano-de-acao/) e " +
      "[reserva de emergência](/post/guardar-cem-reais-reserva-de-emergencia/). " +
      "Fonte: https://exemplo.com/oscilacao `codigo sem acento: acao`",
  );
});

const auditorMock = (responder: (unidades: { id: number; texto: string }[], chamada: number) => unknown) => {
  let chamada = 0;
  return async (_url: string, init: RequestInit) => {
    chamada++;
    const body = JSON.parse(String(init.body));
    const unidades = JSON.parse(body.contents[0].parts[0].text.split("Dados:\n")[1]).unidades;
    const out = responder(unidades, chamada);
    if (out instanceof Response) return out;
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }],
    });
  };
};

test("auditoria estruturada: problema sai com tipo, severidade e frase exata", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    auditorMock((unidades) => ({
      aprovado: true,
      pendencias: [],
      orientacoes: unidades.map((u) => u.id),
      comprovacoes: [],
    })),
  );
  const r = await auditarFatosDetalhado(
    { apiKey: "teste", model: "m" },
    ["Título", "Resumo", "Descrição", "O prazo é de 9 dias. Anote os gastos.", "", ""],
    { fontes: [], falhas: [], consultadas: [] },
  );
  const problema = r.problemas.find((x) => x.tipo === "afirmacao-sem-trecho");
  assert.ok(problema);
  assert.equal(problema.severidade, "saneavel");
  assert.deepEqual(problema.frases, ["O prazo é de 9 dias."]);
  assert.equal(r.indisponivel, false);
});

test("auditoria: falha técnica tenta retry enxuto e registra a causa real", async (t) => {
  let payloads: number[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    auditorMock((unidades, chamada) => {
      payloads.push(unidades.length);
      if (chamada === 1)
        return new Response('{"error":"boom"}', { status: 400 });
      return {
        aprovado: true,
        pendencias: [],
        orientacoes: unidades.map((u) => u.id),
        comprovacoes: [],
      };
    }),
  );
  const r = await auditarFatosDetalhado(
    { apiKey: "teste", model: "m" },
    [
      "Título",
      "Resumo",
      "Descrição",
      "Anote os gastos. Confira o extrato. O prazo é de 9 dias.",
      "",
      "",
    ],
    { fontes: [], falhas: [], consultadas: [] },
  );
  assert.equal(r.indisponivel, false);
  assert.ok(payloads[1]! < payloads[0]!, "retry com payload menor");
  assert.match(r.avisos.join(" "), /retry enxuto|payload enxuto/);
});

test("auditoria indisponível nos dois payloads: causa registrada, sem frase genérica", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    auditorMock(() => new Response('{"error":"quota"}', { status: 429 })),
  );
  const r = await auditarFatosDetalhado(
    { apiKey: "teste", model: "m" },
    ["Título", "Resumo", "Descrição", "Anote os gastos da semana.", "", ""],
    { fontes: [], falhas: [], consultadas: [] },
  );
  assert.equal(r.indisponivel, true);
  assert.match(r.causa ?? "", /429|limite de uso/);
  assert.deepEqual(r.motivos, [], "indisponibilidade técnica não é motivo de revisão por si só");
});

test("exemplo fictício declarado é isento da checagem de valor; falha de fonte é aviso", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    auditorMock((unidades) => ({
      aprovado: true,
      pendencias: [],
      orientacoes: unidades.map((u) => u.id),
      comprovacoes: [],
    })),
  );
  const r = await auditarFatosDetalhado(
    { apiKey: "teste", model: "m" },
    [
      "Conta conjunta ou separada",
      "Resumo",
      "Descrição",
      "Exemplo fictício: quem ganha R$ 1.500 entra com 60% das contas.",
      "",
      "",
    ],
    {
      fontes: [],
      falhas: ["fonte não confirmada: X (resposta inválida)"],
      falhasDetalhes: [{ nome: "X", url: "https://exemplo.gov.br", causa: "resposta inválida" }],
      consultadas: [],
    },
  );
  assert.deepEqual(r.motivos, []);
  assert.match(r.avisos.join(" "), /fonte não confirmada: X \(resposta inválida\)/);
});

test("fontes novas: Selic e juros médios vêm da série oficial do BCB com data e valor", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.match(String(url), /^https:\/\/api\.bcb\.gov\.br\/dados\/serie\/bcdata\.sgs\.\d+\//);
    return Response.json([{ data: "01/12/2026", valor: "13.75" }]);
  });
  const selic = await pesquisarFontes("Selic e reserva de emergência");
  assert.equal(selic.fontes.length, 1);
  assert.match(selic.fontes[0]!.trecho, /01\/12\/2026/);
  assert.match(selic.fontes[0]!.trecho, /13,75%/);
  assert.match(selic.fontes[0]!.trecho, /percentual ao ano/);

  const cartao = await pesquisarFontes("trocar dívida cara do cartão de crédito rotativo");
  assert.ok(cartao.fontes.some((f) => /25477/.test(f.url)));
  assert.ok(cartao.fontes.every((f) => /média/.test(f.trecho) || /Selic/.test(f.trecho)));
});

test("DAS total é soma determinística das evidências, não valor sem confirmação", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    auditorMock((unidades) => ({
      aprovado: true,
      pendencias: [],
      orientacoes: unidades.map((u) => u.id),
      comprovacoes: [],
    })),
  );
  const r = await auditarFatosDetalhado(
    { apiKey: "teste", model: "m" },
    ["DAS do MEI", "Resumo", "Descrição", "O DAS de serviços soma R$ 86,05 no mês.", "", ""],
    {
      fontes: [
        {
          nome: "INSS — contribuição mensal de 2026",
          url: "https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal",
          trecho:
            "Microempreendedor Individual R$ 1.621,00 5% R$ 81,05 Plano Simplificado",
        },
        {
          nome: "INSS — acréscimos de ICMS e ISS no DAS do MEI",
          url: "https://www.gov.br/inss/pt-br/noticias/recolhimento-do-mei-passou-de-r-70-60-para-r-75-90",
          trecho: "acréscimo de R$ 1 no DAS. Para ISSQN, a soma é de R$ 5. São R$ 6 a mais.",
        },
      ],
      falhas: [],
      consultadas: [],
    },
  );
  assert.ok(
    !r.problemas.some((x) => x.tipo === "valor-sem-confirmacao"),
    "R$ 86,05 = R$ 81,05 + R$ 5 está confirmado pela composição",
  );
  assert.ok(r.valoresConfirmados.includes("R$86,05"));
});

test("robô reprocessa o pendente mais antigo, publica saneado e registra a tentativa", () => {
  const db = freshDb();
  db.niches.push(
    niche("Financas", { next_run_at: iso(D(1, 9)), created_at: iso(D(-5, 9)), min_words: 100 }),
  );
  const corpo = [
    "## Comece pelo básico",
    "Estudos mostram que 80% dos adultos relatam dificuldade com contas.",
    "A reserva de emergência cobre 6 meses de despesas essenciais, com prazo de 7 dias para saque e espera de 90 dias para uso do valor guardado, com calma e constância.",
    "palavra ".repeat(300).trim(),
  ].join("\n\n");
  db.posts.push({
    id: "pPendente",
    niche_id: "n-Financas",
    subtopic_id: null,
    title: "Organizar as contas sem travar",
    slug: "organizar-as-contas-sem-travar",
    excerpt: "Resumo.",
    meta_description: "Descrição.",
    status: "pending",
    word_count: 320,
    content: corpo,
    hero_facts: [],
    published_at: null,
    created_at: iso(D(-3, 9)),
  });
  const sim = new Sim(db);
  try {
    sim.tick(D(0, 9, 50));
    const post = sim.state.db.posts.find((p: any) => p.id === "pPendente");
    assert.equal(post.status, "published");
    assert.doesNotMatch(post.content, /80\s*%/);
    assert.ok(
      sim.state.db.pipeline_runs.some(
        (r: any) => r.step === "reprocess" && /tentativa 1/.test(r.message),
      ),
    );
  } finally {
    sim.close();
  }
});

test("fila de revisão grande e antiga gera alerta registrado (sem repetir a cada rodada)", () => {
  const db = freshDb();
  db.niches.push(
    niche("Financas", {
      next_run_at: iso(D(1, 9)),
      created_at: iso(D(-5, 9)),
      require_review: true,
    }),
  );
  for (let i = 0; i < 4; i++)
    db.posts.push({
      id: `p${i}`,
      niche_id: "n-Financas",
      subtopic_id: null,
      title: `Pendente ${i}`,
      slug: `pendente-${i}`,
      excerpt: "Resumo.",
      meta_description: "Descrição.",
      status: "pending",
      word_count: 100,
      content: "palavra ".repeat(100).trim(),
      hero_facts: [],
      published_at: null,
      created_at: iso(D(-4, 9)),
    });
  const sim = new Sim(db);
  try {
    sim.tick(D(0, 9, 50));
    sim.tick(D(0, 10));
    const alertas = sim.state.db.pipeline_runs.filter(
      (r: any) => r.step === "alert" && /fila-revisao:/.test(r.message),
    );
    assert.equal(alertas.length, 1, "alerta da fila deduplicado em 24 h");
    assert.match(alertas[0].message, /Reparo automático/);
    // 31/12/2026: reparo termina em publicação — o pendente mais antigo é
    // reescrito/reauditado na rodada e publica, então a janela não fica
    // vazia nem gera alerta de janela livre; o resto segue em reparo.
    assert.equal(
      sim.state.db.pipeline_runs.filter(
        (r: any) => r.step === "alert" && /janela-livre-sem-publicar:/.test(r.message),
      ).length,
      0,
    );
    assert.equal(sim.state.db.posts.filter((p: any) => p.status === "published").length, 1);
    assert.equal(sim.state.db.posts.filter((p: any) => p.status === "pending").length, 3);
  } finally {
    sim.close();
  }
});

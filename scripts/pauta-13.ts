/**
 * Gancho temporário (18/12/2026): artigo da segunda parcela do 13º aprovado
 * pelo Robert para a janela das 9h de Brasília.
 *
 * O texto já estava preparado e conferido (conta do exemplo e links
 * internos), então o robô NÃO gera outro com o Gemini: ele registra o tema
 * na fila do nicho Primeiros passos (subtema mais antigo + nicho mais
 * atrasado) e, quando uma janela da cadência estiver livre no dia 18,
 * publica o texto preparado como o artigo daquela janela. Fora da janela,
 * nada é publicado; se as duas janelas do dia forem usadas por outra
 * publicação, o tema expira em vez de sair atrasado com data errada.
 *
 * Remover este arquivo e a chamada em generate.ts depois da publicação.
 */
import { cadenceTimeZone, type CadenceState } from "../src/lib/cadencia.ts";
import { nextRun, type PipelineNiche } from "../src/lib/pipeline-core.ts";

type DB = any;

export const PAUTA_13 = {
  slug: "segunda-parcela-13-salario-o-que-fazer",
  title: "Segunda parcela do 13º: o que fazer com ela sem gastar tudo no Natal",
  excerpt:
    "A segunda parcela do 13º de 2026 cai até sexta, 18 de dezembro, já com INSS e Imposto de Renda descontados. Veja como separar o valor antes do Natal e não começar janeiro no vermelho.",
  dataLocal: "2026-12-18",
  coverHint:
    "Brazilian worker at a home table in December separating holiday bonus money into envelopes for January bills, debt payment and Christmas gifts, piggy bank beside the envelopes",
  photoKeyword: "christmas bonus money envelopes",
  tags: ["13º salário", "segunda parcela", "Natal", "primeiros passos", "reserva de emergência"],
  content: `A segunda parcela do 13º salário de 2026 deve cair até **sexta-feira, 18 de dezembro**. O prazo legal é 20 de dezembro, mas neste ano o dia 20 é domingo, então o crédito é antecipado para o último dia útil. E ela costuma vir menor que a primeira: é nela que a empresa desconta o INSS e o Imposto de Renda calculados sobre o 13º inteiro, além de abater o adiantamento pago até novembro.

Ou seja: não planeje o Natal contando com "a outra metade" do salário. Planeje com o valor líquido que realmente vai entrar — e decida o destino dele antes que ele caia na conta.

## Por que a segunda parcela vem menor

A primeira parcela é um adiantamento, sem descontos. A segunda é o acerto: 13º integral, menos o adiantamento, menos INSS, menos Imposto de Renda quando houver. Em 2026, quem recebe até R$ 5.000 de 13º fica com o imposto zerado pela nova redução, então, para muita gente, o único desconto é o INSS.

Um exemplo com salário de R$ 3.000 e o ano todo trabalhado:

| Item | Valor |
| --- | --- |
| 13º integral | R$ 3.000,00 |
| Adiantamento (primeira parcela) | - R$ 1.500,00 |
| INSS sobre o 13º integral | - R$ 248,60 |
| Imposto de Renda | R$ 0,00 |
| **Segunda parcela líquida** | **R$ 1.251,40** |

Os valores são ilustrativos. Confira o seu holerite: médias de horas extras, comissões, meses trabalhados e dependentes mudam a conta. Se você está organizando o dinheiro pela primeira vez, o passo a passo de [como organizar o primeiro salário](/post/primeiro-salario-como-organizar/) ajuda a montar a base antes de decidir o destino do 13º.

## Separe em três destinos, no dia em que cair

Dinheiro sem destino vira gasto de dezembro. Uma divisão simples para a segunda parcela:

1. **Janeiro primeiro.** IPVA, IPTU, material escolar e o cartão das festas vencem logo no começo do ano. Separe uma parte só para isso, numa caixinha ou conta separada.
2. **Dívida cara ou reserva.** Se existe dívida com juros altos, ela costuma render mais que qualquer aplicação: compare as opções em [dívidas caras e baratas: qual credor pagar primeiro](/post/dividas-caras-e-baratas-qual-credor-pagar-primeiro/). Sem dívida cara, a parte vai para a reserva de emergência.
3. **Natal com teto.** O que sobrar é o teto dos presentes e da ceia — não o contrário. Defina o teto antes de ir às compras e pague no débito ou no Pix para não empurrar a conta para janeiro.

No exemplo dos R$ 1.251,40, uma divisão possível seria: R$ 400 para as contas de janeiro, R$ 500 para dívida cara ou reserva, R$ 251,40 para o Natal e R$ 100 livres, sem culpa. Ajuste as proporções à sua realidade — o importante é a soma fechar no valor que caiu, e não no salário cheio.

## Três armadilhas de dezembro

- **Parcelar presente contando com o salário de janeiro.** Janeiro já tem as contas anuais; a parcela do presente compete com elas.
- **Usar o limite do cartão como se fosse parte do 13º.** Limite é dívida, não renda.
- **Deixar o dinheiro parado na conta corrente.** Saldo misturado com o do dia a dia some sem perceber. Transfira as partes separadas no mesmo dia do crédito; veja como [organizar contas automáticas](/post/como-organizar-contas-automaticas/) para não depender de lembrar.

## E se a segunda parcela não cair até 18 de dezembro?

Guarde o holerite e o extrato e fale primeiro com o RH ou o departamento pessoal da empresa. O prazo legal continua sendo 20 de dezembro; como neste ano ele cai num domingo, a orientação é o pagamento até sexta, dia 18. Se houver atraso sem explicação, o sindicato da categoria e a Superintendência Regional do Trabalho podem orientar os próximos passos.

## Perguntas frequentes

### A segunda parcela do 13º tem desconto de INSS e Imposto de Renda?

Sim. Os dois são calculados sobre o 13º integral e descontados de uma vez na segunda parcela. Em 2026, a redução do Imposto de Renda zera o imposto de quem recebe até R$ 5.000 de 13º.

### Quem trabalhou só parte do ano recebe quanto?

O 13º é proporcional: 1/12 da remuneração de dezembro por mês trabalhado, e fração de 15 dias ou mais conta como mês cheio. A segunda parcela segue a mesma lógica de acerto, com os descontos sobre o valor proporcional.

### Vale usar toda a segunda parcela para quitar dívida?

Se a dívida é cara, como cartão rotativo ou cheque especial, quitar costuma ser a melhor decisão. Só evite zerar tudo e ficar sem nada para as contas de janeiro — separe ao menos o essencial antes.

---

*Parte do conteúdo é produzida com apoio de inteligência artificial.*`,
};

const FILA_DESDE = "2020-01-01T00:00:00.000Z"; // subtema/nicho mais antigos = frente da fila

/** Data local (AAAA-MM-DD) no fuso do site. */
export function dataLocalPauta13(now: Date, timeZone?: string | null): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: cadenceTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export type DecisaoPauta13 = "aguardar" | "publicar" | "expirada";

/** Só publica no dia 18/12/2026 e com janela da cadência livre. */
export function decisaoPauta13(now: Date, cadence: CadenceState): DecisaoPauta13 {
  const hoje = dataLocalPauta13(now, cadence.timezone);
  if (hoje > PAUTA_13.dataLocal) return "expirada";
  if (hoje === PAUTA_13.dataLocal && cadence.canPublish) return "publicar";
  return "aguardar";
}

function slugifyTag(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function acharNicho(db: DB): Promise<PipelineNiche | null> {
  const { data, error } = await db.from("niches").select("*").eq("active", true);
  if (error) throw error;
  const niches = (data ?? []) as PipelineNiche[];
  // Slug/nome reais podem variar ("primeiros-passos-com-dinheiro",
  // "Dinheiro: primeiros passos"): compara normalizado, sem acento/caixa.
  const bate = (n: PipelineNiche) =>
    slugifyTag(String(n.slug ?? "")).includes("primeiros-passos") ||
    slugifyTag(String(n.name ?? "")).includes("primeiros-passos");
  const achado = niches.find(bate) ?? null;
  if (!achado)
    console.warn(
      `🧪 PAUTA 13º: nicho Primeiros passos não encontrado entre os ativos (${niches
        .map((n) => `${n.name} [${n.slug}]`)
        .join("; ") || "nenhum"}); nada registrado nesta rodada.`,
    );
  return achado;
}

async function postExistente(db: DB): Promise<{ id: string; status: string } | null> {
  const { data, error } = await db
    .from("posts")
    .select("id,status")
    .eq("slug", PAUTA_13.slug)
    .limit(1);
  if (error) throw error;
  return data?.[0] ?? null;
}

/**
 * Registra o tema na fila do nicho Primeiros passos: subtema "new" mais
 * antigo da fila e nicho como o mais atrasado, para ser o artigo da janela
 * das 9h. Idempotente; não faz nada se o post já existir.
 */
export async function registrarPauta13NaFila(
  db: DB,
  now = new Date(),
  timeZone?: string | null,
  cadence?: CadenceState,
): Promise<"na-fila" | "ja-existe" | "sem-nicho" | "expirada"> {
  const niche = await acharNicho(db);
  if (!niche) return "sem-nicho";
  const existente = await postExistente(db);
  if (existente) {
    console.log(
      `🧪 PAUTA 13º: post ${PAUTA_13.slug} já existe (status ${existente.status}); nada a registrar na fila.`,
    );
    return "ja-existe";
  }

  const { data: subs, error: subErr } = await db
    .from("subtopics")
    .select("id,status")
    .eq("niche_id", niche.id)
    .eq("title", PAUTA_13.title)
    .limit(1);
  if (subErr) throw subErr;
  let sub = subs?.[0];
  let jaEstava = false;

  const hoje = dataLocalPauta13(now, timeZone ?? cadence?.timezone);
  const janelasOcupadas =
    hoje === PAUTA_13.dataLocal && (cadence?.publishedToday ?? 0) >= 2;
  if (hoje > PAUTA_13.dataLocal || janelasOcupadas) {
    if (sub && sub.status === "new")
      await db.from("subtopics").update({ status: "discarded" }).eq("id", sub.id);
    console.log(
      janelasOcupadas
        ? "🧪 PAUTA 13º expirada: as duas janelas de 18/12 já foram usadas; tema descartado em vez de publicar atrasado."
        : "🧪 PAUTA 13º: janela de 18/12 passou sem publicar; tema descartado da fila.",
    );
    return "expirada";
  }

  if (!sub) {
    const { data: idea, error: ideaErr } = await db
      .from("ideas")
      .insert({
        niche_id: niche.id,
        title: PAUTA_13.title,
        summary:
          "Segunda parcela do 13º cai até sexta, 18/12/2026, com INSS e IR descontados; como separar o valor líquido antes do Natal. Artigo preparado e aprovado pelo Robert para a janela das 9h.",
        status: "expanded",
        created_at: FILA_DESDE,
      })
      .select("id")
      .single();
    if (ideaErr) throw ideaErr;
    const { data: novo, error: novoErr } = await db
      .from("subtopics")
      .insert({
        idea_id: idea.id,
        niche_id: niche.id,
        title: PAUTA_13.title,
        angle:
          "Artigo preparado (conta conferida: salário R$ 3.000, INSS R$ 248,60, segunda parcela líquida R$ 1.251,40, IR zerado até R$ 5.000 em 2026). Publicar o texto preparado na janela das 9h de 18/12/2026, sem gerar outro.",
        status: "new",
        created_at: FILA_DESDE,
      })
      .select("id,status")
      .single();
    if (novoErr) throw novoErr;
    sub = novo;
  } else if (sub.status === "new") {
    await db.from("subtopics").update({ created_at: FILA_DESDE }).eq("id", sub.id);
    jaEstava = true;
  } else {
    // Subtema usado/descartado sem post correspondente não pode travar em
    // silêncio (foi o sintoma da rodada #1186): volta para a fila.
    await db
      .from("subtopics")
      .update({ status: "new", created_at: FILA_DESDE })
      .eq("id", sub.id);
    console.log(
      `🧪 PAUTA 13º: subtema estava "${sub.status}" sem post; devolvido à fila como "new".`,
    );
  }

  // Nicho mais atrasado da fila: nenhum outro nicho fura a frente na janela.
  await db
    .from("niches")
    .update({ next_run_at: FILA_DESDE, paused_reason: null })
    .eq("id", niche.id);
  console.log(
    `🧪 PAUTA 13º na fila${jaEstava ? " (já registrada em rodada anterior)" : ""}: "${PAUTA_13.title}" é o próximo do nicho ${niche.name}, para a janela das 9h de 18/12 (cadência 2/dia respeitada).`,
  );
  return "na-fila";
}

/**
 * Publica o texto preparado se hoje for 18/12/2026 e a janela estiver
 * livre. Devolve true se publicou (a janela fica usada por este artigo).
 */
export async function publicarPauta13SeJanela(
  db: DB,
  cadence: CadenceState,
  now = new Date(),
): Promise<boolean> {
  if (decisaoPauta13(now, cadence) !== "publicar") return false;
  // Garante registro + publicação na mesma rodada, mesmo se o registro
  // antecipado tiver falhado fora da janela.
  await registrarPauta13NaFila(db, now, cadence.timezone, cadence);
  const niche = await acharNicho(db);
  if (!niche) return false;
  if (await postExistente(db)) return false;

  const { data: subs } = await db
    .from("subtopics")
    .select("id")
    .eq("niche_id", niche.id)
    .eq("title", PAUTA_13.title)
    .eq("status", "new")
    .limit(1);
  const subtopicId = subs?.[0]?.id ?? null;

  const { data: post, error } = await db
    .from("posts")
    .insert({
      niche_id: niche.id,
      subtopic_id: subtopicId,
      title: PAUTA_13.title,
      slug: PAUTA_13.slug,
      excerpt: PAUTA_13.excerpt,
      content: PAUTA_13.content,
      meta_description: PAUTA_13.excerpt,
      author_name: niche.author_name || "Redação Pauta",
      status: "published",
      word_count: PAUTA_13.content.split(/\s+/).filter(Boolean).length,
      hero_facts: [],
      published_at: now.toISOString(),
      cover_hint: PAUTA_13.coverHint,
      photo_keyword: PAUTA_13.photoKeyword,
    })
    .select("id")
    .single();
  if (error) throw error;

  if (subtopicId) await db.from("subtopics").update({ status: "used" }).eq("id", subtopicId);
  try {
    const tagRows = PAUTA_13.tags
      .map((name) => ({ name, slug: slugifyTag(name) }))
      .filter((t) => t.slug);
    const { data: tags, error: tagErr } = await db
      .from("tags")
      .upsert(tagRows, { onConflict: "slug", ignoreDuplicates: false })
      .select("id");
    if (tagErr) throw tagErr;
    const { error: linkErr } = await db
      .from("post_tags")
      .insert((tags ?? []).map((t: { id: string }) => ({ post_id: post.id, tag_id: t.id })));
    if (linkErr) throw linkErr;
  } catch (e) {
    console.warn(
      "🧪 PAUTA 13º: post publicado, mas as tags falharam:",
      e instanceof Error ? e.message : e,
    );
  }
  await db
    .from("niches")
    .update({ next_run_at: nextRun(niche, now, cadence.timezone) })
    .eq("id", niche.id);
  await db.from("pipeline_runs").insert({
    niche_id: niche.id,
    step: "publish",
    status: "ok",
    message: `🧪 PAUTA 13º publicado na janela das ${cadence.currentWindow}h: ${PAUTA_13.slug} (texto preparado aprovado pelo Robert)`,
    source: "robot",
  });
  console.log(
    `🧪 PAUTA 13º publicado na janela das ${cadence.currentWindow}h: ${PAUTA_13.slug} (capa ilustrada entra na manutenção desta rodada).`,
  );
  return true;
}

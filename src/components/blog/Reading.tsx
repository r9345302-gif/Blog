import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Bookmark, Check } from "lucide-react";
import type { Post } from "@/lib/types";
import { nomeCurto, type GrupoComAssuntos } from "@/lib/taxonomy";
import { useSalvos } from "@/lib/salvos";
import { ListCard, Meta, minutosDeLeitura } from "./PostCards";

/**
 * Blocos de leitura do MVP (sem e-mail): a conversão é o próximo artigo.
 * Quiz de primeiro guia, faixa de salvos, "Continue lendo", colunas
 * "Direto da Casa/Mente/Bolso", cartões de assunto e FAQ da home.
 */

/**
 * Botões de leitura. Sem `whitespace-nowrap` na base: um título longo de
 * próximo guia precisa quebrar dentro do cartão (coluna lateral de 220px,
 * "Continue lendo", Comece por aqui). Com nowrap na base, o
 * `whitespace-normal` local perdia na cascata do Tailwind e o texto vazava
 * para os dois lados do botão. Rótulos curtos continuam numa linha só
 * enquanto couberem.
 */
export const btnPrimary =
  "inline-flex min-h-[48px] max-w-full items-center justify-center gap-2 rounded-full bg-primary-btn px-[26px] py-3 text-center text-base font-bold leading-[1.1] text-white transition [overflow-wrap:anywhere] hover:bg-primary-btn-hover";
export const btnGhost =
  "inline-flex min-h-[48px] max-w-full items-center justify-center gap-2 rounded-full border border-foreground bg-transparent px-[26px] py-3 text-center text-base font-bold leading-[1.1] text-foreground transition [overflow-wrap:anywhere] hover:border-primary hover:text-orange-text";
export const btnGhostDark =
  "inline-flex min-h-[48px] max-w-full items-center justify-center gap-2 rounded-full border border-white/45 bg-transparent px-[26px] py-3 text-center text-base font-bold leading-[1.1] text-dark-card-ink transition [overflow-wrap:anywhere] hover:border-[#ffa26b] hover:text-[#ffa26b]";

/**
 * Variantes para botões de leitura com título longo, que quebram em várias
 * linhas (coluna lateral do artigo, "Continue lendo", Comece por aqui).
 * Sem `rounded-full`: num botão alto e estreito o raio de pílula vira uma
 * elipse desproporcional — e acrescentar `rounded-[18px]` depois da base
 * não resolve, porque na cascata do Tailwind o `rounded-full` vencia.
 * Raio fixo de 16px (rounded-2xl), proporcional em qualquer altura.
 * Alinhamento (justify/text) fica por conta de cada uso.
 */
export const btnPrimaryCard =
  "inline-flex min-h-[52px] max-w-full items-center gap-2 rounded-2xl bg-primary-btn py-3.5 font-bold leading-[1.35] text-white transition [overflow-wrap:anywhere] hover:bg-primary-btn-hover";
export const btnGhostCard =
  "inline-flex min-h-[52px] max-w-full items-center gap-2 rounded-2xl border border-foreground bg-transparent py-3.5 font-bold leading-[1.35] text-foreground transition [overflow-wrap:anywhere] hover:border-primary hover:text-orange-text";
export const btnGhostDarkCard =
  "inline-flex min-h-[52px] max-w-full items-center gap-2 rounded-2xl border border-white/45 bg-transparent py-3.5 font-bold leading-[1.35] text-dark-card-ink transition [overflow-wrap:anywhere] hover:border-[#ffa26b] hover:text-[#ffa26b]";

/**
 * Rótulo de botão/link com seta presa à última palavra: sem isso, num
 * cartão estreito (coluna lateral do artigo, "Continue lendo") a seta
 * caía sozinha para a linha seguinte ("Ver a trilha de Primeiros
 * passos" / "→"). O trecho final em `whitespace-nowrap` faz a última
 * palavra e a seta quebrarem juntas, nunca a seta isolada.
 */
export function RotuloComSeta({ texto }: { texto: string }) {
  const partes = texto.trim().split(/\s+/);
  const ultima = partes.pop() ?? "";
  const inicio = partes.join(" ");
  return (
    <span className="min-w-0">
      {inicio ? `${inicio} ` : ""}
      <span className="whitespace-nowrap">{ultima} →</span>
    </span>
  );
}

/** Guia em destaque do hero e do menu mobile (slug real, com fallback). */
export const GUIA_DESTAQUE_SLUG = "primeiro-salario-como-organizar";

export function guiaDestaque(posts: Post[]): Post | undefined {
  return posts.find((p) => p.slug === GUIA_DESTAQUE_SLUG) ?? posts[0];
}

interface Indicacao {
  rotulo: string;
  slug: string;
  assuntoSlug: string;
  porque: string;
}

/** Mapa do quiz/momentos do MVP, com slugs reais do blog. */
export const INDICACOES: Indicacao[] = [
  {
    rotulo: "Estou endividado(a) e não sei por onde atacar",
    slug: "levantamento-de-dividas",
    assuntoSlug: "sair-das-dividas",
    porque:
      "Antes de negociar qualquer coisa, você precisa enxergar o tamanho real do problema. Comece mapeando credores, valores, juros e prazos em uma lista única — é o passo que destrava todos os outros.",
  },
  {
    rotulo: "Acabei de começar a ganhar meu dinheiro",
    slug: "primeiro-salario-como-organizar",
    assuntoSlug: "primeiros-passos",
    porque:
      "Quem está começando ganha mais acertando a ordem do que cortando tudo: três contas, sete dias de calma e a reserva saindo antes do lazer. É o hábito que evita o vermelho logo no início.",
  },
  {
    rotulo: "Cuido de outras pessoas além de mim",
    slug: "reserva-de-emergencia-pais-idosos",
    assuntoSlug: "financas-para-familias",
    porque:
      "Quando outras pessoas dependem de você, a reserva precisa proteger a casa inteira — e crescer junto com as necessidades de quem você cuida, sem virar conflito entre irmãos.",
  },
  {
    rotulo: "Minha cabeça não para e eu esqueço as contas",
    slug: "como-organizar-o-dinheiro-com-tdah",
    assuntoSlug: "financas-para-neurodivergentes",
    porque:
      "Esquecer boleto não é falta de caráter. Sistemas automáticos e lembretes certos organizam o dinheiro sem depender de força de vontade nem de memória.",
  },
];

/** Resolve a indicação para um artigo real; sem o slug, usa o mais recente do assunto. */
export function resolverIndicacao(posts: Post[], ind: Indicacao): Post | undefined {
  return (
    posts.find((p) => p.slug === ind.slug) ??
    posts.find((p) => p.niche?.slug === ind.assuntoSlug) ??
    posts[0]
  );
}

export function QuizPrimeiroGuia({ posts }: { posts: Post[] }) {
  const [escolha, setEscolha] = useState<number | null>(null);
  const ind = escolha === null ? null : INDICACOES[escolha];
  const artigo = ind ? resolverIndicacao(posts, ind) : undefined;
  return (
    <div className="rounded-[24px] border border-border bg-card p-[34px_clamp(24px,4vw,44px)]">
      <h2 className="m-0 mb-2 text-[28px] font-extrabold leading-[1.25] tracking-[-0.01em]">
        Não sabe por onde começar?
      </h2>
      <p className="m-0 mb-[22px] max-w-[640px] leading-[1.6] text-muted-foreground">
        Escolha a frase que mais parece com o seu momento. A gente indica o primeiro guia para ler —
        um passo de cada vez, sem precisar ler o blog inteiro.
      </p>
      <div className="grid grid-cols-1 gap-3 min-[521px]:grid-cols-2 min-[1021px]:grid-cols-4">
        {INDICACOES.map((opcao, i) => (
          <button
            key={opcao.slug}
            type="button"
            aria-pressed={escolha === i}
            onClick={() => setEscolha(i)}
            className={`min-h-[76px] rounded-[16px] border-[1.5px] p-[18px_16px] text-left text-base font-extrabold leading-[1.35] transition max-[520px]:min-h-[56px] ${
              escolha === i
                ? "border-primary-btn bg-primary-btn text-white"
                : "border-foreground bg-transparent text-foreground hover:border-primary hover:text-orange-text"
            }`}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite" className="mt-[22px] border-t border-border pt-5">
        {ind && artigo ? (
          <>
            <p className="m-0 mb-3.5 max-w-[700px] leading-[1.65] text-muted-foreground">
              <strong className="text-foreground">Comece por “{artigo.title}”</strong> (
              {minutosDeLeitura(artigo)} min de leitura). {ind.porque}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Link to="/post/$slug" params={{ slug: artigo.slug }} className={btnPrimary}>
                <RotuloComSeta texto="Ler este guia" />
              </Link>
              <Link to="/nicho/$slug" params={{ slug: ind.assuntoSlug }} className={btnGhost}>
                <RotuloComSeta texto="Ver a trilha do assunto" />
              </Link>
            </div>
          </>
        ) : (
          <p className="m-0 max-w-[700px] leading-[1.65] text-muted-foreground">
            Toque em uma opção acima e receba a indicação do primeiro guia para o seu momento.
          </p>
        )}
      </div>
    </div>
  );
}

/** Faixa escura de salvos da home (substitui qualquer captura de e-mail). */
export function FaixaSalvos() {
  const salvos = useSalvos();
  const nota =
    salvos.length === 0
      ? "Você ainda não salvou nenhum guia neste navegador."
      : salvos.length === 1
        ? "Você tem 1 guia salvo neste navegador."
        : `Você tem ${salvos.length} guias salvos neste navegador.`;
  return (
    <section className="mt-[72px] grid items-center gap-9 rounded-[24px] bg-dark-card p-[44px_clamp(26px,4vw,52px)] text-dark-card-ink max-[1240px]:grid-cols-1 max-md:mt-14 lg:grid-cols-[1.1fr_1fr]">
      <div>
        <h2 className="m-0 mb-2.5 text-[30px] font-extrabold leading-[1.2] tracking-[-0.01em]">
          Não dá para ler agora? Salve e continue depois.
        </h2>
        <p className="m-0 text-[16.5px] leading-[1.55] text-dark-card-muted">
          Todo guia tem o botão Salvar junto ao autor. Os salvos ficam neste navegador, neste
          aparelho — e você volta a eles quando quiser, sem cadastro e sem perder o fio.
        </p>
      </div>
      <div className="flex flex-col items-stretch gap-3">
        <Link to="/comecar" hash="salvos" className={`${btnPrimary} w-full`}>
          Ver meus salvos
        </Link>
        <Link to="/comecar" className={`${btnGhostDark} w-full`}>
          Ver trilhas de leitura
        </Link>
        <p className="m-0 mt-0.5 text-center text-[14.5px] leading-[1.55] text-dark-card-muted">
          {nota}
        </p>
      </div>
    </section>
  );
}

/**
 * Cartão escuro "Continue lendo" do fim do artigo. O botão do próximo guia
 * ocupa a linha inteira (texto branco sobre laranja, 5,18:1); trilha e
 * salvos dividem a linha de baixo, sem sobreposição em nenhuma largura.
 */
export function ContinueLendo({
  assuntoNome,
  assuntoSlug,
  proximo,
}: {
  assuntoNome?: string | undefined;
  assuntoSlug?: string | undefined;
  proximo?:
    { slug: string; title: string; word_count?: number | null; content?: string } | undefined;
}) {
  if (!proximo && !assuntoSlug) return null;
  const rotuloAssunto = assuntoNome ? assuntoNome.toLowerCase() : "este assunto";
  return (
    <section
      aria-labelledby="continue-lendo-titulo"
      className="mt-12 rounded-[24px] bg-dark-card p-[40px_clamp(24px,4vw,44px)] text-dark-card-ink"
    >
      <h3
        id="continue-lendo-titulo"
        className="m-0 mb-2.5 text-[28px] font-extrabold leading-[1.25]"
      >
        Continue lendo
      </h3>
      <p className="m-0 mb-[22px] text-base leading-[1.55] text-dark-card-muted">
        Você leu sobre {rotuloAssunto}. O próximo passo natural está logo abaixo — ou volte à trilha
        completa do assunto.
      </p>
      <div className="flex flex-wrap gap-3">
        {proximo && (
          <Link
            to="/post/$slug"
            params={{ slug: proximo.slug }}
            className={`${btnPrimaryCard} min-w-0 flex-[1_1_100%] justify-center px-[22px] text-center text-base`}
          >
            <span className="min-w-0">
              Ler: {proximo.title}{" "}
              <span className="whitespace-nowrap">({minutosDeLeitura(proximo)} min) →</span>
            </span>
          </Link>
        )}
        {assuntoSlug && (
          <Link
            to="/nicho/$slug"
            params={{ slug: assuntoSlug }}
            className={`${btnGhostDarkCard} min-w-0 flex-[1_1_220px] justify-center px-[22px] text-center text-base`}
          >
            <span className="min-w-0">
              <RotuloComSeta texto={`Ver a trilha de ${assuntoNome ?? "assunto"}`} />
            </span>
          </Link>
        )}
        <Link
          to="/comecar"
          hash="salvos"
          className={`${btnGhostDarkCard} min-w-0 flex-[1_1_220px] justify-center px-[22px] text-center text-base`}
        >
          <span className="min-w-0">Meus salvos</span>
        </Link>
      </div>
    </section>
  );
}

const NUMEROS_GRUPO: Record<string, string> = { casa: "01", mente: "02", bolso: "03" };
const SUBS_GRUPO: Record<string, string> = {
  casa: "Morar sozinho, a dois ou em família",
  mente: "Dinheiro respeitando o seu ritmo",
  bolso: "Renda, dívidas e primeiros passos",
};

export function numeroGrupo(slug: string): string {
  return NUMEROS_GRUPO[slug] ?? "";
}
export function subGrupo(slug: string, fallback: string): string {
  return SUBS_GRUPO[slug] ?? fallback;
}

/** Coluna "Direto da Casa/Mente/Bolso" e trilhas do Comece por aqui. */
export function ColunaDireto({
  grupo,
  artigos,
  modo,
}: {
  grupo: GrupoComAssuntos;
  artigos: Post[];
  modo: "artigos" | "trilhas";
}) {
  return (
    <div className="flex flex-col rounded-[18px] border border-border bg-card p-[24px_26px]">
      <h3 className="m-0 mb-1 text-[22px] font-extrabold">
        {numeroGrupo(grupo.slug) && (
          <span className="mr-2 text-orange-text">{numeroGrupo(grupo.slug)}</span>
        )}
        {grupo.nome}
      </h3>
      <p className="m-0 mb-3.5 text-[14.5px] text-muted-foreground">
        {subGrupo(grupo.slug, grupo.descricao)}
      </p>
      <ul className="m-0 list-none p-0">
        {modo === "artigos" &&
          (artigos.length > 0 ? (
            artigos.map((p) => (
              <li key={p.id}>
                <Link
                  to="/post/$slug"
                  params={{ slug: p.slug }}
                  className="block min-h-[48px] border-t border-border px-0.5 py-3.5 no-underline hover:[&_.d-title]:text-orange-text"
                >
                  <span className="d-title block text-[16.5px] font-bold leading-[1.35] text-foreground">
                    {p.title}
                  </span>
                  <span className="mt-[3px] block text-[13px] font-semibold text-muted-foreground">
                    {p.niche ? `${nomeCurto(p.niche.slug, p.niche.name)} · ` : ""}
                    {minutosDeLeitura(p)} min
                  </span>
                </Link>
              </li>
            ))
          ) : (
            <li>
              <Link
                to="/assuntos"
                hash={`grupo-${grupo.slug}`}
                className="block min-h-[48px] border-t border-border px-0.5 py-3.5 no-underline hover:[&_.d-title]:text-orange-text"
              >
                <span className="d-title block text-[16.5px] font-bold leading-[1.35] text-foreground">
                  Ver os assuntos de {grupo.nome}
                </span>
                <span className="mt-[3px] block text-[13px] font-semibold text-muted-foreground">
                  Os guias desta frente já apareceram acima
                </span>
              </Link>
            </li>
          ))}
        {modo === "trilhas" &&
          grupo.assuntos.map((a) => (
            <li key={a.id}>
              <Link
                to="/nicho/$slug"
                params={{ slug: a.slug }}
                className="block min-h-[48px] border-t border-border px-0.5 py-3.5 no-underline hover:[&_.d-title]:text-orange-text"
              >
                <span className="d-title block text-[16.5px] font-bold leading-[1.35] text-foreground">
                  {a.nomeCurto}
                </span>
                <span className="mt-[3px] block text-[13px] font-semibold text-muted-foreground">
                  {a.total === 1 ? "1 artigo" : `${a.total} artigos`} na trilha
                </span>
              </Link>
            </li>
          ))}
      </ul>
      <Link
        to="/assuntos"
        hash={`grupo-${grupo.slug}`}
        className="mt-auto flex min-h-[48px] items-center border-t border-border pt-3.5 text-left text-[14.5px] font-extrabold text-orange-text no-underline"
      >
        <RotuloComSeta texto={`Ver assuntos de ${grupo.nome}`} />
      </Link>
    </div>
  );
}

/** Cartão de assunto do MVP (Todos os assuntos / página Assuntos). */
export function CartaoAssunto({
  grupoNome,
  nomeCurto,
  descricao,
  total,
  slug,
}: {
  grupoNome: string;
  nomeCurto: string;
  descricao: string;
  total: number;
  slug: string;
}) {
  return (
    <Link
      to="/nicho/$slug"
      params={{ slug }}
      className="group block h-full rounded-[18px] border border-border bg-card p-[22px] text-left text-foreground no-underline transition hover:-translate-y-1 hover:border-primary hover:shadow-[0_18px_40px_rgba(60,35,10,0.14)]"
    >
      <span className="block text-xs font-extrabold uppercase tracking-[0.12em] text-orange-text">
        {grupoNome}
      </span>
      <h3 className="mb-2 mt-2 text-[20px] font-extrabold leading-[1.25] group-hover:text-orange-text">
        {nomeCurto}
      </h3>
      <p className="m-0 mb-3.5 text-[14.5px] leading-normal text-muted-foreground">{descricao}</p>
      <span className="whitespace-nowrap text-sm font-extrabold">
        {total === 1 ? "1 artigo" : `${total} artigos`}{" "}
        <span className="text-orange-text" aria-hidden>
          →
        </span>
      </span>
    </Link>
  );
}

const FAQ: [string, string][] = [
  [
    "Preciso me cadastrar para ler?",
    "Não. Todos os guias estão abertos: é só escolher um assunto e começar. Salvar para ler depois também não pede cadastro — fica neste navegador, neste aparelho.",
  ],
  [
    "Por onde eu começo?",
    "Pelo guia em destaque no topo, pela indicação em um toque (“Não sabe por onde começar?”) ou pela trilha do assunto que combina com o seu momento — Casa, Mente ou Bolso.",
  ],
  [
    "Quanto tempo leva cada guia?",
    "De 5 a 7 minutos. Cada cartão mostra o tempo de leitura e a data antes do clique, para você escolher sabendo quanto tempo vai levar.",
  ],
  [
    "Preciso entender de finanças para acompanhar?",
    "Não. Os guias são escritos sem jargão, para quem mora sozinho, casais, famílias, autônomos e neurodivergentes. Cada texto termina com um passo concreto, não com teoria.",
  ],
];

export function PerguntasRapidas() {
  return (
    <div className="max-w-[860px]">
      {FAQ.map(([pergunta, resposta]) => (
        <details key={pergunta} className="border-t border-border py-1.5 last:border-b">
          <summary className="flex min-h-[52px] cursor-pointer items-center px-0.5 py-2 text-lg font-extrabold">
            {pergunta}
          </summary>
          <p className="m-0 mb-[18px] max-w-[720px] leading-[1.65] text-muted-foreground">
            {resposta}
          </p>
        </details>
      ))}
    </div>
  );
}

/** Lista de salvos (Comece por aqui), com estado vazio do MVP. */
export function ListaSalvos({ posts }: { posts: Post[] }) {
  const salvos = useSalvos();
  const lista = posts.filter((p) => salvos.includes(p.slug));
  if (lista.length === 0) {
    return (
      <div className="rounded-[18px] border-[1.5px] border-dashed border-border bg-card px-7 py-9 text-center">
        <Bookmark className="mx-auto mb-3 h-6 w-6 text-orange-text" aria-hidden />
        <p className="mx-auto m-0 mb-5 max-w-[460px] leading-[1.6] text-muted-foreground">
          Você ainda não salvou nenhum guia neste navegador. Abra um guia e toque em Salvar junto ao
          autor para voltar a ele depois.
        </p>
        <Link to="/arquivo" className={btnPrimary}>
          Ver todos os artigos
        </Link>
      </div>
    );
  }
  return (
    <div className="grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
      {lista.map((p) => (
        <ListCard key={p.id} post={p} />
      ))}
    </div>
  );
}

export function ProvaLeitura({
  totalGuias,
  totalAssuntos,
}: {
  totalGuias: number;
  totalAssuntos: number;
}) {
  const itens = [
    "Guias de 5 a 7 minutos",
    `${totalGuias} ${totalGuias === 1 ? "guia publicado" : "guias publicados"}`,
    `${totalAssuntos} assuntos em Casa, Mente e Bolso`,
    "Sem promessa milagrosa",
  ];
  return (
    <ul className="m-0 mt-[30px] flex list-none flex-wrap gap-x-7 gap-y-2 border-t border-border p-0 pt-5 text-[15px] font-semibold text-muted-foreground">
      {itens.map((item) => (
        <li key={item} className="flex items-center gap-2">
          <Check className="h-[17px] w-[17px] shrink-0 text-orange-text" aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

export { Meta, minutosDeLeitura };

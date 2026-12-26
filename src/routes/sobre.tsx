import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { settingsQuery, authorsQuery } from "@/lib/api";
import { loadSite, seoHead } from "@/lib/seo";
import { Check, X } from "lucide-react";
import { GUIA_DESTAQUE_SLUG, btnGhostDark, btnPrimary } from "@/components/blog/Reading";

export const Route = createFileRoute("/sobre")({
  loader: async ({ context: { queryClient } }) => {
    const [site] = await Promise.all([
      loadSite(queryClient),
      queryClient.ensureQueryData(authorsQuery()),
    ]);
    return { site };
  },
  head: ({ loaderData }) => {
    const seo = seoHead({
      site: loaderData?.site,
      title: "Sobre nós: quem faz o Pauta e como trabalhamos",
      description:
        "Finanças pessoais em português claro, com fontes oficiais, exemplos conferíveis e transparência sobre o uso de IA. Sem consultoria individual e sem cadastro.",
      path: "/sobre",
    });
    const origin = loaderData?.site?.origin;
    if (!origin) return seo;
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "AboutPage",
            "@id": `${origin}/sobre/`,
            name: "Sobre nós: quem faz o Pauta e como trabalhamos",
            url: `${origin}/sobre/`,
            inLanguage: loaderData.site.lang,
            isPartOf: { "@id": `${origin}/#website` },
            about: { "@id": `${origin}/#organization` },
          }),
        },
      ],
    };
  },
  component: About,
});

const E_SIM = [
  "Conteúdo educacional de finanças pessoais, em português claro",
  "Guias práticos com passo a passo e checklist dentro do texto",
  "Leitura aberta, sem cadastro, com salvos para ler depois",
  "Feito para quem mora sozinho, casais, famílias, autônomos e neurodivergentes",
];
const E_NAO = [
  "Não é consultoria financeira individual",
  "Não promete retorno, renda extra garantida nem “segredo” de investimento",
  "Não pede seu e-mail nem exige cadastro para você ler",
  "Não substitui um profissional habilitado em decisões importantes",
];

function About() {
  const { data } = useSuspenseQuery(settingsQuery());
  const { data: authors } = useSuspenseQuery(authorsQuery());
  return (
    <div className="site-gutter mx-auto max-w-7xl">
      <div className="max-w-[880px] pt-[52px]">
        <h1 className="m-0 mb-5 text-[56px] font-extrabold leading-[1.08] tracking-[-0.02em] max-[760px]:text-[40px]">
          Sobre nós
        </h1>
        <p className="m-0 font-serif text-[25px] leading-[1.6] max-[760px]:text-[21px]">
          O Pauta nasceu de uma constatação simples: quase ninguém tem problema de matemática com o
          dinheiro. O problema é de ordem, de cansaço e de cabeça cheia — e é aí que a gente entra.
        </p>
      </div>

      <div className="mt-9 max-w-[760px] space-y-5 font-serif text-[21px] leading-[1.72] max-[760px]:text-[19px]">
        <p className="m-0">
          Escrevemos finanças pessoais para a vida real brasileira, divididas em três frentes que
          não se misturam: <strong>Casa</strong>, para quem mora sozinho, vive a dois ou sustenta
          uma família; <strong>Mente</strong>, para neurodivergentes e introvertidos que precisam de
          sistemas que respeitem o próprio ritmo; e <strong>Bolso</strong>, para autônomos, quem
          está saindo das dívidas e quem está dando os primeiros passos.
        </p>
        <p className="m-0">
          Cada guia é curto, direto e termina com um passo que dá para fazer no mesmo dia. Sem
          jargão, sem promessa de enriquecimento rápido e sem fingir que planilha resolve o que é,
          no fundo, uma questão de hábito e de energia.
        </p>
        <p className="m-0">
          Os guias ficam abertos para ler a qualquer hora, sem cadastro: você começa pelo destaque,
          segue a trilha de um assunto e salva o que quiser reler depois. É assim que o Pauta
          cresce: um leitor de cada vez, uma conta organizada de cada vez.
        </p>
      </div>

      <div className="mt-12 flex max-w-[980px] gap-6 rounded-[18px] border border-border bg-card p-[30px] shadow-[0_18px_40px_rgba(60,35,10,0.14)] max-[760px]:flex-col">
        <span
          aria-hidden
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-btn text-[22px] font-black text-white"
        >
          p.
        </span>
        <div>
          <h2 className="m-0 mb-2.5 text-[26px] font-extrabold">Quem faz o Pauta</h2>
          <p className="m-0 leading-[1.65] text-muted-foreground">
            A Equipe Pauta pesquisa, escreve e revisa cada guia antes de publicar. Usamos
            inteligência artificial como apoio de produção — para rascunhar, organizar e conferir —
            e revisão editorial humana para garantir que cada número, prazo e recomendação faça
            sentido para a realidade de quem lê. Quando erramos, corrigimos e registramos a data de
            atualização no artigo.
          </p>
          {authors.length > 0 && (
            <ul className="m-0 mt-5 list-none space-y-2 p-0">
              {authors.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline gap-x-2.5">
                  <Link
                    to="/autor/$slug"
                    params={{ slug: a.slug }}
                    className="inline-flex min-h-[44px] items-center px-1 py-2 font-bold text-orange-text hover:underline"
                  >
                    {a.name}
                  </Link>
                  <span className="text-sm text-muted-foreground">
                    {a.role_label ||
                      (a.kind === "pessoa"
                        ? "Pessoa"
                        : a.kind === "assistente_ia"
                          ? "Assistente de IA"
                          : "Equipe editorial")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-6 grid max-w-[980px] gap-[18px] md:grid-cols-2">
        <div className="rounded-[18px] border border-border bg-card p-[26px]">
          <h2 className="m-0 mb-4 text-[22px] font-extrabold">O que o Pauta é</h2>
          <ul className="m-0 list-none space-y-3 p-0">
            {E_SIM.map((item) => (
              <li key={item} className="flex gap-2.5 leading-[1.55] text-muted-foreground">
                <Check
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#1e6b34] dark:text-[#7fd79a]"
                  aria-hidden
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[18px] border border-border bg-card p-[26px]">
          <h2 className="m-0 mb-4 text-[22px] font-extrabold">O que o Pauta não é</h2>
          <ul className="m-0 list-none space-y-3 p-0">
            {E_NAO.map((item) => (
              <li key={item} className="flex gap-2.5 leading-[1.55] text-muted-foreground">
                <X className="mt-0.5 h-5 w-5 shrink-0 text-[#b3261e]" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section
        aria-labelledby="about-reading-title"
        className="mt-[76px] grid items-center gap-9 rounded-[24px] bg-dark-card p-[44px_clamp(26px,4vw,52px)] text-dark-card-ink max-md:mt-14 lg:grid-cols-[1.1fr_1fr]"
      >
        <div>
          <h2
            id="about-reading-title"
            className="m-0 mb-2.5 text-[30px] font-extrabold leading-[1.2]"
          >
            Comece a ler agora
          </h2>
          <p className="m-0 text-[16.5px] leading-[1.55] text-dark-card-muted">
            O guia em destaque leva poucos minutos. Depois dele, a trilha do assunto mostra o
            próximo passo — e você salva o que quiser continuar depois.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-3">
          <Link
            to="/post/$slug"
            params={{ slug: GUIA_DESTAQUE_SLUG }}
            className={`${btnPrimary} w-full`}
          >
            Ler o guia em destaque&nbsp;→
          </Link>
          <Link to="/comecar" className={`${btnGhostDark} w-full`}>
            Ver por onde começar
          </Link>
        </div>
      </section>

      {data.editorial_policy?.trim() && (
        <section aria-labelledby="politica-titulo" className="mt-[76px] max-w-[880px] max-md:mt-14">
          <h2 id="politica-titulo" className="m-0 mb-4 text-[28px] font-extrabold">
            Como produzimos o conteúdo
          </h2>
          <p className="m-0 whitespace-pre-line leading-[1.7] text-muted-foreground">
            {data.editorial_policy}
          </p>
        </section>
      )}
    </div>
  );
}

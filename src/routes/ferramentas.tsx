import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { centavos, dividir } from "@/lib/calculos";
import { loadSite, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/ferramentas")({
  loader: ({ context }) => loadSite(context.queryClient),
  head: ({ loaderData }) =>
    seoHead({
      site: loaderData,
      path: "/ferramentas",
      title: "Calculadoras de orçamento e modelos de mensagens",
      description:
        "Simule a divisão de despesas, o custo de morar só, a reserva, as dívidas e o orçamento mensal. Adapte mensagens de negociação salarial.",
    }),
  component: Ferramentas,
});

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const reais = (valor: number) => moeda.format(valor / 100);
const modelos = [
  [
    "Pedir aumento",
    "Assunto: Revisão salarial após [projeto]\n\nOlá, [nome]. Desde [data], assumi [responsabilidade]. No projeto [nome], entreguei [resultado verificável]. Gostaria de discutir uma revisão salarial considerando essa mudança. Podemos conversar em [horários]?",
  ],
  [
    "Responder a uma proposta",
    "Obrigado pela proposta de [valor]. Antes de responder, posso confirmar por escrito a data de início, os benefícios e as responsabilidades? Consigo dar o retorno até [data].",
  ],
  [
    "Negociar uma alternativa",
    "Entendo a limitação atual. Podemos avaliar [alternativa] e marcar uma nova conversa em [data]? Gostaria de alinhar quais resultados serão considerados na próxima revisão.",
  ],
] as const;

function Simulador({
  id,
  title,
  labels,
  calculate,
  formula,
}: {
  id: string;
  title: string;
  labels: string[];
  calculate: (...args: number[]) => string;
  formula: string;
}) {
  const [values, setValues] = useState<string[]>([]);
  const numbers = labels.map((l, i) =>
    l === "Meses"
      ? /^(?:[1-9]|[1-9]\d|1[01]\d|120)$/.test(values[i] ?? "")
        ? Number(values[i])
        : null
      : centavos(values[i] ?? ""),
  );
  const complete = numbers.every((n): n is number => n !== null);
  return (
    <section id={id} className="scroll-mt-6 rounded-2xl border bg-card p-5 md:p-7">
      <h2 className="text-xl font-black">{title}</h2>
      <p className="my-3 text-sm text-muted-foreground">{formula}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {labels.map((label, i) => {
          const invalid = !!values[i] && numbers[i] === null;
          return (
            <label key={label} className="min-w-0 text-sm font-semibold">
              {label}
              {label !== "Meses" && " (R$)"}
              <input
                inputMode={label === "Meses" ? "numeric" : "decimal"}
                autoComplete="off"
                className="mt-1 block h-11 w-full rounded-lg border border-input bg-background px-3 text-base"
                placeholder={label === "Meses" ? "Ex.: 6" : "0,00"}
                value={values[i] ?? ""}
                aria-invalid={invalid}
                onChange={(e) => {
                  const next = [...values];
                  next[i] = e.target.value;
                  setValues(next);
                }}
              />
              {invalid && (
                <span className="text-primary">
                  {label === "Meses" ? "Digite de 1 a 120." : "Use um valor de 0 a 999.999.999,99."}
                </span>
              )}
            </label>
          );
        })}
      </div>
      <output className="mt-5 block rounded-xl bg-muted p-4 font-bold" aria-live="polite">
        {complete ? calculate(...numbers) : "Preencha os campos. Use 0 quando não houver gasto."}
      </output>
      <button
        onClick={() => setValues([])}
        className="mt-2 min-h-11 text-sm font-semibold underline"
      >
        Limpar valores
      </button>
    </section>
  );
}

function Ferramentas() {
  const [message, setMessage] = useState("");
  return (
    <div className="site-gutter mx-auto max-w-4xl space-y-6 py-10">
      <h1 className="text-4xl font-black tracking-tight">Calculadoras e modelos</h1>
      <p className="font-serif text-xl">
        Simulações sem cadastro. Os valores ficam apenas nesta tela e não são enviados ao Pauta. Use
        vírgula nos centavos.
      </p>
      <nav aria-label="Ir para a ferramenta" className="flex flex-wrap gap-2">
        {Object.entries({
          casal: "Casal",
          casa: "Morar só",
          reserva: "Reserva",
          dividas: "Dívidas",
          mes: "Orçamento",
          modelos: "Mensagens",
        }).map(([id, t]) => (
          <a
            key={id}
            href={`#${id}`}
            className="rounded-full bg-ink px-4 py-3 text-sm font-bold text-ink-foreground"
          >
            {t}
          </a>
        ))}
      </nav>
      <Simulador
        id="casal"
        title="Dividir despesas pela renda"
        labels={["Renda líquida de A", "Renda líquida de B", "Despesa comum"]}
        formula="Cada parte é a despesa multiplicada pela participação na renda total."
        calculate={(a, b, c) => {
          const parts = dividir(a, b, c);
          return parts
            ? `A: ${reais(parts[0])} · B: ${reais(parts[1])}.${c > a + b ? " A despesa supera a renda conjunta." : ""}`
            : "Informe ao menos uma renda positiva.";
        }}
      />
      <Simulador
        id="casa"
        title="Quanto custa morar só?"
        labels={[
          "Aluguel mensal",
          "Condomínio e contas",
          "Alimentação e transporte",
          "Mudança, caução e instalação",
        ]}
        formula="Some um mês de despesas aos gastos de entrada. Não inclua o primeiro aluguel duas vezes."
        calculate={(a, b, c, d) =>
          `Por mês: ${reais(a + b + c)}. Primeiro mês com a mudança: ${reais(a + b + c + d)}.`
        }
      />
      <Simulador
        id="reserva"
        title="Planejar uma reserva"
        labels={["Essenciais por mês", "Meses", "Já reservado"]}
        formula="Multiplique o custo mensal pelo período de proteção desejado, sem supor rendimento."
        calculate={(a, b, c) => `Meta: ${reais(a * b)}. Falta: ${reais(Math.max(0, a * b - c))}.`}
      />
      <Simulador
        id="dividas"
        title="Organizar parcelas no mês de menor renda"
        labels={[
          "Renda líquida no mês fraco",
          "Gastos essenciais",
          "Parcelas atuais",
          "Nova parcela proposta",
        ]}
        formula="Desconte despesas e parcelas da renda. Compare também o custo efetivo total e o prazo de cada contrato."
        calculate={(a, b, c, d) =>
          `Saldo antes da proposta: ${reais(a - b - c)}. Depois: ${reais(a - b - c - d)}. ${a - b - c - d < 0 ? "Faltaria dinheiro para cobrir o mês." : "Reserve margem para imprevistos."}`
        }
      />
      <Simulador
        id="mes"
        title="Montar o orçamento mensal"
        labels={["Renda disponível", "Contas fixas", "Gastos variáveis", "Meta de poupança"]}
        formula="Desconte gastos e a meta de economia da renda líquida do mês."
        calculate={(a, b, c, d) =>
          `Gastos: ${reais(b + c)}. Saldo após a meta: ${reais(a - b - c - d)}.`
        }
      />
      <section id="modelos" className="space-y-4">
        <h2 className="text-2xl font-black">Mensagens para negociar salário</h2>
        {modelos.map(([title, body]) => (
          <article key={title} className="rounded-xl border bg-card p-5">
            <h3 className="font-bold">{title}</h3>
            <p className="my-3 whitespace-pre-line font-serif text-lg">{body}</p>
            <button
              className="min-h-11 font-semibold text-primary underline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(body);
                  setMessage(`Modelo copiado: ${title}.`);
                } catch {
                  setMessage("Selecione o texto e copie pelo menu do navegador.");
                }
              }}
            >
              Copiar modelo
            </button>
          </article>
        ))}
        <p role="status">{message}</p>
      </section>
      <Link to="/arquivo" className="font-bold text-primary">
        Explorar artigos&nbsp;→
      </Link>
    </div>
  );
}

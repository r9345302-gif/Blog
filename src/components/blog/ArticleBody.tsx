import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { withBase } from "@/lib/utils";

/**
 * Corpo do artigo: markdown + sumário "Neste artigo" + âncoras por H2 + tabelas que
 * rolam no celular em vez de estourar a largura.
 *
 * Os ids dos H2 são derivados do próprio texto, iguais aos do sumário — nada de índice
 * posicional, que quebra quando o artigo é editado.
 */

/** Texto puro de um nó React (título com negrito, link etc. vira texto corrido). */
function textoDe(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textoDe).join("");
  if (typeof node === "object" && "props" in (node as never)) {
    return textoDe((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return "";
}

/** Slug estável e legível: "Como montar o orçamento" → "como-montar-o-orcamento". */
export function slugDeTitulo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}

export interface ItemSumario {
  id: string;
  texto: string;
}

/** Lê os "## " do markdown e monta o sumário, resolvendo ids repetidos. */
export function montarSumario(markdown: string): ItemSumario[] {
  const usados = new Map<string, number>();
  const itens: ItemSumario[] = [];
  for (const linha of markdown.split("\n")) {
    const m = /^##\s+(.+?)\s*$/.exec(linha);
    if (!m?.[1]) continue;
    const texto = m[1].replace(/[*_`[\]]/g, "").trim();
    const base = slugDeTitulo(texto) || `secao-${itens.length + 1}`;
    const n = (usados.get(base) ?? 0) + 1;
    usados.set(base, n);
    itens.push({ id: n === 1 ? base : `${base}-${n}`, texto });
  }
  return itens;
}

/** Botão "copiar link da seção": aparece no hover/foco (sempre visível no toque). */
function CopiarAncora({ id, titulo }: { id: string; titulo: string }) {
  const [copiado, setCopiado] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function copiar() {
    const url = `${window.location.origin}${window.location.pathname.replace(/\/$/, "")}/#${id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = document.createElement("textarea");
      el.value = url;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand("copy");
      } catch {
        /* sem Clipboard API: o link permanece na barra de endereço */
      }
      document.body.removeChild(el);
    }
    setCopiado(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copiar}
      aria-label={`Copiar link da seção ${titulo}`}
      className="ml-2 inline-flex h-7 w-7 shrink-0 translate-y-0.5 items-center justify-center rounded border border-transparent text-muted-foreground opacity-100 transition hover:border-border hover:text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
    >
      {copiado ? (
        <span aria-hidden className="text-[10px] font-bold text-primary">
          ✓
        </span>
      ) : (
        <span aria-hidden className="text-sm">
          #
        </span>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {copiado ? "Link copiado" : ""}
      </span>
    </button>
  );
}

export function CorpoDoArtigo({
  markdown,
  sumario,
  aposPrimeiro,
}: {
  markdown: string;
  sumario: ItemSumario[];
  /** Conteúdo que entra depois do primeiro parágrafo (usado no celular para a faixa de números). */
  aposPrimeiro?: ReactNode;
}) {
  // Contador de ids repetidos. Zera a cada render do corpo, antes de os H2 renderizarem,
  // para o id de um título não mudar a cada re-render (isso quebraria os links do sumário).
  const contador = useRef(new Map<string, number>());
  contador.current.clear();

  const components: Components = {
    h2: ({ children }) => {
      const texto = textoDe(children).trim();
      const base = slugDeTitulo(texto) || "secao";
      const n = (contador.current.get(base) ?? 0) + 1;
      contador.current.set(base, n);
      const id = n === 1 ? base : `${base}-${n}`;
      return (
        <h2 id={id} className="group scroll-mt-24">
          {children}
          <CopiarAncora id={id} titulo={texto} />
        </h2>
      );
    },
    th: ({ children, style }) => (
      <th scope="col" style={style}>
        {children}
      </th>
    ),
    table: ({ children }) => (
      <>
        <p className="mt-5 font-sans text-sm text-muted-foreground sm:hidden">
          Deslize a tabela para ver todas as colunas →
        </p>
        <div
          role="region"
          aria-label="Tabela com rolagem horizontal"
          tabIndex={0}
          className="my-6 overflow-x-auto border border-border shadow-[inset_-12px_0_12px_-12px_rgba(0,0,0,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full min-w-[520px] border-collapse text-sm">{children}</table>
        </div>
      </>
    ),
    a: ({ href, children }) =>
      href && href.startsWith("/") && !href.startsWith("//") ? (
        <a
          data-article-link="true"
          href={withBase(
            href.replace(
              /^(\/(?:post|tag|nicho|autor)\/[^/?#]+|\/(?:sobre|arquivo|assuntos|ferramentas|privacidade))(?=[?#]|$)/,
              "$1/",
            ),
          )}
        >
          {children}
        </a>
      ) : (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow">
          {children}
        </a>
      ),
    img: ({ src, alt, title }) => (
      <span className="my-8 block rounded-2xl border border-border bg-muted/40 p-3 md:p-4">
        <img
          src={src}
          alt={alt ?? ""}
          loading="lazy"
          decoding="async"
          className="w-full rounded-xl"
        />
        {title && (
          <span className="mt-3 block px-1 text-xs leading-relaxed text-muted-foreground">
            {title}
          </span>
        )}
      </span>
    ),
    blockquote: ({ children }) => (
      /* Bloco "quote" do robô = callout do MVP (fundo laranja claro sólido,
         Archivo, título em negrito laranja): "Checkpoint", "TL;DR",
         "Erro comum" — o "Na prática:" do MVP não existe neste artigo; o
         único blockquote dele é o "Checkpoint", que usa este mesmo estilo. */
      <aside className="callout my-6 space-y-2 rounded-[12px] border border-primary/25 bg-callout px-5 py-4 font-sans text-[0.95rem] leading-relaxed text-callout-foreground">
        {children}
      </aside>
    ),
  };

  const corte = useMemo(() => cortePrimeiroParagrafo(markdown), [markdown]);

  return (
    <>
      {sumario.length > 1 && <SumarioMobile itens={sumario} />}
      <div className="prose-article mt-8">
        {corte ? (
          <>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
              {corte.primeiro}
            </ReactMarkdown>
            {aposPrimeiro}
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
              {corte.resto}
            </ReactMarkdown>
          </>
        ) : (
          <>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
              {markdown}
            </ReactMarkdown>
            {aposPrimeiro}
          </>
        )}
      </div>
    </>
  );
}

/**
 * Divide o markdown depois do primeiro parágrafo, para encaixar um bloco no meio sem
 * quebrar o resto. Só divide quando o primeiro trecho parece mesmo um parágrafo de
 * abertura (tamanho razoável e sem começar por tabela/lista/código).
 */
function cortePrimeiroParagrafo(md: string): { primeiro: string; resto: string } | null {
  if (!md) return null;
  const i = md.indexOf("\n\n");
  if (i < 40 || i > 1200) return null;
  const primeiro = md.slice(0, i).trim();
  const resto = md.slice(i + 2).trim();
  if (!resto) return null;
  if (/^(\||#{1,6}\s|[-*]\s|\d+\.\s|>|```)/m.test(primeiro)) return null;
  return { primeiro, resto };
}

function SumarioMobile({ itens }: { itens: ItemSumario[] }) {
  return (
    <details className="mt-6 border border-border bg-card px-4 py-3 md:hidden">
      <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-muted-foreground">
        Neste artigo
      </summary>
      <nav aria-label="Sumário do artigo" className="mt-2">
        <ol className="space-y-1.5 text-sm">
          {itens.map((i) => (
            <li key={i.id}>
              <a href={`#${i.id}`} className="hover:text-primary">
                {i.texto}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}

/** Barra de progresso de leitura (3,5px, topo fixo, só na página do artigo).
 *
 * Por que ela sumia no site publicado, mesmo estando montada e com o CSS certo?
 * A versão anterior só ouvia o scroll do window e só calculava com
 * documentElement.scrollTop, sem reagir a resize/carregamento de imagens
 * (que mudam a altura da página) e sem nenhum outro gatilho de atualização.
 * Na prática, a largura ficava presa em 0% — barra invisível.
 * Agora: usa window.scrollY (com fallback para scrollTop), atualiza via
 * requestAnimationFrame em scroll (window e document), resize e load, e
 * recalcula 0,5s e 2s depois da montagem, quando imagens/fontes terminam
 * de carregar e a altura final da página se estabiliza. */
export function BarraProgressoLeitura() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    function atualizar() {
      const el = ref.current;
      if (!el) return;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const rolado =
        window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      const pct = total > 0 ? Math.min(100, Math.max(0, (rolado / total) * 100)) : 0;
      el.style.width = `${pct}%`;
    }
    function agendar() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(atualizar);
    }
    atualizar();
    window.addEventListener("scroll", agendar, { passive: true });
    document.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    window.addEventListener("load", agendar);
    const t1 = window.setTimeout(atualizar, 500);
    const t2 = window.setTimeout(atualizar, 2000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("scroll", agendar);
      document.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      window.removeEventListener("load", agendar);
    };
  }, []);
  return (
    <div
      ref={ref}
      id="barra-progresso-leitura"
      data-testid="barra-progresso-leitura"
      className="reading-progress"
      aria-hidden
    />
  );
}

/** Sumário lateral (desktop): fica no contêiner sticky da coluna direita, com
 *  destaque da seção atual (scroll-spy, como no MVP). */
export function SumarioLateral({ itens }: { itens: ItemSumario[] }) {
  const [ativo, setAtivo] = useState(itens[0]?.id ?? "");
  useEffect(() => {
    function onScroll() {
      let atual = itens[0]?.id ?? "";
      for (const item of itens) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top < 160) atual = item.id;
      }
      setAtivo(atual);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [itens]);
  if (itens.length < 2) return null;
  return (
    <nav
      aria-labelledby="sumario-titulo"
      className="hidden rounded-[18px] border border-border bg-card p-5 shadow-sm md:block"
    >
      <h2
        id="sumario-titulo"
        className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground"
      >
        Neste artigo
      </h2>
      <ol className="mt-2 space-y-1.5 border-l border-border pl-3 text-sm">
        {itens.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              aria-current={ativo === i.id ? "true" : undefined}
              className={`block border-l-[3px] py-0.5 pl-2 leading-snug transition hover:text-primary ${
                ativo === i.id
                  ? "-ml-[15px] border-primary bg-primary/10 font-bold text-primary"
                  : "-ml-[15px] border-transparent text-muted-foreground"
              }`}
            >
              {i.texto}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

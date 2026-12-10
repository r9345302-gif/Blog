import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { blogConfig } from "@/data/blog.config";
import { supabase } from "@/lib/supabase";
import { withBase } from "@/lib/utils";

/**
 * Componente único de inscrição por e-mail (1 campo + 1 botão).
 *
 * Fase 1: a interface e todos os estados já existem, mas o envio está desligado
 * (`blogConfig.email.enviando = false`) porque ainda não há provedor configurado.
 * Nesse caso ele mostra o bloco honesto "em breve" — nunca promete um e-mail de
 * confirmação que ninguém enviaria.
 *
 * Fase 3: ligar a flag e a função `subscribe_email` no banco. Nada muda na tela.
 */
type Estado = "parado" | "enviando" | "sucesso" | "inscrito" | "erro" | "invalido";

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const CHAVE_LOCAL = `newsletter:${blogConfig.id}:inscrito`;

function microcopyPadrao(variante: string, assunto?: string) {
  const m = blogConfig.email.microcopy;
  if (assunto && variante === "assunto") return m.assunto.replace("{assunto}", assunto);
  if (variante === "faixa") return m.home;
  if (variante === "artigo")
    return assunto ? m.artigo.replace("{assunto}", assunto) : m.artigo.replace(" de {assunto}", "");
  if (variante === "fim") return m.fimDoArtigo;
  if (variante === "compacto") return m.rodape;
  return m.home;
}

export function EmailSignup({
  variante = "cartao",
  assunto,
  titulo,
  className = "",
}: {
  /** Onde o bloco está: muda só o texto padrão e o espaçamento. */
  variante?: "faixa" | "cartao" | "assunto" | "artigo" | "fim" | "compacto" | undefined;
  /** Nome legível do assunto (para "Receba o próximo guia de X"). */
  assunto?: string | undefined;
  /** Sobrescreve o texto principal. */
  titulo?: string | undefined;
  className?: string | undefined;
}) {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<Estado>("parado");
  const [erro, setErro] = useState("");
  const [trap, setTrap] = useState(""); // isca anti-robô: pessoa não vê nem preenche
  const [enviadoPara, setEnviadoPara] = useState("");
  const abertoEm = useRef(0);
  const avisoRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(CHAVE_LOCAL) === "1") setEstado("inscrito");
    } catch {
      /* modo privado: segue sem lembrar */
    }
  }, []);

  const texto = titulo ?? microcopyPadrao(variante, assunto);
  const compacto = variante === "compacto";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const limpo = email.trim();
    if (!EMAIL_OK.test(limpo)) {
      setEstado("invalido");
      setErro("Confira o e-mail: parece faltar algo (ex.: nome@dominio.com).");
      avisoRef.current?.focus();
      return;
    }
    if (!supabase) {
      setEstado("erro");
      setErro("A inscrição ainda não está ligada. Tente de novo em instantes.");
      return;
    }
    // Tempo mínimo de preenchimento (antispam) — o robô envia em milissegundos.
    if (Date.now() - abertoEm.current < 2500) {
      setEstado("erro");
      setErro("Um instante… confira o e-mail e envie de novo.");
      return;
    }
    setEstado("enviando");
    const { data, error } = await supabase.rpc("subscribe_email", {
      _email: limpo,
      _assuntos: assunto ? [assunto] : [],
      _origem: typeof window === "undefined" ? "" : window.location.pathname,
      _hp: trap,
      _ms: Date.now() - abertoEm.current,
    });
    if (error) {
      setEstado("erro");
      setErro("Não conseguimos registrar agora. Tente de novo em alguns minutos.");
      return;
    }
    const status = String(data ?? "");
    if (status === "ja_inscrito") {
      setEstado("inscrito");
      return;
    }
    setEnviadoPara(limpo);
    setEstado("sucesso");
  }

  if (estado === "inscrito") {
    return (
      <div className={`rounded-[18px] border border-border bg-card p-5 ${className}`}>
        <p className="text-sm font-semibold">Você já recebe nossos artigos.</p>
        <a
          href={withBase("preferencias")}
          className="mt-1 inline-block text-sm font-semibold text-primary hover:underline"
        >
          Gerenciar inscrição →
        </a>
      </div>
    );
  }

  // Provedor ainda não configurado: avisa sem fingir que inscreveu.
  if (!blogConfig.email.enviando) {
    return (
      <div
        className={`rounded-[18px] border border-border bg-card p-5 ${compacto ? "p-4" : "md:p-6"} ${className}`}
      >
        <p className={`font-bold leading-snug ${compacto ? "text-sm" : "text-lg"}`}>{texto}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          A inscrição por e-mail entra no ar em breve. Enquanto isso, você pode{" "}
          <a href={withBase("feed.xml")} className="font-semibold text-primary hover:underline">
            assinar o RSS
          </a>{" "}
          e receber os artigos no seu leitor.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-labelledby={`cadastro-${variante}`}
      className={`rounded-[18px] border border-border bg-card ${compacto ? "p-4" : "p-5 md:p-6"} ${className}`}
    >
      <h2
        id={`cadastro-${variante}`}
        className={`font-bold leading-snug ${compacto ? "text-sm" : "text-lg"}`}
      >
        {texto}
      </h2>
      <form onSubmit={enviar} className="mt-3" noValidate>
        <input
          type="text"
          name="website"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor={`email-${variante}`} className="sr-only">
            Seu e-mail
          </label>
          <input
            id={`email-${variante}`}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onFocus={() => (abertoEm.current ||= Date.now())}
            onChange={(e) => {
              setEmail(e.target.value);
              if (estado !== "parado") setEstado("parado");
            }}
            placeholder="seu@email.com"
            aria-describedby={`apoio-${variante}${estado === "invalido" || estado === "erro" ? ` erro-${variante}` : ""}`}
            aria-invalid={estado === "invalido" || estado === "erro"}
            className="h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          <button
            type="submit"
            disabled={estado === "enviando"}
            className="h-11 shrink-0 whitespace-nowrap rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
          >
            {estado === "enviando" ? "Enviando…" : "Quero receber"}
          </button>
        </div>
        <p id={`apoio-${variante}`} className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Avisamos quando sair artigo novo. Sem spam, cancele quando quiser.{" "}
          <Link to="/privacidade" className="underline hover:text-primary">
            Privacidade
          </Link>
          .
        </p>
        <p
          id={`erro-${variante}`}
          ref={avisoRef}
          tabIndex={-1}
          aria-live="polite"
          className={`mt-2 text-sm ${erro ? "text-destructive" : "sr-only"}`}
        >
          {erro}
        </p>
        {estado === "sucesso" && (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 border-l-2 border-primary pl-3 text-sm"
          >
            Quase lá! Enviamos um e-mail de confirmação para <strong>{enviadoPara}</strong>.
            Confirme para começar a receber.{" "}
            <button
              type="button"
              className="font-semibold text-primary underline"
              onClick={() => setEstado("parado")}
            >
              Não chegou? Reenviar
            </button>
          </p>
        )}
      </form>
    </section>
  );
}

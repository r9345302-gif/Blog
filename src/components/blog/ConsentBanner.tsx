import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

const CHAVE = "pauta-consentimento-cookies";

/**
 * Aviso de cookies (LGPD + anúncios personalizados do AdSense).
 * A escolha fica só no navegador; quando os anúncios entrarem, o código de
 * publicidade deve ler esta chave e só personalizar com "aceito".
 */
export function ConsentBanner() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CHAVE)) setVisivel(true);
    } catch {
      /* armazenamento indisponível: não bloqueia a leitura */
    }
  }, []);

  if (!visivel) return null;

  const escolher = (valor: "aceito" | "recusado") => {
    try {
      localStorage.setItem(CHAVE, valor);
    } catch {
      /* idem */
    }
    setVisivel(false);
  };

  return (
    <div
      role="region"
      aria-label="Aviso de cookies"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-[16px] border border-border bg-card p-4 shadow-[0_18px_40px_rgba(60,35,10,0.22)]"
    >
      <p className="m-0 text-sm leading-[1.55] text-muted-foreground">
        Usamos cookies e armazenamento local para lembrar suas preferências e, com a sua
        permissão, exibir anúncios personalizados de terceiros (Google AdSense). Saiba mais na{" "}
        <Link to="/privacidade" className="font-semibold text-orange-text underline">
          política de privacidade
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => escolher("aceito")}
          className="min-h-[44px] rounded-full bg-primary-btn px-5 text-sm font-bold text-white"
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => escolher("recusado")}
          className="min-h-[44px] rounded-full border border-border bg-transparent px-5 text-sm font-bold text-foreground"
        >
          Recusar
        </button>
      </div>
    </div>
  );
}

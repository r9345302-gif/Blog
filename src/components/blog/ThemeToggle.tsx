import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { alternarTema, aplicarTemaSalvo } from "@/lib/tema";

/**
 * Alternância claro/escuro. O tema inicial é aplicado por um script inline no <head>
 * (veja `__root.tsx`) para não piscar branco, e reaplicado depois da hidratação
 * (veja `aplicarTemaSalvo` em `@/lib/tema.ts`): sem a reaplicação, o React
 * removia a classe .dark do <html> ao hidratar e o tema voltava ao claro no reload.
 *
 * Todas as instâncias do botão (desktop, menu mobile) se mantêm sincronizadas
 * pelo evento "tema-mudou".
 */
export function ThemeToggle({
  className = "",
  texto = false,
}: {
  className?: string;
  texto?: boolean;
}) {
  const [escuro, setEscuro] = useState(false);

  useEffect(() => {
    setEscuro(aplicarTemaSalvo());
    function onMudou(e: Event) {
      setEscuro((e as CustomEvent<boolean>).detail);
    }
    function onStorage(e: StorageEvent) {
      if (e.key === "tema") setEscuro(aplicarTemaSalvo());
    }
    window.addEventListener("tema-mudou", onMudou);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("tema-mudou", onMudou);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function alternar() {
    setEscuro(alternarTema());
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={escuro}
      aria-label="Alternar tema claro e escuro"
      title={escuro ? "Tema claro" : "Tema escuro"}
      className={
        texto
          ? `flex min-h-[48px] w-full items-center border-b border-border px-1.5 py-[13px] text-left text-[19px] font-bold text-foreground hover:text-orange-text ${className}`
          : `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary hover:text-orange-text ${className}`
      }
    >
      {texto ? (
        escuro ? (
          "Ativar tema claro"
        ) : (
          "Ativar tema escuro"
        )
      ) : escuro ? (
        <Sun className="h-5 w-5" aria-hidden />
      ) : (
        <Moon className="h-5 w-5" aria-hidden />
      )}
    </button>
  );
}

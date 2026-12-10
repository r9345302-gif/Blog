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
export function ThemeToggle({ className = "" }: { className?: string }) {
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
      aria-label={escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
      className={`inline-flex h-9 w-9 items-center justify-center border border-transparent text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${className}`}
    >
      {escuro ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
    </button>
  );
}

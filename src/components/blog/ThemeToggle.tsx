import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Alternância claro/escuro. O tema inicial é aplicado por um script inline no <head>
 * (veja `__root.tsx`) para não piscar branco: aqui só lemos o estado já aplicado.
 *
 * Sem JavaScript, o site fica no tema do sistema (o CSS respeita prefers-color-scheme
 * pelo padrão do navegador porque o <html> não ganha a classe .dark).
 */
const CHAVE = "tema";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [escuro, setEscuro] = useState(false);

  useEffect(() => {
    setEscuro(document.documentElement.classList.contains("dark"));
  }, []);

  function alternar() {
    const novo = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", novo);
    try {
      localStorage.setItem(CHAVE, novo ? "escuro" : "claro");
    } catch {
      /* modo privado */
    }
    setEscuro(novo);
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

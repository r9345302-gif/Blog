import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Alternador de tema claro/escuro.
 *
 * A escolha fica em localStorage ("blog-theme": "light" | "dark"); sem
 * escolha salva, vale a preferência do sistema. O script inline no <head>
 * (src/routes/__root.tsx) já aplica a classe .dark em <html> antes do CSS
 * carregar, então não há flash — este botão só lê e alterna a classe.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark"),
  );

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("blog-theme", next ? "dark" : "light");
    } catch {
      // Navegação privada pode bloquear o storage; o tema da sessão continua valendo.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Mudar para tema claro" : "Mudar para tema escuro"}
      title={dark ? "Tema claro" : "Tema escuro"}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      {dark ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
    </button>
  );
}

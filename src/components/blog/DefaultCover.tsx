import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Ilustração vetorial padrão (desenho, não foto) para artigos sem capa.
 * Leve, sem texto legível, sem marca d'água, cores do tema da Pauta
 * (laranja/acento e off-white). Cada nicho recebe um ícone diferente,
 * mas mantém o mesmo estilo — os cards ficam visualmente iguais entre si.
 */
const ICONES: { [key: string]: string } = {
  "finanças para casamento": `
    <path d="M24 12c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm0 2c-5.523 0-10 4.477-10 10s4.477 10 10 10 10-4.477 10-10-4.477-10-10-10zm-2 15a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" />
    <path d="M20 8l-2-2c-0.39-0.39-1.03-0.39-1.42 0L14 6l-2 2c-0.39 0.39-0.39 1.03 0 1.42l2 2c0.39 0.39 1.03 0.39 1.42 0L20 9.42c0.39-0.39 0.39-1.03 0-1.42zM14 16l-2 2c-0.39 0.39-1.03 0.39-1.42 0L10 18l-2-2c-0.39-0.39-0.39-1.03 0-1.42l2-2c0.39-0.39 1.03 0.39 1.42 0L14 14.58c0.39-0.39 1.03 0 1.42 0s0.39 1.03 0 1.42zM26 22l2-2c0.39-0.39 0.39-1.03 0-1.42L24 18l-2 2c-0.39 0.39-0.39 1.03 0 1.42l2 2c0.39 0.39 1.03 0.39 1.42 0L26 20.58c0.39-0.39 0.39-1.03 0-1.42z" />
  `,
  "finanças para quem mora sozinho": `
    <path d="M3 21v-2a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2H3z" />
    <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <rect width="4" height="6" x="14" y="3" />
    <rect width="4" height="6" x="14" y="13" />
    <circle cx="22" cy="8" r="1" />
    <circle cx="22" cy="16" r="1" />
    <circle cx="18" cy="5" r="1" />
    <circle cx="18" cy="17" r="1" />
  `,
  "finanças para neurodivergentes": `
    <path d="M2 12s3-4 10-4 10 4 10 4-3 4-10 4-10-4-10-4z" />
    <path d="M2 16s3-4 10-4 10 4 10 4-3 4-10 4-10-4-10-4z" />
    <path d="M6 20c-1 0-2-1-2-2s1-2 2-2 2 1 2 2-1 2-2 2zM12 20c-1 0-2-1-2-2s1-2 2-2 2 1 2 2-1 2-2 2zM18 20c-1 0-2-1-2-2s1-2 2-2 2 1 2 2-1 2-2 2z" />
    <circle cx="12" cy="6" r="1.5" />
    <circle cx="6" cy="10" r="1.5" />
    <circle cx="18" cy="14" r="1.5" />
    <circle cx="8" cy="16" r="1" />
    <circle cx="16" cy="18" r="1" />
  `,
  "finanças para famílias": `
    <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
    <circle cx="8" cy="14" r="2" />
    <circle cx="16" cy="14" r="2" />
    <path d="M12 16c-1 0-2 1-2 2s1 2 2 2 2-1 2-2-1-2-2-2z" />
  `,
  default: `
    <path d="M3 2v18h18V2H3z" />
    <path d="M7 10c0-1.65-1.35-3-3-3s-3 1.35-3 3 1.35 3 3 3 3-1.35 3-3z" />
    <path d="M17 10c0-1.65-1.35-3-3-3s-3 1.35-3 3 1.35 3 3 3 3-1.35 3-3z" />
    <path d="M12 14c0-1.1-0.9-2-2-2s-2 0.9-2 2 0.9 2 2 2 2-0.9 2-2z" />
    <path d="M8 16c0-1.1-0.9-2-2-2s-2 0.9-2 2 0.9 2 2 2 2-0.9 2-2zM16 16c0-1.1-0.9-2-2-2s-2 0.9-2 2 0.9 2 2 2 2-0.9 2-2z" />
  `,
};

function iconePara(nicheName?: string | null): string {
  if (!nicheName) return ICONES["default"]!;
  const chave = nicheName.toLowerCase();
  for (const [k, v] of Object.entries(ICONES)) {
    if (chave.includes(k)) return v;
  }
  return ICONES["default"]!;
}

type Tamanho = { w: number; h: number; letra: string };

const TAMANHOS: { [key: string]: Tamanho } = {
  sm: { w: 240, h: 150, letra: "text-3xl" },
  md: { w: 960, h: 540, letra: "text-6xl" },
  lg: { w: 2048, h: 878, letra: "text-[12rem]" },
};

export function DefaultCover({
  post,
  className,
  size = "md",
}: {
  post: Post;
  className?: string | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const nome = post.niche?.name ?? "";
  const svg = iconePara(nome);
  const getTamanho = (s?: "sm" | "md" | "lg"): Tamanho => {
    if (!s) return TAMANHOS["md"] as Tamanho;
    return (TAMANHOS[s] ?? TAMANHOS["md"]) as Tamanho;
  };
  const t: Tamanho = getTamanho(size);
  const inicial =
    post.title
      .replace(/[^\p{L}\p{N}]/gu, "")
      .charAt(0)
      .toUpperCase() || "P";

  return (
    <div className={cn("relative overflow-hidden bg-ink rounded-[18px]", className)} aria-hidden>
      <svg
        width={t.w}
        height={t.h}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={`Capa padrão: ${post.title}`}
      >
        <defs>
          <linearGradient id="grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9480f" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" fill="url(#grad)" />
        <g
          stroke="white"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
        >
          {svg}
        </g>
        <text
          x="50%"
          y="50%"
          dominantBaseline="middle"
          textAnchor="middle"
          fill="rgba(255,255,255,0.2)"
          fontFamily="system-ui, sans-serif"
          fontWeight="900"
          fontSize="64"
          letterSpacing="-0.05em"
        >
          {inicial}
        </text>
      </svg>
    </div>
  );
}

import type { QueryClient } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/api";
import { siteOrigin } from "@/lib/utils";
import { buildTitle, clampText, DESCRIPTION_MAX } from "@/lib/seo-rules";
export { clampText } from "@/lib/seo-rules";

/** Dados do site usados nas tags de SEO de cada página. */
export interface SiteMeta {
  name: string;
  tagline: string;
  about: string;
  /** Endereço público sem barra final, já com a subpasta (ex.: https://usuario.github.io/Blog). Vazio se não configurado. */
  origin: string;
  lang: string;
  ogImage: string;
}

export async function loadSite(queryClient: QueryClient): Promise<SiteMeta> {
  const s = await queryClient.ensureQueryData(settingsQuery());
  // Endereço do site: domínio próprio definido no build (VITE_SITE_URL) manda; sem ele, vale o
  // que está em Configurações gerais. Assim a troca de domínio não depende de editar o banco.
  const envOrigin = (import.meta.env["VITE_SITE_URL"] as string | undefined)?.trim() || "";
  return {
    name: s.site_name,
    tagline: s.site_tagline,
    about: (s.about ?? "").replace(/\s+/g, " ").trim(),
    origin: siteOrigin(envOrigin || (s.site_url ?? "")),
    lang: s.language,
    ogImage: s.og_image_url ?? "",
  };
}

type MetaTag =
  { title: string } | { name: string; content: string } | { property: string; content: string };

interface SeoInput {
  site?: SiteMeta | undefined;
  title: string;
  description: string;
  /** Caminho da página sem a subpasta, ex.: "/post/meu-post" (ou "/" para a home). */
  path: string;
  image?: string | undefined;
  type?: "website" | "article";
  noindex?: boolean;
  /** true = não acrescenta " — Nome do site" ao título. */
  bareTitle?: boolean;
  /** Ex.: "index,follow,max-image-preview:large". Ignorado se noindex for true. */
  robots?: string | undefined;
  /** Texto alternativo da imagem de compartilhamento (og:image:alt / twitter:image:alt). */
  imageAlt?: string | undefined;
  articleSection?: string | undefined;
  articleTags?: string[] | undefined;
}

const isUrl = (u: string) => /^https?:\/\//i.test(u);

/**
 * Caminho como o servidor entrega de verdade: páginas terminam em "/" (o Pages publica
 * cada rota como pasta). Arquivo (feed, imagem, txt) mantém o nome. Sem isso o canonical
 * apontava para /post/x e a URL servida era /post/x/ — dois endereços para o mesmo texto.
 */
export function pathPublico(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (p === "/") return "/";
  if (/\.[a-z0-9]{2,8}$/i.test(p)) return p;
  return p.endsWith("/") ? p : `${p}/`;
}

/** Título, descrição, canonical e Open Graph/Twitter de uma página, usando o nome e o idioma configurados no admin. */
export function seoHead(i: SeoInput): {
  meta: MetaTag[];
  links: { rel: string; href: string; type?: string; title?: string }[];
} {
  const site = i.site;
  const name = site?.name ?? "";
  const title = buildTitle(i.title, name, i.bareTitle);
  const description = clampText(i.description, DESCRIPTION_MAX);
  const url = site?.origin ? `${site.origin}${pathPublico(i.path)}` : "";
  const imageRaw = i.image || site?.ogImage || "";
  // A OG antiga (og-pauta.png) tinha ponto preto e linha cinza e ficou em cache nos
  // apps de mensagem; a nova sai do build como og-pauta-v2.png (URL nova fura o cache).
  const image = isUrl(imageRaw) ? imageRaw.replace(/\/og-pauta\.png(\?.*)?$/, "/og-pauta-v2.png") : "";
  const meta: MetaTag[] = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: i.type ?? "website" },
    { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
  ];
  if (name) meta.push({ property: "og:site_name", content: name });
  if (site?.lang) meta.push({ property: "og:locale", content: site.lang.replace("-", "_") });
  if (url) meta.push({ property: "og:url", content: url });
  if (image) {
    meta.push({ property: "og:image", content: image }, { name: "twitter:image", content: image });
    if (image.endsWith("/og-pauta-v2.png"))
      meta.push(
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
      );
  }
  if (image && i.imageAlt?.trim())
    meta.push(
      { property: "og:image:alt", content: i.imageAlt.trim() },
      { name: "twitter:image:alt", content: i.imageAlt.trim() },
    );
  if (i.articleSection) meta.push({ property: "article:section", content: i.articleSection });
  for (const t of i.articleTags ?? []) if (t) meta.push({ property: "article:tag", content: t });
  if (i.noindex) meta.push({ name: "robots", content: i.robots ?? "noindex" });
  else if (i.robots) meta.push({ name: "robots", content: i.robots });
  const links: { rel: string; href: string; type?: string; title?: string }[] = [];
  if (url) links.push({ rel: "canonical", href: url });
  // Leitores de feed acham o RSS/Atom sozinhos pelo <link rel="alternate"> de qualquer página.
  if (site?.origin) {
    links.push({
      rel: "alternate",
      type: "application/rss+xml",
      title: `${name || "Blog"} — RSS`,
      href: `${site.origin}/feed.xml`,
    });
    links.push({
      rel: "alternate",
      type: "application/atom+xml",
      title: `${name || "Blog"} — Atom`,
      href: `${site.origin}/atom.xml`,
    });
  }
  return { meta, links };
}

export type HomeBlock =
  | { type: "featured"; enabled: boolean }
  | { type: "latest"; enabled: boolean; title?: string; sidebar_title?: string }
  | { type: "niches"; enabled: boolean };

export interface SiteSettings {
  site_name: string;
  site_tagline: string;
  about: string;
  language: string;
  region: string;
  site_url: string;
  home_layout: HomeBlock[];
  post_structure: string;
  social_links: Record<string, string>;
  og_image_url: string;
  timezone: string;
  ai_disclosure: string;
  editorial_policy: string;
  sensitive_disclaimer: string;
  cover_images: boolean;
  cover_style: string;
  cover_caption: string;
}

export interface Niche {
  id: string;
  name: string;
  slug: string;
  description: string;
  audience: string;
  tone: string;
  post_structure: string | null;
  extra_instructions: string;
  min_words: number;
  author_name: string;
  interval_days: number;
  publish_hour: number;
  default_tags: string[];
  require_review: boolean;
  sensitive: boolean;
  active: boolean;
  color: string;
  sort_order: number;
  next_run_at: string;
  paused_reason: string | null;
  source_mode?: boolean;
  sources?: string[];
  cite_sources?: boolean;
  image_source?: string;
  author_mode?: "fixo" | "rodar";
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

export interface Author {
  id: string;
  slug: string;
  name: string;
  kind: "pessoa" | "equipe_editorial" | "assistente_ia";
  role_label: string;
  bio: string;
  avatar_url: string | null;
  links: Record<string, string>;
  disclosure: string;
  active: boolean;
  sort_order: number;
}

/** Dado da abertura do artigo: número curto + explicação + fonte (ex.: "19,1%", "dos lares têm só uma pessoa", "IBGE, Censo 2022"). */
export interface PostFact {
  value: string;
  label: string;
  source?: string;
}

export interface Post {
  id: string;
  niche_id: string | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  meta_description: string;
  author_name: string;
  author_id?: string | null;
  author?: Pick<Author, "slug" | "name" | "kind" | "role_label" | "avatar_url"> | null;
  status: "draft" | "pending" | "published";
  featured: boolean;
  word_count: number;
  published_at: string | null;
  created_at: string;
  updated_at?: string | null;
  cover_url?: string;
  cover_thumb_url?: string;
  cover_alt?: string;
  cover_credit?: string;
  /** Dados/curiosidades que aparecem na faixa da head, no lugar das palavras e do tempo de leitura. */
  hero_facts?: PostFact[] | null;
  niche?: Pick<Niche, "id" | "name" | "slug" | "color"> | null;
  tags?: Tag[];
}

export interface Comment {
  id: string;
  post_id: string;
  parent_id: string | null;
  author_name: string;
  body: string;
  approved: boolean;
  created_at: string;
}

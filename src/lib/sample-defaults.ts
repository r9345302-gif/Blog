import type { SiteSettings } from "./types";

/**
 * Configurações usadas quando o Supabase ainda não está configurado (modo demonstração) e como
 * base para completar campos novos. Fica separado de `sample-data` de propósito: assim os posts de
 * exemplo (dezenas de KB) só são baixados no navegador quando realmente não há banco configurado.
 */
export const defaultSettings: SiteSettings = {
  site_name: "Pauta",
  site_tagline: "Ideias que valem a leitura",
  about:
    "A Pauta reúne artigos diários sobre finanças pessoais, tecnologia, saúde e viagens — explicados com profundidade e sem enrolação.",
  language: "pt-BR",
  region: "BR",
  site_url: "",
  home_layout: [
    { type: "featured", enabled: true },
    { type: "latest", enabled: true, title: "Últimas publicações", sidebar_title: "Mais recentes" },
    { type: "niches", enabled: true },
  ],
  post_structure: "",
  social_links: {},
  og_image_url: "",
  timezone: "UTC",
  ai_disclosure: "Este texto foi produzido com o auxílio de inteligência artificial.",
  editorial_policy:
    "Os artigos deste site são produzidos com o auxílio de inteligência artificial e publicados de forma automatizada, seguindo diretrizes editoriais definidas para cada assunto.\n\nNossos textos têm caráter informativo e podem conter imprecisões. Em temas sensíveis, como saúde, finanças e questões jurídicas, o conteúdo não substitui a orientação de um profissional qualificado.\n\nEncontrou um erro ou quer pedir uma correção? Fale com a equipe do site.",
  sensitive_disclaimer: "Este conteúdo tem caráter informativo e não substitui a orientação de um profissional qualificado.",
  cover_images: false,
  cover_style: "ilustração digital editorial, composição limpa, cores vibrantes, sem texto",
  cover_caption: "Ilustração gerada por IA",
};

-- =====================================================================================
-- Patch 009 — Imagem principal da página de referência (capa dos artigos reescritos)
--
-- O que faz (só ADICIONA; nada existente muda):
--   • source_items.image_url: endereço da imagem principal (og:image) da página lida;
--   • o robô baixa essa imagem, reduz (JPEG 1280 px + WebP 480 px), envia para o Storage
--     público "post-images" e usa como capa do artigo reescrito, com o crédito do domínio
--     de origem abaixo da imagem.
--
-- Como usar: Supabase → SQL Editor → cole TUDO → Run. Pode rodar mais de uma vez.
-- =====================================================================================
begin;

alter table public.source_items add column if not exists image_url text not null default '';

commit;

-- DESFAZER (rode só se quiser remover):
--   alter table public.source_items drop column if exists image_url;

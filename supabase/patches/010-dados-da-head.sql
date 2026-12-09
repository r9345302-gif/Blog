-- =====================================================================================
-- Patch 010 — Dados da head (números e curiosidades com fonte)
--
-- O que faz (só ADICIONA; nada existente muda):
--   • posts.hero_facts: lista JSON com os três dados que aparecem na faixa da head
--     (ex.: [{"value":"19,1%","label":"dos lares têm só uma pessoa","source":"IBGE, Censo 2022"}]).
--     Vazio = a faixa mostra o trio antigo (palavras, minutos, ano).
--
-- Como usar: Supabase → SQL Editor → cole TUDO → Run. Pode rodar mais de uma vez.
-- ORDEM: rode ANTES de subir o código novo (o site passa a pedir a nova coluna).
-- =====================================================================================
begin;

alter table public.posts add column if not exists hero_facts jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
commit;

-- DESFAZER (só se precisar):
--   alter table public.posts drop column if exists hero_facts;

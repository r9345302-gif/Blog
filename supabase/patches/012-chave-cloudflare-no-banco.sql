-- =====================================================================================
-- Patch 012 — Chave da Cloudflare no banco (capas ilustradas pelo painel)
--
-- O que faz (só ADICIONA; nada existente muda):
--   • secret_settings: Account ID + token da Cloudflare (Workers AI), salvos pelo painel
--     em Configurações gerais → Capas ilustradas, do mesmo jeito que as chaves do
--     Pexels/Unsplash. A tabela já é fechada: o site público (anon) não lê nada; só o
--     painel (admin) e o robô (service_role) enxergam a chave.
--   • De quebra, garante a coluna do PageSpeed (pagespeed_api_key), que o painel já usa.
--
-- Como usar: Supabase → SQL Editor → cole TUDO → Run. Pode rodar mais de uma vez.
-- ORDEM: rode ANTES de salvar a chave no painel. O código novo pode subir antes sem
-- problema: sem as colunas, o robô segue no comportamento atual (Pexels) e só o botão
-- "Salvar chaves" da Cloudflare avisa que falta este patch.
-- =====================================================================================
begin;

alter table public.secret_settings
  add column if not exists cloudflare_account_id text,
  add column if not exists cloudflare_api_token text,
  add column if not exists pagespeed_api_key text;

-- Reafirma o fechamento da tabela (idempotente): nada para o visitante.
revoke all on public.secret_settings from anon;
grant select, update on public.secret_settings to authenticated;
grant all on public.secret_settings to service_role;
alter table public.secret_settings enable row level security;
drop policy if exists "secret admin read" on public.secret_settings;
create policy "secret admin read" on public.secret_settings for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "secret admin update" on public.secret_settings;
create policy "secret admin update" on public.secret_settings for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

notify pgrst, 'reload schema';
commit;

-- Conferir depois de rodar (mostra só se está preenchido, nunca a chave):
--   select
--     cloudflare_account_id is not null as tem_account_id,
--     cloudflare_api_token is not null as tem_token,
--     updated_at
--   from public.secret_settings where id = 1;

-- DESFAZER (só se precisar; apaga a chave salva):
-- begin;
-- alter table public.secret_settings
--   drop column if exists cloudflare_account_id,
--   drop column if exists cloudflare_api_token;
-- commit;

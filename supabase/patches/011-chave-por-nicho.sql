-- =====================================================================================
-- Patch 011 — Uma chave do Gemini por nicho
--
-- O que faz (só ADICIONA; nada existente muda):
--   • niche_api_keys: guarda a chave do Gemini de cada nicho, separada da chave geral.
--     Com uma chave por assunto, o limite de uso do Gemini é contado por nicho — dá para
--     publicar um artigo de cada assunto por dia sem um nicho consumir a cota do outro.
--   • A tabela é fechada: o site público (anon) não lê nada; só o painel (admin) e o robô
--     (service_role) enxergam a chave. Sem chave própria, o nicho continua usando a chave
--     de Configurações gerais.
--
-- Como usar: Supabase → SQL Editor → cole TUDO → Run. Pode rodar mais de uma vez.
-- ORDEM: rode ANTES de subir o código novo (o painel passa a gravar/ler a tabela).
-- =====================================================================================
begin;

create table if not exists public.niche_api_keys (
  niche_id uuid primary key references public.niches(id) on delete cascade,
  api_key text not null,
  model text not null default '',
  updated_at timestamptz not null default now()
);

revoke all on public.niche_api_keys from anon;
grant select, insert, update, delete on public.niche_api_keys to authenticated;
grant all on public.niche_api_keys to service_role;

alter table public.niche_api_keys enable row level security;

drop policy if exists "niche_api_keys admin" on public.niche_api_keys;
create policy "niche_api_keys admin" on public.niche_api_keys
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

notify pgrst, 'reload schema';
commit;

-- Conferir depois de rodar (deve listar 1 linha por nicho que já tem chave própria):
--   select n.name, k.model, left(k.api_key, 6) || '…' as chave, k.updated_at
--   from public.niche_api_keys k join public.niches n on n.id = k.niche_id order by n.name;

-- DESFAZER (só se precisar):
--   drop table if exists public.niche_api_keys;

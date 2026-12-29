-- Patch 014: Fase 1 inspirada no DeskcommCRM (29/12/2026) — fila explícita
-- de trabalhos de manutenção, radar editorial e telemetria/orçamento de IA.
--
-- Como usar: Supabase → SQL Editor → cole TUDO → Run. Pode rodar mais de uma
-- vez sem problema. Rode ANTES ou DEPOIS do código: sem as tabelas, o robô
-- cai no comportamento anterior (manutenção direta) e a Saúde do robô só
-- mostra o aviso para rodar este patch — nada quebra.
-- Para desfazer, use o bloco "DESFAZER" no fim do arquivo.
begin;

-- 1) Fila de trabalhos de manutenção (publicação NÃO entra aqui: cadência,
--    reserva do cluster e 100% automático continuam donos da janela).
create table if not exists public.editorial_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('completar_fatos', 'capas', 'radar')),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'done', 'failed', 'dead')),
  priority int not null default 50,
  payload jsonb not null default '{}'::jsonb,
  idempotency_key text not null unique,
  attempts int not null default 0,
  max_attempts int not null default 4,
  run_after timestamptz not null default now(),
  locked_until timestamptz,
  last_error text,
  result jsonb,
  niche_id uuid references public.niches(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists editorial_jobs_due_idx
  on public.editorial_jobs(status, run_after, priority, created_at);
revoke all on public.editorial_jobs from anon;
grant select, insert, update, delete on public.editorial_jobs to authenticated;
grant all on public.editorial_jobs to service_role;
alter table public.editorial_jobs enable row level security;
drop policy if exists "editorial_jobs admin" on public.editorial_jobs;
create policy "editorial_jobs admin" on public.editorial_jobs
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Reserva atômica: pega trabalhos vencidos (queued/failed) ou com reserva
-- vencida (running travado), marca running e conta a tentativa. Só o robô
-- (service_role) executa; o painel só lê.
create or replace function public.claim_editorial_jobs(_limit int default 3, _lease_minutes int default 20, _kinds text[] default null)
returns setof public.editorial_jobs
language plpgsql security definer set search_path = public as $$
begin
  return query
  update public.editorial_jobs j
  set status = 'running',
      attempts = j.attempts + 1,
      locked_until = now() + make_interval(mins => _lease_minutes),
      updated_at = now()
  where j.id in (
    select id from public.editorial_jobs
    where (_kinds is null or kind = any(_kinds))
      and ((status in ('queued', 'failed') and run_after <= now())
       or (status = 'running' and locked_until is not null and locked_until < now()))
    order by priority asc, run_after asc, created_at asc
    limit greatest(1, least(_limit, 10))
    for update skip locked
  )
  returning j.*;
end $$;
revoke all on function public.claim_editorial_jobs(int, int, text[]) from public, anon, authenticated;
grant execute on function public.claim_editorial_jobs(int, int, text[]) to service_role;

-- 2) Telemetria de IA por chamada/tarefa (sem chave, sem prompt, sem texto).
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  model text not null default '',
  task text not null default 'outra',
  status text not null check (status in ('ok', 'error', 'quota')),
  niche_id uuid references public.niches(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  job_id uuid references public.editorial_jobs(id) on delete set null,
  input_tokens int,
  output_tokens int,
  total_tokens int,
  neurons_estimate int,
  latency_ms int,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_created_idx on public.ai_usage(created_at desc);
create index if not exists ai_usage_task_created_idx on public.ai_usage(task, created_at desc);
revoke all on public.ai_usage from anon;
grant select, insert, delete on public.ai_usage to authenticated;
grant all on public.ai_usage to service_role;
alter table public.ai_usage enable row level security;
drop policy if exists "ai_usage admin" on public.ai_usage;
create policy "ai_usage admin" on public.ai_usage
  for all
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

commit;
-- DESFAZER:
-- begin;
-- drop function if exists public.claim_editorial_jobs(int, int, text[]);
-- drop table if exists public.ai_usage;
-- drop table if exists public.editorial_jobs;
-- commit;

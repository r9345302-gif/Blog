-- Patch 013: updated_at só quando o conteúdo muda de verdade (SEO 23/12/2026).
-- Antes, qualquer manutenção (bloco de dados, capa, correção pontual) tocava
-- updated_at de vários artigos ao mesmo tempo e o lastmod do sitemap virava
-- mentiroso. Rodar DEPOIS do código deste pacote (o site já não usa
-- updated_at como lastmod/dateModified). Pode rodar mais de uma vez.
begin;
create or replace function public.set_post_updated_at()
returns trigger language plpgsql as $$
begin
  if old.title is distinct from new.title
     or old.content is distinct from new.content
     or old.excerpt is distinct from new.excerpt
     or old.meta_description is distinct from new.meta_description
     or old.slug is distinct from new.slug
     or old.status is distinct from new.status then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end $$;
drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at before update on public.posts
  for each row execute function public.set_post_updated_at();
commit;
-- DESFAZER: recriar posts_set_updated_at com public.set_updated_at() (comportamento anterior).

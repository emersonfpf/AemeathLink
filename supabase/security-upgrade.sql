-- ============================================================================
-- AEMEATH LINK — UPGRADE DE SEGURANÇA (RODAR NO SQL EDITOR DO SUPABASE)
-- Seguro para rodar em banco já criado (não apaga dados existentes!)
-- ============================================================================

-- 1. REMOVER image/svg+xml DO STORAGE (previne XSS armazenado via arquivo SVG)
update storage.buckets
set allowed_mime_types = array['image/gif', 'image/png', 'image/jpeg', 'image/webp'],
    file_size_limit = 10485760
where id = 'media';

-- 2. CONSTRAINTS DE TAMANHO E PROTOCOLO NO BANCO (protege contra payloads gigantes e javascript:)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_length_checks') then
    alter table public.profiles add constraint profiles_length_checks check (
      char_length(name) <= 80
      and char_length(bio) <= 250
      and char_length(avatar_url) <= 2048
      and char_length(wallpaper_url) <= 2048
      and wallpaper_blur between 0 and 25
      and wallpaper_overlay between 0 and 90
    );
  end if;

  if not exists (select 1 from pg_constraint where conname = 'links_safety_checks') then
    alter table public.links add constraint links_safety_checks check (
      char_length(title) between 1 and 120
      and char_length(url) between 1 and 2048
      and url ~* '^(https?://|mailto:|tel:)'
      and char_length(subtitle) <= 200
      and char_length(category) <= 50
      and char_length(icon) <= 2048
    );
  end if;
end $$;

-- 3. LIMITE ANTI-FLOOD: MÁXIMO DE 100 LINKS POR CONTA
create or replace function public.enforce_max_links_per_profile()
returns trigger
language plpgsql
as $$
declare
  total_links integer;
begin
  select count(*) into total_links
  from public.links
  where profile_id = new.profile_id;

  if total_links >= 100 then
    raise exception 'Limite máximo de 100 links por conta atingido.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_max_links on public.links;
create trigger trg_enforce_max_links
  before insert on public.links
  for each row execute function public.enforce_max_links_per_profile();

-- 4. RPC SEGURO PARA AUTO-EXCLUSÃO DE CONTA (LGPD / GDPR)
-- Apenas o usuário logado consegue excluir exclusivamente a própria conta
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;

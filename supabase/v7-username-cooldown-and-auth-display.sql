-- ============================================================================
-- AEMEATH LINK — UPGRADE V7:
--   1. Período de espera (14 dias) para alteração de @username em public.profiles
--   2. Sincronização automática do @username em Authentication -> Users (display_name)
--   3. View privada admin.authenticated_users com @handle, link do perfil e contagem de links
-- ============================================================================

-- 1. Coluna de controle do período de alteração do @username (14 dias)
alter table public.profiles
  add column if not exists username_changed_at timestamptz null;

-- 2. Trigger à prova de burla no banco: exige 14 dias entre alterações de @username
create or replace function public.enforce_username_change_cooldown()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  unlock_at timestamptz;
begin
  if new.username is distinct from old.username then
    if old.username_changed_at is not null
       and old.username_changed_at + interval '14 days' > now() then
      unlock_at := old.username_changed_at + interval '14 days';
      raise exception 'Você só pode alterar seu @usuário a cada 14 dias. Próxima alteração liberada em %.',
        to_char(unlock_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI');
    end if;
    new.username_changed_at := now();
  else
    new.username_changed_at := old.username_changed_at;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_username_change_cooldown() from public, anon, authenticated;

drop trigger if exists trg_enforce_username_cooldown on public.profiles;
create trigger trg_enforce_username_cooldown
  before update on public.profiles
  for each row execute function public.enforce_username_change_cooldown();

-- 3. Sincroniza o @username na coluna Display Name de Authentication -> Users
create or replace function public.sync_profile_handle_to_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update auth.users
  set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
    'display_name', '@' || new.username,
    'aemeath_username', new.username,
    'profile_url', 'https://aemeath-link.vercel.app/' || new.username
  )
  where id = new.id;

  return new;
end;
$$;

revoke all on function public.sync_profile_handle_to_auth() from public, anon, authenticated;

drop trigger if exists trg_sync_profile_handle_to_auth on public.profiles;
create trigger trg_sync_profile_handle_to_auth
  after insert or update of username on public.profiles
  for each row execute function public.sync_profile_handle_to_auth();

-- Backfill: preenche o @username em todos os usuários já autenticados
update auth.users u
set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
  'display_name', '@' || p.username,
  'aemeath_username', p.username,
  'profile_url', 'https://aemeath-link.vercel.app/' || p.username
)
from public.profiles p
where p.id = u.id;

-- 4. Schema privado admin + View de usuários autenticados com @handle e link direto do perfil
create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;

create or replace view admin.authenticated_users as
select
  '@' || p.username as handle,
  'https://aemeath-link.vercel.app/' || p.username as profile_url,
  p.name as profile_name,
  u.email,
  coalesce(
    (
      select string_agg(distinct i.provider, ', ' order by i.provider)
      from auth.identities i
      where i.user_id = u.id
    ),
    'email'
  ) as providers,
  (
    select count(*)::integer
    from public.links l
    where l.profile_id = p.id
  ) as links_count,
  p.username_changed_at,
  u.created_at,
  u.last_sign_in_at,
  u.id as user_id
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at desc;

revoke all on admin.authenticated_users from public, anon, authenticated;

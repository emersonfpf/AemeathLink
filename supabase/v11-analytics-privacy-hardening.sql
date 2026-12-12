-- Aemeath Link v11: hardening de profile_visits e throttle privado de cliques
-- Migração estritamente aditiva/corretiva — não apaga colunas nem dados existentes.

-- 1. SCHEMA PRIVADO PARA THROTTLE INTERNO DE CLIQUES (não exposto via PostgREST)
create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;

create table if not exists admin.link_click_throttle (
  link_id uuid primary key references public.links(id) on delete cascade,
  last_click_at timestamptz not null default now()
);

revoke all on table admin.link_click_throttle from public, anon, authenticated;

-- 2. INCREMENTO DE CLIQUES COM THROTTLE PRIVADO (SEM EXPOR last_click_at EM public.links)
-- Nota interna: o throttle global de 1 segundo por link em admin.link_click_throttle atua como
-- proteção anti-flood sem armazenar IP ou identificadores pessoais de visitantes; por isso, a
-- contagem de cliques é uma métrica aproximada e pode subcontar cliques simultâneos no mesmo segundo.
create or replace function public.increment_link_click(link_uuid uuid)
returns void
language plpgsql
security definer set search_path = public, admin
as $$
declare
  uid uuid := auth.uid();
  v_allowed boolean := false;
begin
  if link_uuid is null then
    return;
  end if;

  -- Verifica se o link existe, está ativo, não expirou e não é auto-clique do dono
  if not exists (
    select 1
    from public.links
    where id = link_uuid
      and active = true
      and (expires_at is null or expires_at > now())
      and (uid is null or uid <> profile_id)
  ) then
    return;
  end if;

  -- Upsert atômico na tabela privada de throttle (libera apenas se >= 1s desde o último clique)
  insert into admin.link_click_throttle (link_id, last_click_at)
  values (link_uuid, now())
  on conflict (link_id) do update
    set last_click_at = now()
    where admin.link_click_throttle.last_click_at < now() - interval '1 second'
  returning true into v_allowed;

  if coalesce(v_allowed, false) then
    update public.links
    set clicks = clicks + 1
    where id = link_uuid
      and active = true
      and (expires_at is null or expires_at > now())
      and (uid is null or uid <> profile_id);
  end if;
end;
$$;

-- 3. IMPEDE LEITURA/ESCRITA PÚBLICA DA COLUNA LEGADA public.links.last_click_at
-- Mantém leitura explícita apenas das colunas públicas/do editor, sem apagar a coluna.
revoke select, truncate, trigger, references on table public.links from anon;
revoke select, update, truncate, trigger, references on table public.links from authenticated;

grant select (
  id, profile_id, title, url, subtitle, icon, category,
  link_type, copy_value, display_mode, expires_at,
  highlight, active, position, clicks, created_at
) on table public.links to anon, authenticated;

grant update (
  title, url, subtitle, icon, category,
  link_type, copy_value, display_mode, expires_at,
  highlight, active, position
) on table public.links to authenticated;

-- 4. FECHA ESCRITA DIRETA EM public.profile_visits (ESCRITA SOMENTE VIA RPC record_profile_visit)
-- Preserva SELECT e DELETE do dono para visualizar e limpar o histórico de visitantes.
drop policy if exists "Usuário logado registra própria visita" on public.profile_visits;
drop policy if exists "Usuário logado atualiza própria visita" on public.profile_visits;

revoke insert, update, truncate, trigger, references on table public.profile_visits from anon, authenticated;
grant select, delete on table public.profile_visits to authenticated;

-- ============================================================================
-- AEMEATH LINK — UPGRADE V2 (RODAR NO SQL EDITOR DO SUPABASE)
-- Adiciona:
--   1. Links "Copiar ao Clicar" (link_type, copy_value) + Agendamento (expires_at)
--   2. Histórico de visitantes logados (tabela profile_visits + RLS + RPC)
--   3. Efeitos animados de fundo (bg_effect), transparência (card_opacity),
--      fontes (font_style) e mídia em destaque Spotify/YouTube (featured_media_url)
-- 100% seguro para rodar em banco já em produção (não apaga nenhum dado!)
-- ============================================================================

-- 1. NOVAS COLUNAS EM public.profiles
alter table public.profiles
  add column if not exists bg_effect text not null default 'none',
  add column if not exists card_opacity integer not null default 85,
  add column if not exists font_style text not null default 'modern',
  add column if not exists featured_media_url text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_v2_checks') then
    alter table public.profiles add constraint profiles_v2_checks check (
      bg_effect in ('none', 'sakura', 'starlight', 'snow', 'cyber')
      and card_opacity between 25 and 100
      and font_style in ('modern', 'cyber', 'elegant')
      and char_length(featured_media_url) <= 500
    );
  end if;
end $$;

-- 2. NOVAS COLUNAS EM public.links (COPIAR AO CLICAR + AGENDAMENTO)
alter table public.links
  add column if not exists link_type text not null default 'url',
  add column if not exists copy_value text not null default '',
  add column if not exists expires_at timestamptz null;

-- Atualiza constraint de segurança de links para permitir link_type = 'copy'
alter table public.links drop constraint if exists links_safety_checks;
alter table public.links add constraint links_safety_checks check (
  char_length(title) between 1 and 120
  and link_type in ('url', 'copy')
  and char_length(subtitle) <= 200
  and char_length(category) <= 50
  and char_length(icon) <= 2048
  and char_length(copy_value) <= 300
  and (
    (link_type = 'url' and char_length(url) between 1 and 2048 and url ~* '^(https?://|mailto:|tel:)')
    or
    (link_type = 'copy' and char_length(copy_value) between 1 and 300)
  )
);

-- 3. TABELA DE HISTÓRICO DE VISITANTES LOGADOS (profile_visits)
create table if not exists public.profile_visits (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  visitor_id uuid not null references public.profiles(id) on delete cascade,
  visited_at timestamptz not null default now(),
  constraint profile_visits_no_self check (profile_id <> visitor_id),
  constraint profile_visits_unique_pair unique (profile_id, visitor_id)
);

create index if not exists idx_profile_visits_owner_recent
  on public.profile_visits (profile_id, visited_at desc);

grant select, insert, update, delete on public.profile_visits to authenticated;
alter table public.profile_visits enable row level security;

drop policy if exists "Dono vê quem visitou seu perfil" on public.profile_visits;
create policy "Dono vê quem visitou seu perfil"
  on public.profile_visits for select
  using (auth.uid() = profile_id);

drop policy if exists "Usuário logado registra própria visita" on public.profile_visits;
create policy "Usuário logado registra própria visita"
  on public.profile_visits for insert
  with check (auth.uid() = visitor_id and profile_id <> visitor_id);

drop policy if exists "Usuário logado atualiza própria visita" on public.profile_visits;
create policy "Usuário logado atualiza própria visita"
  on public.profile_visits for update
  using (auth.uid() = visitor_id and profile_id <> visitor_id)
  with check (auth.uid() = visitor_id and profile_id <> visitor_id);

drop policy if exists "Dono ou visitante pode remover visita" on public.profile_visits;
create policy "Dono ou visitante pode remover visita"
  on public.profile_visits for delete
  using (auth.uid() = profile_id or auth.uid() = visitor_id);

-- 4. RPC SEGURO PARA REGISTRAR/ATUALIZAR VISITA DE USUÁRIO LOGADO
create or replace function public.record_profile_visit(target_profile_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or target_profile_id is null or uid = target_profile_id then
    return;
  end if;

  if not exists (select 1 from public.profiles where id = uid) then
    return;
  end if;

  insert into public.profile_visits (profile_id, visitor_id, visited_at)
  values (target_profile_id, uid, now())
  on conflict (profile_id, visitor_id)
  do update set visited_at = now();
end;
$$;

revoke all on function public.record_profile_visit(uuid) from public;
grant execute on function public.record_profile_visit(uuid) to authenticated;

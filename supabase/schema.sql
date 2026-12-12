-- ============================================================================
-- AEMEATH LINK — SUPABASE SCHEMA (POSTGRESQL + AUTH + RLS + STORAGE)
-- ============================================================================
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase:
-- Dashboard Supabase -> SQL Editor -> New Query -> Cole tudo -> Run
-- ============================================================================

-- 1. EXTENSÃO PARA UUID
create extension if not exists "pgcrypto";

-- 2. TABELA DE PERFIS (1:1 com auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  name text not null default '',
  bio text not null default '',
  avatar_url text not null default '',
  avatar_frame text not null default 'frame-hologram',
  mascot_status text not null default 'gif:happy Online',
  theme text not null default 'cyber-neon',
  button_shape text not null default 'rounded-pill',
  wallpaper_url text not null default 'none',
  wallpaper_blur integer not null default 0,
  wallpaper_overlay integer not null default 40,
  bg_effect text not null default 'none',
  card_opacity integer not null default 85,
  font_style text not null default 'cyber',
  featured_media_url text not null default '',
  featured_media_position text not null default 'below',
  featured_media_compact boolean not null default true,
  username_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9._-]{3,30}$'),
  constraint profiles_featured_media_position_check check (featured_media_position in ('above', 'below'))
);

create index if not exists idx_profiles_username on public.profiles (lower(username));

-- 3. TABELA DE LINKS
create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  url text not null,
  subtitle text not null default '',
  icon text not null default '',
  category text not null default '',
  link_type text not null default 'url',
  copy_value text not null default '',
  display_mode text not null default 'list',
  expires_at timestamptz,
  highlight boolean not null default false,
  active boolean not null default true,
  position integer not null default 0,
  clicks integer not null default 0,
  created_at timestamptz not null default now(),
  constraint links_display_mode_check check (display_mode in ('list', 'carousel'))
);

create index if not exists idx_links_profile_pos on public.links (profile_id, position asc);

-- 4. FUNÇÃO PARA ATUALIZAR updated_at AUTOMATICAMENTE
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 5. TRIGGER AUTOMÁTICO AO CRIAR CONTA (OAuth: Google, Discord, Twitch ou GitHub)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  raw_username text;
  clean_username text;
  candidate text;
  suffix integer := 0;
begin
  -- Pega o @usuario enviado no cadastro ou deriva do e-mail / OAuth
  raw_username := coalesce(
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'preferred_username',
    new.raw_user_meta_data->>'user_name',
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  -- Remove caracteres inválidos e deixa minúsculo
  clean_username := lower(regexp_replace(raw_username, '[^a-zA-Z0-9._-]', '', 'g'));
  if length(clean_username) < 3 then
    clean_username := 'user' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  clean_username := left(clean_username, 24);

  -- Garante unicidade mesmo se dois usuários OAuth tiverem o mesmo nome
  candidate := clean_username;
  while exists (select 1 from public.profiles where username = candidate) loop
    suffix := suffix + 1;
    candidate := left(clean_username, 20) || floor(random() * 9000 + 1000)::text;
    exit when suffix > 10;
  end loop;

  insert into public.profiles (id, username, name, avatar_url)
  values (
    new.id,
    candidate,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. THROTTLE PRIVADO E FUNÇÃO RPC PÚBLICA PARA CONTAR CLIQUES COM SEGURANÇA
-- Nota interna: o throttle global de 1s por link é anti-flood (sem IP/PII), logo a métrica de cliques é aproximada.
create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;

create table if not exists admin.link_click_throttle (
  link_id uuid primary key references public.links(id) on delete cascade,
  last_click_at timestamptz not null default now()
);
revoke all on table admin.link_click_throttle from public, anon, authenticated;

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

grant execute on function public.increment_link_click(uuid) to anon, authenticated;

-- 7. PERMISSÕES DE SCHEMA/TABELA (GRANTS) + ROW LEVEL SECURITY (RLS)
grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon;
grant select on public.links to anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.links to authenticated;

alter table public.profiles enable row level security;
alter table public.links enable row level security;

-- Políticas de PROFILES
drop policy if exists "Perfis públicos podem ser visualizados por todos" on public.profiles;
create policy "Perfis públicos podem ser visualizados por todos"
  on public.profiles for select
  using (true);

drop policy if exists "Usuário pode inserir seu próprio perfil" on public.profiles;
create policy "Usuário pode inserir seu próprio perfil"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Usuário pode atualizar seu próprio perfil" on public.profiles;
create policy "Usuário pode atualizar seu próprio perfil"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Usuário pode excluir seu próprio perfil" on public.profiles;
create policy "Usuário pode excluir seu próprio perfil"
  on public.profiles for delete
  using (auth.uid() = id);

-- Políticas de LINKS
drop policy if exists "Links ativos são públicos e dono vê todos os seus" on public.links;
create policy "Links ativos são públicos e dono vê todos os seus"
  on public.links for select
  to anon, authenticated
  using (
    (active = true and (expires_at is null or expires_at > now()))
    or (select auth.uid()) = profile_id
  );

drop policy if exists "Dono pode inserir links" on public.links;
create policy "Dono pode inserir links"
  on public.links for insert
  with check (auth.uid() = profile_id);

drop policy if exists "Dono pode atualizar links" on public.links;
create policy "Dono pode atualizar links"
  on public.links for update
  using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);

drop policy if exists "Dono pode excluir links" on public.links;
create policy "Dono pode excluir links"
  on public.links for delete
  using (auth.uid() = profile_id);

-- 8. SUPABASE STORAGE — BUCKET PÚBLICO PARA AVATARES, WALLPAPERS E GIFS
-- Nota de segurança: image/svg+xml é bloqueado intencionalmente para evitar XSS via SVG
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  10485760, -- 10 MB por arquivo (ótimo para GIFs animados!)
  array['image/gif', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/gif', 'image/png', 'image/jpeg', 'image/webp'];

-- Políticas do Storage (leitura pública, escrita apenas na pasta do próprio usuário)
drop policy if exists "Leitura pública da mídia" on storage.objects;
create policy "Leitura pública da mídia"
  on storage.objects for select
  using (bucket_id = 'media');

drop policy if exists "Upload autenticado na própria pasta" on storage.objects;
create policy "Upload autenticado na própria pasta"
  on storage.objects for insert
  with check (
    bucket_id = 'media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Atualização autenticada na própria pasta" on storage.objects;
create policy "Atualização autenticada na própria pasta"
  on storage.objects for update
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Exclusão autenticada na própria pasta" on storage.objects;
create policy "Exclusão autenticada na própria pasta"
  on storage.objects for delete
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

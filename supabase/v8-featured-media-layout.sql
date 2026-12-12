-- Aemeath Link v8: layout da Mídia em Destaque (posição e modo compacto)
-- Migração estritamente aditiva e não destrutiva (preserva todos os dados existentes).

alter table public.profiles
  add column if not exists featured_media_position text not null default 'below',
  add column if not exists featured_media_compact boolean not null default true;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_featured_media_position_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_featured_media_position_check
      check (featured_media_position in ('above', 'below'));
  end if;
end $$;

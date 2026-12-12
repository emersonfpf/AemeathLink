-- Aemeath Link v10: proteção anti-spam/deduplicação em cliques e visitas
-- Migração estritamente aditiva/corretiva — não altera dados existentes.

alter table public.links
  add column if not exists last_click_at timestamptz;

-- Incrementa cliques apenas em links ativos, não expirados, fora de auto-clique do dono
-- e com limite simples anti-flood de 1 clique por segundo por link (sem armazenar IP/PII).
create or replace function public.increment_link_click(link_uuid uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if link_uuid is null then
    return;
  end if;

  update public.links
  set clicks = clicks + 1,
      last_click_at = now()
  where id = link_uuid
    and active = true
    and (expires_at is null or expires_at > now())
    and (uid is null or uid <> profile_id)
    and (last_click_at is null or last_click_at < now() - interval '1 second');
end;
$$;

-- Registra visita de usuário autenticado apenas para perfis existentes, sem auto-visita,
-- com deduplicação por visitante e cooldown de 5 minutos para evitar spam de escrita.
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

  if not exists (select 1 from public.profiles where id = target_profile_id) then
    return;
  end if;

  insert into public.profile_visits (profile_id, visitor_id, visited_at)
  values (target_profile_id, uid, now())
  on conflict (profile_id, visitor_id)
  do update set visited_at = now()
  where public.profile_visits.visited_at < now() - interval '5 minutes';
end;
$$;

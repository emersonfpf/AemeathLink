-- Aemeath Link v9: bloqueia leitura pública de links expirados via RLS
-- Migração estritamente corretiva/aditiva — não altera dados existentes.
-- O dono continua vendo e editando todos os seus links (ativos, inativos e expirados).

drop policy if exists "Links ativos são públicos e dono vê todos os seus" on public.links;
create policy "Links ativos são públicos e dono vê todos os seus"
  on public.links for select
  to anon, authenticated
  using (
    (active = true and (expires_at is null or expires_at > now()))
    or (select auth.uid()) = profile_id
  );

-- Também impede incremento público de cliques em links já expirados
create or replace function public.increment_link_click(link_uuid uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.links
  set clicks = clicks + 1
  where id = link_uuid
    and active = true
    and (expires_at is null or expires_at > now());
end;
$$;

-- ============================================================================
-- AEMEATH LINK — UPGRADE V6: HARDENING DE RLS E STORAGE
-- 1. Storage (media): adiciona WITH CHECK no UPDATE, remove auth.role() depreciado
--    e restringe escrita exclusivamente a TO authenticated
-- 2. profiles / links / profile_visits: restringe escrita a TO authenticated e
--    otimiza políticas com (select auth.uid())
-- ============================================================================

drop policy if exists "Leitura pública da mídia" on storage.objects;
create policy "Leitura pública da mídia"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "Upload autenticado na própria pasta" on storage.objects;
create policy "Upload autenticado na própria pasta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Atualização autenticada na própria pasta" on storage.objects;
create policy "Atualização autenticada na própria pasta"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Exclusão autenticada na própria pasta" on storage.objects;
create policy "Exclusão autenticada na própria pasta"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Perfis públicos podem ser visualizados por todos" on public.profiles;
create policy "Perfis públicos podem ser visualizados por todos"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Usuário pode inserir seu próprio perfil" on public.profiles;
create policy "Usuário pode inserir seu próprio perfil"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Usuário pode atualizar seu próprio perfil" on public.profiles;
create policy "Usuário pode atualizar seu próprio perfil"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Usuário pode excluir seu próprio perfil" on public.profiles;
create policy "Usuário pode excluir seu próprio perfil"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Links ativos são públicos e dono vê todos os seus" on public.links;
create policy "Links ativos são públicos e dono vê todos os seus"
  on public.links for select
  to anon, authenticated
  using (active = true or (select auth.uid()) = profile_id);

drop policy if exists "Dono pode inserir links" on public.links;
create policy "Dono pode inserir links"
  on public.links for insert
  to authenticated
  with check ((select auth.uid()) = profile_id);

drop policy if exists "Dono pode atualizar links" on public.links;
create policy "Dono pode atualizar links"
  on public.links for update
  to authenticated
  using ((select auth.uid()) = profile_id)
  with check ((select auth.uid()) = profile_id);

drop policy if exists "Dono pode excluir links" on public.links;
create policy "Dono pode excluir links"
  on public.links for delete
  to authenticated
  using ((select auth.uid()) = profile_id);

drop policy if exists "Dono vê quem visitou seu perfil" on public.profile_visits;
create policy "Dono vê quem visitou seu perfil"
  on public.profile_visits for select
  to authenticated
  using ((select auth.uid()) = profile_id);

drop policy if exists "Usuário logado registra própria visita" on public.profile_visits;
create policy "Usuário logado registra própria visita"
  on public.profile_visits for insert
  to authenticated
  with check ((select auth.uid()) = visitor_id and profile_id <> visitor_id);

drop policy if exists "Usuário logado atualiza própria visita" on public.profile_visits;
create policy "Usuário logado atualiza própria visita"
  on public.profile_visits for update
  to authenticated
  using ((select auth.uid()) = visitor_id and profile_id <> visitor_id)
  with check ((select auth.uid()) = visitor_id and profile_id <> visitor_id);

drop policy if exists "Dono ou visitante pode remover visita" on public.profile_visits;
create policy "Dono ou visitante pode remover visita"
  on public.profile_visits for delete
  to authenticated
  using ((select auth.uid()) = profile_id or (select auth.uid()) = visitor_id);

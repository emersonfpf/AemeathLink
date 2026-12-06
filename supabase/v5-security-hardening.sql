-- ============================================================================
-- AEMEATH LINK — UPGRADE V5: HARDENING DE SEGURANÇA (ADVISOR SUPABASE)
-- 1. Fixa search_path = '' em funções de trigger (set_updated_at, enforce_max_links_per_profile)
-- 2. Revoga permissão EXECUTE direta via API/RPC nas funções exclusivas de trigger
--    (handle_new_user, set_updated_at, enforce_max_links_per_profile)
-- ============================================================================

alter function public.set_updated_at() set search_path = '';
alter function public.enforce_max_links_per_profile() set search_path = '';

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.enforce_max_links_per_profile() from public, anon, authenticated;

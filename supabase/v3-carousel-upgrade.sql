-- ============================================================================
-- AEMEATH LINK — UPGRADE V3: PAINEL CARROSSEL 3D DE ÍCONES REDONDOS
-- Adiciona:
--   1. Coluna display_mode em public.links ('list' ou 'carousel')
-- 100% seguro para rodar em banco já em produção (não apaga nenhum dado!)
-- ============================================================================

alter table public.links
  add column if not exists display_mode text not null default 'list';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'links_display_mode_check') then
    alter table public.links add constraint links_display_mode_check check (
      display_mode in ('list', 'carousel')
    );
  end if;
end $$;

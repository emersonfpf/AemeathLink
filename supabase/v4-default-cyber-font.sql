-- ============================================================================
-- AEMEATH LINK — UPGRADE V4: FONTE CYBER TECH COMO PADRÃO PARA NOVOS USUÁRIOS
-- Altera apenas o valor default da coluna font_style para novas contas
-- (não altera a fonte escolhida pelos usuários já cadastrados!)
-- ============================================================================

alter table public.profiles
  alter column font_style set default 'cyber';

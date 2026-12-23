-- ============================================================================
-- Skuffle: Índice cronológico para paginação eficiente do Feed de Vídeos
-- ============================================================================

create index if not exists idx_trick_videos_created_at_desc
  on public.trick_videos (created_at desc);

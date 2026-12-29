-- ============================================================================
-- Skuffle: Timestamps opcionais (início/fim) em trick_videos
-- ============================================================================

alter table public.trick_videos
  add column if not exists start_seconds int null,
  add column if not exists end_seconds int null;

alter table public.trick_videos
  drop constraint if exists trick_videos_start_seconds_check,
  add constraint trick_videos_start_seconds_check
    check (start_seconds is null or start_seconds >= 0);

alter table public.trick_videos
  drop constraint if exists trick_videos_end_seconds_check,
  add constraint trick_videos_end_seconds_check
    check (end_seconds is null or end_seconds > 0);

alter table public.trick_videos
  drop constraint if exists trick_videos_time_range_check,
  add constraint trick_videos_time_range_check
    check (start_seconds is null or end_seconds is null or end_seconds > start_seconds);

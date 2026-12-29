-- ============================================================================
-- Skuffle: Visualizações do Feed + Recomendação por Não Vistos (logados)
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

-- 1. Tabela de visualizações por usuário + vídeo
create table if not exists public.trick_video_views (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.trick_videos(id) on delete cascade,
  first_viewed_at timestamptz not null default now(),
  last_viewed_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create index if not exists idx_trick_video_views_user_last
  on public.trick_video_views (user_id, last_viewed_at asc, video_id asc);

alter table public.trick_video_views enable row level security;

drop policy if exists "trick_video_views_select_own" on public.trick_video_views;
create policy "trick_video_views_select_own"
  on public.trick_video_views for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "trick_video_views_insert_own" on public.trick_video_views;
create policy "trick_video_views_insert_own"
  on public.trick_video_views for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "trick_video_views_update_own" on public.trick_video_views;
create policy "trick_video_views_update_own"
  on public.trick_video_views for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. RPC leve e em lote para marcar vídeos como visualizados
-- Ignora vídeos do próprio usuário.
create or replace function public.mark_trick_videos_viewed(p_video_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_video_ids is null or array_length(p_video_ids, 1) is null then
    return;
  end if;

  insert into public.trick_video_views (user_id, video_id, first_viewed_at, last_viewed_at)
  select v_uid, tv.id, now(), now()
  from public.trick_videos tv
  where tv.id = any(p_video_ids)
    and tv.user_id <> v_uid
  on conflict (user_id, video_id) do update
    set last_viewed_at = now();
end;
$$;

-- 3. RPC de feed ordenado no servidor com snapshot e paginação por cursor:
--    bucket 0 = não vistos de outros usuários (mais recentes primeiro)
--    bucket 1 = já vistos (visto há mais tempo primeiro) ou próprios vídeos
create or replace function public.get_feed_videos_for_user(
  p_mode text default 'all',
  p_friend_ids uuid[] default '{}'::uuid[],
  p_snapshot_at timestamptz default now(),
  p_limit int default 20,
  p_cursor_bucket smallint default null,
  p_cursor_sort_ts timestamptz default null,
  p_cursor_id uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  trick_id int,
  video_url text,
  platform text,
  video_type text,
  status text,
  consistency_hits smallint,
  rejection_reason text,
  start_seconds int,
  end_seconds int,
  created_at timestamptz,
  updated_at timestamptz,
  is_unseen boolean,
  sort_bucket smallint,
  sort_ts timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  with base as (
    select
      tv.id,
      tv.user_id,
      tv.trick_id,
      tv.video_url,
      tv.platform,
      tv.video_type,
      tv.status,
      tv.consistency_hits,
      tv.rejection_reason,
      tv.start_seconds,
      tv.end_seconds,
      tv.created_at,
      tv.updated_at,
      (v.video_id is null and tv.user_id <> auth.uid()) as is_unseen,
      case
        when v.video_id is null and tv.user_id <> auth.uid() then 0::smallint
        else 1::smallint
      end as sort_bucket,
      case
        when v.video_id is null and tv.user_id <> auth.uid() then
          to_timestamp(253402300799::double precision - extract(epoch from tv.created_at))
        else
          coalesce(v.last_viewed_at, tv.created_at)
      end as sort_ts
    from public.trick_videos tv
    left join public.trick_video_views v
      on v.video_id = tv.id
     and v.user_id = auth.uid()
     and v.first_viewed_at <= p_snapshot_at
    where tv.status in ('approved', 'auto_approved', 'reported')
      and tv.created_at <= p_snapshot_at
      and (
        p_mode <> 'friends'
        or tv.user_id = auth.uid()
        or tv.user_id = any(coalesce(p_friend_ids, '{}'::uuid[]))
      )
  )
  select
    b.id,
    b.user_id,
    b.trick_id,
    b.video_url,
    b.platform,
    b.video_type,
    b.status,
    b.consistency_hits,
    b.rejection_reason,
    b.start_seconds,
    b.end_seconds,
    b.created_at,
    b.updated_at,
    b.is_unseen,
    b.sort_bucket,
    b.sort_ts
  from base b
  where (
    p_cursor_bucket is null
    or (b.sort_bucket, b.sort_ts, b.id) > (p_cursor_bucket, p_cursor_sort_ts, p_cursor_id)
  )
  order by b.sort_bucket asc, b.sort_ts asc, b.id asc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

-- ============================================================================
-- Skuffle: Vídeos de Comprovação por Link (Likes, Comentários, Denúncias)
-- ============================================================================

-- 1. Vídeos de comprovação (1 link por usuário por manobra+base)
create table if not exists public.trick_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  trick_id int not null,
  video_url text not null check (video_url ~* '^https?://.+'),
  platform text not null check (platform in ('instagram', 'youtube', 'tiktok', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, trick_id)
);

create index if not exists idx_trick_videos_trick_created
  on public.trick_videos (trick_id, created_at desc);

create index if not exists idx_trick_videos_user_trick
  on public.trick_videos (user_id, trick_id);

create or replace function public.set_trick_videos_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_trick_videos_updated_at on public.trick_videos;
create trigger trg_trick_videos_updated_at
  before update on public.trick_videos
  for each row
  execute function public.set_trick_videos_updated_at();

alter table public.trick_videos enable row level security;

drop policy if exists "trick_videos_select_all" on public.trick_videos;
create policy "trick_videos_select_all"
  on public.trick_videos for select
  to anon, authenticated
  using (true);

drop policy if exists "trick_videos_insert_own" on public.trick_videos;
create policy "trick_videos_insert_own"
  on public.trick_videos for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "trick_videos_update_own" on public.trick_videos;
create policy "trick_videos_update_own"
  on public.trick_videos for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "trick_videos_delete_own" on public.trick_videos;
create policy "trick_videos_delete_own"
  on public.trick_videos for delete
  to authenticated
  using (auth.uid() = user_id);

-- Sincroniza user_tricks automaticamente ao inserir/atualizar/remover vídeo
create or replace function public.sync_user_tricks_from_video()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'DELETE') then
    delete from public.user_tricks
    where user_id = old.user_id
      and trick_id = old.trick_id;
    return old;
  else
    insert into public.user_tricks (user_id, trick_id, landed, proof_url, proof_status)
    values (new.user_id, new.trick_id, true, new.video_url, 'verified')
    on conflict (user_id, trick_id) do update
      set landed = true,
          proof_url = excluded.proof_url,
          proof_status = 'verified',
          updated_at = now();
    return new;
  end if;
end;
$$;

drop trigger if exists trg_sync_user_tricks_from_video on public.trick_videos;
create trigger trg_sync_user_tricks_from_video
  after insert or update or delete on public.trick_videos
  for each row
  execute function public.sync_user_tricks_from_video();

-- 2. Likes em vídeos (1 like por usuário por vídeo, leitura pública)
create table if not exists public.trick_video_likes (
  video_id uuid not null references public.trick_videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);

create index if not exists idx_trick_video_likes_video
  on public.trick_video_likes (video_id);

alter table public.trick_video_likes enable row level security;

drop policy if exists "trick_video_likes_select_all" on public.trick_video_likes;
create policy "trick_video_likes_select_all"
  on public.trick_video_likes for select
  to anon, authenticated
  using (true);

drop policy if exists "trick_video_likes_insert_own" on public.trick_video_likes;
create policy "trick_video_likes_insert_own"
  on public.trick_video_likes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "trick_video_likes_delete_own" on public.trick_video_likes;
create policy "trick_video_likes_delete_own"
  on public.trick_video_likes for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Comentários em vídeos (leitura pública, autor pode apagar, máx 30/dia)
create table if not exists public.trick_video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.trick_videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0 and char_length(body) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_trick_video_comments_video_created
  on public.trick_video_comments (video_id, created_at asc);

create index if not exists idx_trick_video_comments_user_created
  on public.trick_video_comments (user_id, created_at desc);

create or replace function public.enforce_video_comment_daily_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_count int;
begin
  select count(*)::int
    into v_recent_count
  from public.trick_video_comments
  where user_id = new.user_id
    and created_at >= now() - interval '24 hours';

  if v_recent_count >= 30 then
    raise exception 'DAILY_COMMENT_LIMIT_REACHED';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_trick_video_comments_daily_limit on public.trick_video_comments;
create trigger trg_trick_video_comments_daily_limit
  before insert on public.trick_video_comments
  for each row
  execute function public.enforce_video_comment_daily_limit();

alter table public.trick_video_comments enable row level security;

drop policy if exists "trick_video_comments_select_all" on public.trick_video_comments;
create policy "trick_video_comments_select_all"
  on public.trick_video_comments for select
  to anon, authenticated
  using (true);

drop policy if exists "trick_video_comments_insert_own" on public.trick_video_comments;
create policy "trick_video_comments_insert_own"
  on public.trick_video_comments for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "trick_video_comments_delete_own" on public.trick_video_comments;
create policy "trick_video_comments_delete_own"
  on public.trick_video_comments for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. Denúncia simples de vídeo ou comentário (sem tela de moderação nesta fase)
create table if not exists public.video_content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('video', 'comment')),
  video_id uuid null references public.trick_videos(id) on delete cascade,
  comment_id uuid null references public.trick_video_comments(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) > 0 and char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_video_content_reports_reporter_created
  on public.video_content_reports (reporter_id, created_at desc);

create or replace function public.enforce_content_report_daily_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_count int;
begin
  select count(*)::int
    into v_recent_count
  from public.video_content_reports
  where reporter_id = new.reporter_id
    and created_at >= now() - interval '24 hours';

  if v_recent_count >= 20 then
    raise exception 'DAILY_CONTENT_REPORT_LIMIT_REACHED';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_video_content_reports_daily_limit on public.video_content_reports;
create trigger trg_video_content_reports_daily_limit
  before insert on public.video_content_reports
  for each row
  execute function public.enforce_content_report_daily_limit();

alter table public.video_content_reports enable row level security;

drop policy if exists "video_content_reports_select_own" on public.video_content_reports;
create policy "video_content_reports_select_own"
  on public.video_content_reports for select
  to authenticated
  using (auth.uid() = reporter_id);

drop policy if exists "video_content_reports_insert_own" on public.video_content_reports;
create policy "video_content_reports_insert_own"
  on public.video_content_reports for insert
  to authenticated
  with check (auth.uid() = reporter_id);

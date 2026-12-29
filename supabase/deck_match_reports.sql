-- Skuffle: Denúncia pós-partida na Batalha de Deck e anulação com reversão de pontos
-- Idempotente: pode ser executado mais de uma vez com segurança.

-- 1. Atualiza deck_games para suportar status 'voided' e auditoria de reversão
do $$
declare
  v_constraint_name text;
begin
  select c.conname
    into v_constraint_name
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'deck_games'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%status%'
    and pg_get_constraintdef(c.oid) ilike '%waiting%'
  limit 1;

  if v_constraint_name is not null then
    execute format('alter table public.deck_games drop constraint %I', v_constraint_name);
  end if;
end;
$$;

alter table public.deck_games
  add constraint deck_games_status_check
  check (status in ('waiting', 'rps', 'active', 'finished', 'declined', 'cancelled', 'voided'));

alter table public.deck_games
  add column if not exists voided_at timestamptz null,
  add column if not exists voided_by uuid null references public.profiles(id) on delete set null,
  add column if not exists void_reason text null,
  add column if not exists host_points_delta_reverted int null,
  add column if not exists guest_points_delta_reverted int null;

-- 2. Registro auditável de ajustes/reversões de pontos
create table if not exists public.deck_game_point_adjustments (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.deck_games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null default 'match_voided',
  points_delta int not null,
  points_before_adjustment int not null,
  points_after_adjustment int not null,
  created_by uuid null references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.deck_game_point_adjustments enable row level security;

drop policy if exists "deck_game_point_adjustments_select" on public.deck_game_point_adjustments;
create policy "deck_game_point_adjustments_select"
  on public.deck_game_point_adjustments
  for select
  using (auth.uid() = user_id or public.is_current_user_admin());

-- 3. Tabela de denúncias de vídeo vinculadas a uma partida de Batalha de Deck
create table if not exists public.deck_match_reports (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.deck_games(id) on delete cascade,
  turn_id uuid not null references public.deck_game_turns(id) on delete cascade,
  trick_id int not null,
  video_id uuid null references public.trick_videos(id) on delete set null,
  video_url text not null,
  video_platform text not null default 'other',
  video_start_seconds int null,
  video_end_seconds int null,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason_code text not null check (reason_code in ('wrong_trick', 'wrong_person', 'other')),
  details text null,
  status text not null default 'pending' check (status in ('pending', 'voided', 'dismissed')),
  reviewed_by uuid null references public.profiles(id) on delete set null,
  reviewed_at timestamptz null,
  created_at timestamptz not null default now()
);

create unique index if not exists deck_match_reports_unique_video
  on public.deck_match_reports (game_id, video_id, reporter_id)
  where video_id is not null;

create unique index if not exists deck_match_reports_unique_turn
  on public.deck_match_reports (game_id, turn_id, reporter_id);

alter table public.deck_match_reports enable row level security;

drop policy if exists "deck_match_reports_select" on public.deck_match_reports;
create policy "deck_match_reports_select"
  on public.deck_match_reports
  for select
  using (
    auth.uid() = reporter_id
    or public.is_current_user_admin()
  );

-- 4. RPC: registrar denúncia durante ou até 7 dias após o fim da partida (nunca pausa a partida)
create or replace function public.report_deck_match_video(
  p_game_id uuid,
  p_turn_id uuid,
  p_reported_user_id uuid,
  p_reason_code text,
  p_details text default null,
  p_video_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games%rowtype;
  v_turn public.deck_game_turns%rowtype;
  v_video public.trick_videos%rowtype;
  v_existing public.deck_match_reports%rowtype;
  v_inserted public.deck_match_reports%rowtype;
  v_clean_details text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_reason_code not in ('wrong_trick', 'wrong_person', 'other') then
    raise exception 'INVALID_REASON';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id;

  if not found then
    raise exception 'GAME_NOT_FOUND';
  end if;

  if v_uid <> v_game.host_id and v_uid <> v_game.guest_id then
    raise exception 'NOT_MATCH_PARTICIPANT';
  end if;

  if v_game.status = 'voided' then
    raise exception 'GAME_ALREADY_VOIDED';
  end if;

  if v_game.status not in ('active', 'finished') then
    raise exception 'GAME_NOT_REPORTABLE';
  end if;

  if v_game.status = 'finished' and (
    v_game.finished_at is null or now() > v_game.finished_at + interval '7 days'
  ) then
    raise exception 'REPORT_WINDOW_EXPIRED';
  end if;

  if p_reported_user_id = v_uid
     or (p_reported_user_id <> v_game.host_id and p_reported_user_id <> v_game.guest_id) then
    raise exception 'INVALID_REPORTED_USER';
  end if;

  select * into v_turn
  from public.deck_game_turns
  where id = p_turn_id
    and game_id = p_game_id;

  if not found then
    raise exception 'TURN_NOT_FOUND';
  end if;

  if p_video_id is not null then
    select * into v_video
    from public.trick_videos
    where id = p_video_id
      and user_id = p_reported_user_id
      and trick_id = v_turn.trick_id;
  end if;

  if v_video.id is null then
    select * into v_video
    from public.trick_videos
    where user_id = p_reported_user_id
      and trick_id = v_turn.trick_id
      and status in ('approved', 'auto_approved', 'reported')
    order by
      case when video_type = 'consistency' then 0 else 1 end,
      coalesce(consistency_hits, 0) desc,
      created_at desc
    limit 1;
  end if;

  if v_video.id is null then
    raise exception 'VIDEO_NOT_FOUND_FOR_TURN';
  end if;

  select * into v_existing
  from public.deck_match_reports
  where game_id = p_game_id
    and reporter_id = v_uid
    and (video_id = v_video.id or turn_id = p_turn_id)
  limit 1;

  if found then
    return jsonb_build_object(
      'id', v_existing.id,
      'already_reported', true,
      'status', v_existing.status,
      'video_url', v_existing.video_url
    );
  end if;

  v_clean_details := nullif(left(trim(coalesce(p_details, '')), 240), '');

  insert into public.deck_match_reports (
    game_id,
    turn_id,
    trick_id,
    video_id,
    video_url,
    video_platform,
    video_start_seconds,
    video_end_seconds,
    reported_user_id,
    reporter_id,
    reason_code,
    details,
    status
  )
  values (
    p_game_id,
    p_turn_id,
    v_turn.trick_id,
    v_video.id,
    v_video.video_url,
    v_video.platform,
    v_video.start_seconds,
    v_video.end_seconds,
    p_reported_user_id,
    v_uid,
    p_reason_code,
    v_clean_details,
    'pending'
  )
  returning * into v_inserted;

  return jsonb_build_object(
    'id', v_inserted.id,
    'already_reported', false,
    'status', v_inserted.status,
    'video_url', v_inserted.video_url
  );
end;
$$;

grant execute on function public.report_deck_match_video(uuid, uuid, uuid, text, text, uuid) to authenticated;

-- 5. RPC de admin: julgar denúncia de partida ('void' ou 'dismiss')
create or replace function public.resolve_deck_match_report(
  p_report_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_report public.deck_match_reports%rowtype;
  v_game public.deck_games%rowtype;
  v_video public.trick_videos%rowtype;
  v_host_revert int := 0;
  v_guest_revert int := 0;
  v_host_cur_pts int;
  v_guest_cur_pts int;
  v_host_after_pts int;
  v_guest_after_pts int;
  v_loser_id uuid;
  v_loser_is_admin boolean := false;
  v_other_admin_wins int := 0;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_action not in ('void', 'dismiss') then
    raise exception 'INVALID_ACTION';
  end if;

  select * into v_report
  from public.deck_match_reports
  where id = p_report_id
  for update;

  if not found then
    raise exception 'REPORT_NOT_FOUND';
  end if;

  if v_report.status <> 'pending' then
    raise exception 'REPORT_ALREADY_RESOLVED';
  end if;

  if p_action = 'dismiss' then
    update public.deck_match_reports
    set status = 'dismissed',
        reviewed_by = v_uid,
        reviewed_at = now()
    where id = p_report_id;
    return;
  end if;

  -- p_action = 'void'
  update public.deck_match_reports
  set status = 'voided',
      reviewed_by = v_uid,
      reviewed_at = now()
  where id = p_report_id;

  select * into v_game
  from public.deck_games
  where id = v_report.game_id
  for update;

  if found and v_game.status <> 'voided' then
    if v_game.points_applied
       and v_game.host_points_before is not null
       and v_game.host_points_after is not null
       and v_game.guest_points_before is not null
       and v_game.guest_points_after is not null then
      v_host_revert := -(v_game.host_points_after - v_game.host_points_before);
      v_guest_revert := -(v_game.guest_points_after - v_game.guest_points_before);

      select points into v_host_cur_pts
      from public.deck_game_ratings
      where user_id = v_game.host_id
      for update;

      if found then
        v_host_after_pts := greatest(0, v_host_cur_pts + v_host_revert);
        update public.deck_game_ratings
        set points = v_host_after_pts,
            games_played = greatest(0, games_played - 1),
            wins = case when v_game.winner_id = v_game.host_id then greatest(0, wins - 1) else wins end,
            losses = case when v_game.winner_id = v_game.guest_id then greatest(0, losses - 1) else losses end,
            updated_at = now()
        where user_id = v_game.host_id;

        insert into public.deck_game_point_adjustments (
          game_id, user_id, reason, points_delta, points_before_adjustment, points_after_adjustment, created_by
        )
        values (
          v_game.id, v_game.host_id, 'match_voided', v_host_revert, v_host_cur_pts, v_host_after_pts, v_uid
        );
      end if;

      select points into v_guest_cur_pts
      from public.deck_game_ratings
      where user_id = v_game.guest_id
      for update;

      if found then
        v_guest_after_pts := greatest(0, v_guest_cur_pts + v_guest_revert);
        update public.deck_game_ratings
        set points = v_guest_after_pts,
            games_played = greatest(0, games_played - 1),
            wins = case when v_game.winner_id = v_game.guest_id then greatest(0, wins - 1) else wins end,
            losses = case when v_game.winner_id = v_game.host_id then greatest(0, losses - 1) else losses end,
            updated_at = now()
        where user_id = v_game.guest_id;

        insert into public.deck_game_point_adjustments (
          game_id, user_id, reason, points_delta, points_before_adjustment, points_after_adjustment, created_by
        )
        values (
          v_game.id, v_game.guest_id, 'match_voided', v_guest_revert, v_guest_cur_pts, v_guest_after_pts, v_uid
        );
      end if;
    end if;

    update public.deck_games
    set status = 'voided',
        voided_at = now(),
        voided_by = v_uid,
        void_reason = v_report.reason_code,
        host_points_delta_reverted = v_host_revert,
        guest_points_delta_reverted = v_guest_revert,
        updated_at = now()
    where id = v_game.id;

    -- Reavalia selo beat_tiago caso a partida anulada tenha sido contra conta admin
    if v_game.winner_id is not null then
      if v_game.winner_id = v_game.host_id then
        v_loser_id := v_game.guest_id;
      else
        v_loser_id := v_game.host_id;
      end if;

      select coalesce(is_admin, false) into v_loser_is_admin
      from public.profiles
      where id = v_loser_id;

      if v_loser_is_admin then
        select count(*) into v_other_admin_wins
        from public.deck_games dg
        join public.profiles p
          on p.id = case when dg.winner_id = dg.host_id then dg.guest_id else dg.host_id end
        where dg.status = 'finished'
          and dg.winner_id = v_game.winner_id
          and dg.id <> v_game.id
          and coalesce(p.is_admin, false) = true;

        if v_other_admin_wins = 0 then
          update public.profiles
          set beat_tiago = false,
              beat_tiago_at = null
          where id = v_game.winner_id;
        end if;
      end if;
    end if;
  end if;

  -- Remove o vídeo fraudulento do deck e contabiliza fraude (2 fraudes revogam auto-aprovação)
  if v_report.video_id is not null then
    select * into v_video
    from public.trick_videos
    where id = v_report.video_id
    for update;

    if found and v_video.status <> 'removed' then
      update public.trick_videos
      set status = 'removed',
          consistency_hits = null,
          rejection_reason = 'Removido após denúncia em Batalha de Deck',
          reviewed_by = v_uid,
          reviewed_at = now()
      where id = v_video.id;

      update public.profiles
      set fraud_removals_count = fraud_removals_count + 1,
          auto_approve_revoked = (fraud_removals_count + 1 >= 2)
      where id = v_video.user_id;
    end if;
  end if;
end;
$$;

grant execute on function public.resolve_deck_match_report(uuid, text) to authenticated;

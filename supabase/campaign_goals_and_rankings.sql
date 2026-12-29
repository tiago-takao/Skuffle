-- ============================================================================
-- Skuffle: Meta Pública do Torneio + Desafio do Tiago + Rankings Semanais
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

-- 1. Selo "Venceu o Tiago" em public.profiles (protegido contra auto-edição)
alter table public.profiles
  add column if not exists beat_tiago boolean not null default false,
  add column if not exists beat_tiago_at timestamptz null;

create or replace function public.protect_profile_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.fraud_removals_count is distinct from old.fraud_removals_count
    or new.auto_approve_revoked is distinct from old.auto_approve_revoked
    or new.beat_tiago is distinct from old.beat_tiago
    or new.beat_tiago_at is distinct from old.beat_tiago_at
  ) then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_current_user_admin() then
      raise exception 'PROFILE_MODERATION_FIELDS_PROTECTED';
    end if;
  end if;
  return new;
end;
$$;

-- 2. Cache curto (60s) para contador público da meta
create table if not exists public.campaign_goal_cache (
  id text primary key,
  ready_count int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.campaign_goal_cache enable row level security;

drop policy if exists "campaign_goal_cache_select_all" on public.campaign_goal_cache;
create policy "campaign_goal_cache_select_all"
  on public.campaign_goal_cache for select
  to anon, authenticated
  using (true);

create or replace function public.get_tournament_goal_progress()
returns table (
  ready_count int,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cached public.campaign_goal_cache%rowtype;
  v_count int;
begin
  select * into v_cached
  from public.campaign_goal_cache
  where id = 'tournament_1000';

  if found and v_cached.updated_at > now() - interval '60 seconds' then
    return query select v_cached.ready_count, v_cached.updated_at;
    return;
  end if;

  select count(*)::int into v_count
  from public.profiles p
  where p.is_profile_complete = true
    and (
      select count(*)::int
      from public.user_tricks ut
      where ut.user_id = p.id
        and ut.landed = true
        and ut.effective_pct > 0
    ) >= 10;

  insert into public.campaign_goal_cache (id, ready_count, updated_at)
  values ('tournament_1000', v_count, now())
  on conflict (id) do update
    set ready_count = excluded.ready_count,
        updated_at = excluded.updated_at;

  return query select v_count, now();
end;
$$;

grant execute on function public.get_tournament_goal_progress() to anon, authenticated;

-- 3. Perfil público do Tiago (conta admin) + desafio direto
create or replace function public.get_tiago_challenge_profile()
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  instagram_handle text,
  is_profile_complete boolean,
  approved_count int
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.instagram_handle,
    p.is_profile_complete,
    (
      select count(*)::int
      from public.user_tricks ut
      where ut.user_id = p.id
        and ut.landed = true
        and ut.effective_pct > 0
    ) as approved_count
  from public.profiles p
  where p.is_admin = true
  order by p.created_at asc
  limit 1;
$$;

grant execute on function public.get_tiago_challenge_profile() to anon, authenticated;

create or replace function public.challenge_tiago_deck_game()
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tiago_id uuid;
  v_my_count int;
  v_tiago_count int;
  v_created public.deck_games;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if not public.is_profile_complete(v_uid) then
    raise exception 'PROFILE_INCOMPLETE_TO_BATTLE';
  end if;

  select id into v_tiago_id
  from public.profiles
  where is_admin = true
  order by created_at asc
  limit 1;

  if v_tiago_id is null then
    raise exception 'TIAGO_ACCOUNT_NOT_FOUND';
  end if;
  if v_uid = v_tiago_id then
    raise exception 'CANNOT_CHALLENGE_SELF';
  end if;

  select count(*)::int into v_my_count
  from public.user_tricks
  where user_id = v_uid and landed = true and effective_pct > 0;

  if v_my_count < 10 then
    raise exception 'MIN_10_TRICKS_REQUIRED';
  end if;

  select count(*)::int into v_tiago_count
  from public.user_tricks
  where user_id = v_tiago_id and landed = true and effective_pct > 0;

  if v_tiago_count < 10 then
    raise exception 'OPPONENT_MIN_10_TRICKS_REQUIRED';
  end if;

  -- Garante amizade aceita para o fluxo normal de batalha funcionar
  if not exists (
    select 1 from public.friendships f
    where ((f.requester_id = v_uid and f.addressee_id = v_tiago_id)
        or (f.requester_id = v_tiago_id and f.addressee_id = v_uid))
      and f.status = 'accepted'
  ) then
    delete from public.friendships f
    where (f.requester_id = v_uid and f.addressee_id = v_tiago_id)
       or (f.requester_id = v_tiago_id and f.addressee_id = v_uid);

    insert into public.friendships (requester_id, addressee_id, status)
    values (v_uid, v_tiago_id, 'accepted');
  end if;

  insert into public.deck_games (host_id, guest_id, status)
  values (v_uid, v_tiago_id, 'waiting')
  returning * into v_created;

  return v_created;
end;
$$;

-- 4. Concede selo beat_tiago automaticamente ao vencer a conta admin na Batalha de Deck
create or replace function public.finish_deck_game(
  p_game_id uuid,
  p_winner_id uuid,
  p_end_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.deck_games%rowtype;
  v_loser_id uuid;
  v_loser_is_admin boolean := false;
  v_winner_pts int;
  v_loser_pts int;
  v_expected float8;
  v_delta int;
  v_winner_after int;
  v_loser_after int;
  v_host_before int;
  v_host_after int;
  v_guest_before int;
  v_guest_after int;
begin
  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found then
    return;
  end if;

  if v_game.status = 'finished' or v_game.points_applied then
    return;
  end if;

  if p_winner_id = v_game.host_id then
    v_loser_id := v_game.guest_id;
  else
    v_loser_id := v_game.host_id;
  end if;

  insert into public.deck_game_ratings (user_id, points)
  values (p_winner_id, 1000), (v_loser_id, 1000)
  on conflict (user_id) do nothing;

  select points into v_winner_pts from public.deck_game_ratings where user_id = p_winner_id for update;
  select points into v_loser_pts from public.deck_game_ratings where user_id = v_loser_id for update;

  v_expected := 1.0 / (1.0 + power(10.0, (v_loser_pts - v_winner_pts)::float8 / 400.0));
  v_delta := greatest(1, round(32.0 * (1.0 - v_expected))::int);

  v_winner_after := v_winner_pts + v_delta;
  v_loser_after := greatest(0, v_loser_pts - v_delta);

  update public.deck_game_ratings
  set points = v_winner_after,
      games_played = games_played + 1,
      wins = wins + 1,
      updated_at = now()
  where user_id = p_winner_id;

  update public.deck_game_ratings
  set points = v_loser_after,
      games_played = games_played + 1,
      losses = losses + 1,
      updated_at = now()
  where user_id = v_loser_id;

  -- Se o perdedor for a conta do Tiago (is_admin = true), concede selo beat_tiago ao vencedor
  select coalesce(is_admin, false) into v_loser_is_admin
  from public.profiles
  where id = v_loser_id;

  if v_loser_is_admin then
    update public.profiles
    set beat_tiago = true,
        beat_tiago_at = coalesce(beat_tiago_at, now())
    where id = p_winner_id;
  end if;

  if p_winner_id = v_game.host_id then
    v_host_before := v_winner_pts;
    v_host_after := v_winner_after;
    v_guest_before := v_loser_pts;
    v_guest_after := v_loser_after;
  else
    v_host_before := v_loser_pts;
    v_host_after := v_loser_after;
    v_guest_before := v_winner_pts;
    v_guest_after := v_winner_after;
  end if;

  update public.deck_games
  set status = 'finished',
      winner_id = p_winner_id,
      end_reason = p_end_reason,
      host_points_before = v_host_before,
      host_points_after = v_host_after,
      guest_points_before = v_guest_before,
      guest_points_after = v_guest_after,
      points_applied = true,
      turn_user_id = null,
      turn_deadline_at = null,
      finished_at = now()
  where id = p_game_id;
end;
$$;

-- 5. Rankings semanais (segunda a domingo, fuso America/Sao_Paulo)
create or replace function public.get_weekly_tricks_ranking(
  p_week_offset int default 0,
  p_limit int default 50
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  instagram_handle text,
  is_profile_complete boolean,
  beat_tiago boolean,
  tricks_count int
)
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (
    select
      ((date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::timestamp + (p_week_offset * interval '7 days')) at time zone 'America/Sao_Paulo') as week_start,
      ((date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::timestamp + ((p_week_offset + 1) * interval '7 days')) at time zone 'America/Sao_Paulo') as week_end
  )
  select
    p.id as user_id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.instagram_handle,
    p.is_profile_complete,
    p.beat_tiago,
    count(distinct tv.trick_id)::int as tricks_count
  from public.trick_videos tv
  join public.profiles p on p.id = tv.user_id
  cross join bounds b
  where p.is_profile_complete = true
    and tv.status in ('approved', 'auto_approved', 'reported')
    and tv.created_at >= b.week_start
    and tv.created_at < b.week_end
  group by p.id, p.username, p.display_name, p.avatar_url, p.instagram_handle, p.is_profile_complete, p.beat_tiago
  order by tricks_count desc, min(tv.created_at) asc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

grant execute on function public.get_weekly_tricks_ranking(int, int) to anon, authenticated;

create or replace function public.get_weekly_consistency_ranking(
  p_week_offset int default 0,
  p_min_tricks int default 3,
  p_limit int default 50
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  instagram_handle text,
  is_profile_complete boolean,
  beat_tiago boolean,
  tricks_count int,
  avg_pct numeric
)
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (
    select
      ((date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::timestamp + (p_week_offset * interval '7 days')) at time zone 'America/Sao_Paulo') as week_start,
      ((date_trunc('week', (now() at time zone 'America/Sao_Paulo'))::timestamp + ((p_week_offset + 1) * interval '7 days')) at time zone 'America/Sao_Paulo') as week_end
  ),
  per_user_trick as (
    select
      tv.user_id,
      tv.trick_id,
      max(tv.consistency_hits * 10)::numeric as best_pct,
      min(coalesce(tv.reviewed_at, tv.created_at)) as first_at
    from public.trick_videos tv
    cross join bounds b
    where tv.video_type = 'consistency'
      and tv.status in ('approved', 'reported')
      and tv.consistency_hits is not null
      and coalesce(tv.reviewed_at, tv.created_at) >= b.week_start
      and coalesce(tv.reviewed_at, tv.created_at) < b.week_end
    group by tv.user_id, tv.trick_id
  )
  select
    p.id as user_id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.instagram_handle,
    p.is_profile_complete,
    p.beat_tiago,
    count(*)::int as tricks_count,
    round(avg(put.best_pct), 1) as avg_pct
  from per_user_trick put
  join public.profiles p on p.id = put.user_id
  where p.is_profile_complete = true
  group by p.id, p.username, p.display_name, p.avatar_url, p.instagram_handle, p.is_profile_complete, p.beat_tiago
  having count(*) >= greatest(1, coalesce(p_min_tricks, 3))
  order by avg_pct desc, tricks_count desc, min(put.first_at) asc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

grant execute on function public.get_weekly_consistency_ranking(int, int, int) to anon, authenticated;

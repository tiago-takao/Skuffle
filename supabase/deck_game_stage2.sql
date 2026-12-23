-- ============================================================================
-- Skuffle: Game com Deck - Etapa 2 (Batalha 1x1 + Pontos/Ranking)
-- ============================================================================

-- 1. Pontos / Ranking (separado do Game of Skate clássico)
create table if not exists public.deck_game_ratings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  points int not null default 1000,
  games_played int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.deck_game_ratings enable row level security;

drop policy if exists "deck_game_ratings_select_auth" on public.deck_game_ratings;
create policy "deck_game_ratings_select_auth"
  on public.deck_game_ratings for select
  to authenticated
  using (true);

-- 2. Partidas do Game com Deck
create table if not exists public.deck_games (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'rps', 'active', 'finished', 'declined', 'cancelled')),
  host_rps text null check (host_rps in ('rock', 'paper', 'scissors')),
  guest_rps text null check (guest_rps in ('rock', 'paper', 'scissors')),
  rps_round int not null default 1,
  last_rps_host text null check (last_rps_host in ('rock', 'paper', 'scissors')),
  last_rps_guest text null check (last_rps_guest in ('rock', 'paper', 'scissors')),
  setter_id uuid null references public.profiles(id) on delete set null,
  turn_user_id uuid null references public.profiles(id) on delete set null,
  turn_phase text not null default 'set' check (turn_phase in ('set', 'copy')),
  current_turn_id uuid null,
  current_trick_id int null,
  host_letters smallint not null default 0 check (host_letters between 0 and 5),
  guest_letters smallint not null default 0 check (guest_letters between 0 and 5),
  winner_id uuid null references public.profiles(id) on delete set null,
  end_reason text null check (end_reason in ('letters', 'timeout', 'forfeit')),
  host_points_before int null,
  host_points_after int null,
  guest_points_before int null,
  guest_points_after int null,
  points_applied boolean not null default false,
  turn_deadline_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz null
);

create index if not exists idx_deck_games_host_updated
  on public.deck_games (host_id, updated_at desc);

create index if not exists idx_deck_games_guest_updated
  on public.deck_games (guest_id, updated_at desc);

create or replace function public.set_deck_games_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_deck_games_updated_at on public.deck_games;
create trigger trg_deck_games_updated_at
  before update on public.deck_games
  for each row
  execute function public.set_deck_games_updated_at();

alter table public.deck_games enable row level security;

drop policy if exists "deck_games_select_players" on public.deck_games;
create policy "deck_games_select_players"
  on public.deck_games for select
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id);

-- 3. Turnos imutáveis do Game com Deck
create table if not exists public.deck_game_turns (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.deck_games(id) on delete cascade,
  turn_number int not null,
  setter_id uuid not null references public.profiles(id) on delete cascade,
  copier_id uuid not null references public.profiles(id) on delete cascade,
  trick_id int not null,
  setter_pct smallint not null,
  setter_roll smallint not null,
  setter_hit boolean not null,
  copier_pct smallint null,
  copier_roll smallint null,
  copier_hit boolean null,
  letter_to_user_id uuid null references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_deck_game_turns_game_num
  on public.deck_game_turns (game_id, turn_number asc);

alter table public.deck_game_turns enable row level security;

drop policy if exists "deck_game_turns_select_players" on public.deck_game_turns;
create policy "deck_game_turns_select_players"
  on public.deck_game_turns for select
  to authenticated
  using (
    exists (
      select 1
      from public.deck_games g
      where g.id = deck_game_turns.game_id
        and (g.host_id = auth.uid() or g.guest_id = auth.uid())
    )
  );

-- Realtime
do $$
begin
  alter publication supabase_realtime add table public.deck_games;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.deck_game_turns;
exception when duplicate_object then null;
end $$;

-- 4. Encerramento atômico + cálculo de pontos Elo (aplicado 1 única vez)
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

-- 5. RPCs de fluxo da batalha
create or replace function public.create_deck_game_invite(p_guest_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_has_approved boolean;
  v_is_friend boolean;
  v_created public.deck_games;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if v_uid = p_guest_id then
    raise exception 'CANNOT_CHALLENGE_SELF';
  end if;

  select exists(
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = v_uid and f.addressee_id = p_guest_id)
        or (f.addressee_id = v_uid and f.requester_id = p_guest_id))
  ) into v_is_friend;

  if not v_is_friend then
    raise exception 'NOT_FRIENDS';
  end if;

  select exists(
    select 1 from public.user_tricks
    where user_id = v_uid and landed = true and effective_pct > 0
  ) into v_has_approved;

  if not v_has_approved then
    raise exception 'NO_APPROVED_TRICKS';
  end if;

  insert into public.deck_games (host_id, guest_id, status)
  values (v_uid, p_guest_id, 'waiting')
  returning * into v_created;

  return v_created;
end;
$$;

create or replace function public.respond_deck_game_invite(
  p_game_id uuid,
  p_accept boolean
)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_has_approved boolean;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.guest_id <> v_uid or v_game.status <> 'waiting' then
    raise exception 'INVALID_INVITE';
  end if;

  if p_accept then
    select exists(
      select 1 from public.user_tricks
      where user_id = v_uid and landed = true and effective_pct > 0
    ) into v_has_approved;

    if not v_has_approved then
      raise exception 'NO_APPROVED_TRICKS';
    end if;

    update public.deck_games
    set status = 'rps',
        turn_deadline_at = now() + interval '2 minutes'
    where id = p_game_id
    returning * into v_game;
  else
    update public.deck_games
    set status = 'declined'
    where id = p_game_id
    returning * into v_game;
  end if;

  return v_game;
end;
$$;

create or replace function public.cancel_deck_game_invite(p_game_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  update public.deck_games
  set status = 'cancelled'
  where id = p_game_id
    and host_id = v_uid
    and status = 'waiting'
  returning * into v_game;

  if not found then
    raise exception 'INVALID_INVITE';
  end if;

  return v_game;
end;
$$;

create or replace function public.play_deck_game_rps(
  p_game_id uuid,
  p_choice text
)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_host_choice text;
  v_guest_choice text;
  v_winner uuid;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_choice not in ('rock', 'paper', 'scissors') then
    raise exception 'INVALID_RPS_CHOICE';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status <> 'rps' then
    raise exception 'GAME_NOT_IN_RPS';
  end if;
  if v_uid <> v_game.host_id and v_uid <> v_game.guest_id then
    raise exception 'NOT_PLAYER';
  end if;

  if v_uid = v_game.host_id then
    v_host_choice := p_choice;
    v_guest_choice := v_game.guest_rps;
  else
    v_host_choice := v_game.host_rps;
    v_guest_choice := p_choice;
  end if;

  if v_host_choice is not null and v_guest_choice is not null then
    if v_host_choice = v_guest_choice then
      update public.deck_games
      set host_rps = null,
          guest_rps = null,
          last_rps_host = v_host_choice,
          last_rps_guest = v_guest_choice,
          rps_round = rps_round + 1,
          turn_deadline_at = now() + interval '2 minutes'
      where id = p_game_id
      returning * into v_game;
    else
      if (v_host_choice = 'rock' and v_guest_choice = 'scissors')
         or (v_host_choice = 'scissors' and v_guest_choice = 'paper')
         or (v_host_choice = 'paper' and v_guest_choice = 'rock') then
        v_winner := v_game.host_id;
      else
        v_winner := v_game.guest_id;
      end if;

      update public.deck_games
      set status = 'active',
          host_rps = v_host_choice,
          guest_rps = v_guest_choice,
          last_rps_host = v_host_choice,
          last_rps_guest = v_guest_choice,
          setter_id = v_winner,
          turn_user_id = v_winner,
          turn_phase = 'set',
          turn_deadline_at = now() + interval '2 minutes'
      where id = p_game_id
      returning * into v_game;
    end if;
  else
    update public.deck_games
    set host_rps = v_host_choice,
        guest_rps = v_guest_choice
    where id = p_game_id
    returning * into v_game;
  end if;

  return v_game;
end;
$$;

create or replace function public.deck_game_pull_trick(
  p_game_id uuid,
  p_trick_id int
)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_opp_id uuid;
  v_pct smallint;
  v_roll smallint;
  v_hit boolean;
  v_turn_num int;
  v_turn_id uuid;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status <> 'active' or v_game.turn_phase <> 'set' then
    raise exception 'INVALID_TURN_STATE';
  end if;
  if v_game.turn_user_id <> v_uid or v_game.setter_id <> v_uid then
    raise exception 'NOT_YOUR_TURN';
  end if;

  if v_uid = v_game.host_id then
    v_opp_id := v_game.guest_id;
  else
    v_opp_id := v_game.host_id;
  end if;

  select effective_pct into v_pct
  from public.user_tricks
  where user_id = v_uid
    and trick_id = p_trick_id
    and landed = true
    and effective_pct > 0;

  if v_pct is null or v_pct <= 0 then
    raise exception 'TRICK_NOT_APPROVED_IN_DECK';
  end if;

  v_roll := (floor(random() * 100)::int + 1)::smallint;
  v_hit := (v_roll <= v_pct);

  select coalesce(max(turn_number), 0) + 1
    into v_turn_num
  from public.deck_game_turns
  where game_id = p_game_id;

  insert into public.deck_game_turns (
    game_id, turn_number, setter_id, copier_id, trick_id,
    setter_pct, setter_roll, setter_hit
  )
  values (
    p_game_id, v_turn_num, v_uid, v_opp_id, p_trick_id,
    v_pct, v_roll, v_hit
  )
  returning id into v_turn_id;

  if v_hit then
    update public.deck_games
    set turn_phase = 'copy',
        turn_user_id = v_opp_id,
        current_trick_id = p_trick_id,
        current_turn_id = v_turn_id,
        turn_deadline_at = now() + interval '2 minutes'
    where id = p_game_id
    returning * into v_game;
  else
    update public.deck_games
    set setter_id = v_opp_id,
        turn_user_id = v_opp_id,
        turn_phase = 'set',
        current_trick_id = null,
        current_turn_id = null,
        turn_deadline_at = now() + interval '2 minutes'
    where id = p_game_id
    returning * into v_game;
  end if;

  return v_game;
end;
$$;

create or replace function public.deck_game_copy_trick(p_game_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_pct smallint := 0;
  v_roll smallint := 0;
  v_hit boolean := false;
  v_new_letters smallint;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status <> 'active' or v_game.turn_phase <> 'copy' then
    raise exception 'INVALID_TURN_STATE';
  end if;
  if v_game.turn_user_id <> v_uid then
    raise exception 'NOT_YOUR_TURN';
  end if;

  select coalesce(effective_pct, 0) into v_pct
  from public.user_tricks
  where user_id = v_uid
    and trick_id = v_game.current_trick_id
    and landed = true
    and effective_pct > 0;

  v_pct := coalesce(v_pct, 0);

  if v_pct > 0 then
    v_roll := (floor(random() * 100)::int + 1)::smallint;
    v_hit := (v_roll <= v_pct);
  else
    v_roll := 0;
    v_hit := false;
  end if;

  update public.deck_game_turns
  set copier_pct = v_pct,
      copier_roll = v_roll,
      copier_hit = v_hit,
      letter_to_user_id = case when not v_hit then v_uid else null end
  where id = v_game.current_turn_id;

  if not v_hit then
    if v_uid = v_game.host_id then
      v_new_letters := v_game.host_letters + 1;
      update public.deck_games
      set host_letters = v_new_letters
      where id = p_game_id;
    else
      v_new_letters := v_game.guest_letters + 1;
      update public.deck_games
      set guest_letters = v_new_letters
      where id = p_game_id;
    end if;

    if v_new_letters >= 5 then
      perform public.finish_deck_game(p_game_id, v_game.setter_id, 'letters');
      select * into v_game from public.deck_games where id = p_game_id;
      return v_game;
    end if;
  end if;

  update public.deck_games
  set turn_phase = 'set',
      turn_user_id = v_game.setter_id,
      current_trick_id = null,
      current_turn_id = null,
      turn_deadline_at = now() + interval '2 minutes'
  where id = p_game_id
  returning * into v_game;

  return v_game;
end;
$$;

create or replace function public.deck_game_forfeit(p_game_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_opp_id uuid;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status not in ('rps', 'active') then
    raise exception 'GAME_NOT_ACTIVE';
  end if;
  if v_uid <> v_game.host_id and v_uid <> v_game.guest_id then
    raise exception 'NOT_PLAYER';
  end if;

  v_opp_id := case when v_uid = v_game.host_id then v_game.guest_id else v_game.host_id end;
  perform public.finish_deck_game(p_game_id, v_opp_id, 'forfeit');

  select * into v_game from public.deck_games where id = p_game_id;
  return v_game;
end;
$$;

create or replace function public.deck_game_claim_timeout(p_game_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_can_claim boolean := false;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status not in ('rps', 'active') then
    raise exception 'GAME_NOT_ACTIVE';
  end if;
  if v_uid <> v_game.host_id and v_uid <> v_game.guest_id then
    raise exception 'NOT_PLAYER';
  end if;
  if v_game.turn_deadline_at is null or now() <= v_game.turn_deadline_at then
    raise exception 'TIMEOUT_NOT_REACHED';
  end if;

  if v_game.status = 'active' then
    v_can_claim := (v_game.turn_user_id is not null and v_game.turn_user_id <> v_uid);
  elsif v_game.status = 'rps' then
    if v_uid = v_game.host_id then
      v_can_claim := (v_game.host_rps is not null and v_game.guest_rps is null);
    else
      v_can_claim := (v_game.guest_rps is not null and v_game.host_rps is null);
    end if;
  end if;

  if not v_can_claim then
    raise exception 'CANNOT_CLAIM_TIMEOUT';
  end if;

  perform public.finish_deck_game(p_game_id, v_uid, 'timeout');
  select * into v_game from public.deck_games where id = p_game_id;
  return v_game;
end;
$$;

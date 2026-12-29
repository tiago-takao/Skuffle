-- ============================================================================
-- Skuffle: Batalha de Deck - Manobra queimada + Mínimo de 10 + Sem manobra viva
-- ============================================================================

-- 1. Permitir novos motivos de fim ('no_tricks', 'draw') e turno de passe automático
alter table public.deck_games
  drop constraint if exists deck_games_end_reason_check,
  add constraint deck_games_end_reason_check
    check (end_reason in ('letters', 'timeout', 'forfeit', 'no_tricks', 'draw'));

alter table public.deck_game_turns
  add column if not exists is_auto_pass boolean not null default false;

-- 2. RPC público para listar contagem de manobras aprovadas dos amigos (para mostrar "deck X/10")
create or replace function public.get_friends_approved_trick_counts(p_friend_ids uuid[])
returns table (user_id uuid, approved_count int)
language sql
stable
security definer
set search_path = public
as $$
  select u.id as user_id,
         coalesce(count(ut.trick_id), 0)::int as approved_count
  from unnest(p_friend_ids) as u(id)
  left join public.user_tricks ut
    on ut.user_id = u.id
   and ut.landed = true
   and ut.effective_pct > 0
  group by u.id;
$$;

-- 3. Encerramento com empate (sem variação de pontos) quando os dois ficam sem manobras vivas
create or replace function public.finish_deck_game_draw(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.deck_games%rowtype;
  v_host_pts int;
  v_guest_pts int;
begin
  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status = 'finished' or v_game.points_applied then
    return;
  end if;

  insert into public.deck_game_ratings (user_id, points)
  values (v_game.host_id, 1000), (v_game.guest_id, 1000)
  on conflict (user_id) do nothing;

  select points into v_host_pts from public.deck_game_ratings where user_id = v_game.host_id for update;
  select points into v_guest_pts from public.deck_game_ratings where user_id = v_game.guest_id for update;

  update public.deck_game_ratings
  set games_played = games_played + 1,
      updated_at = now()
  where user_id in (v_game.host_id, v_game.guest_id);

  update public.deck_games
  set status = 'finished',
      winner_id = null,
      end_reason = 'draw',
      host_points_before = v_host_pts,
      host_points_after = v_host_pts,
      guest_points_before = v_guest_pts,
      guest_points_after = v_guest_pts,
      points_applied = true,
      turn_user_id = null,
      turn_deadline_at = null,
      finished_at = now()
  where id = p_game_id;
end;
$$;

-- 4. Verifica se o próximo a puxar tem manobra viva; se não tiver, passa a vez ou encerra
create or replace function public.resolve_next_setter_live_tricks(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.deck_games%rowtype;
  v_setter_has_live boolean;
  v_other_id uuid;
  v_other_has_live boolean;
  v_turn_num int;
begin
  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status <> 'active' or v_game.turn_phase <> 'set' then
    return;
  end if;

  v_other_id := case when v_game.setter_id = v_game.host_id then v_game.guest_id else v_game.host_id end;

  select exists(
    select 1
    from public.user_tricks ut
    where ut.user_id = v_game.setter_id
      and ut.landed = true
      and ut.effective_pct > 0
      and not exists (
        select 1
        from public.deck_game_turns t
        where t.game_id = p_game_id
          and t.trick_id = ut.trick_id
          and t.setter_hit = true
      )
  ) into v_setter_has_live;

  if v_setter_has_live then
    return;
  end if;

  select exists(
    select 1
    from public.user_tricks ut
    where ut.user_id = v_other_id
      and ut.landed = true
      and ut.effective_pct > 0
      and not exists (
        select 1
        from public.deck_game_turns t
        where t.game_id = p_game_id
          and t.trick_id = ut.trick_id
          and t.setter_hit = true
      )
  ) into v_other_has_live;

  if v_other_has_live then
    select coalesce(max(turn_number), 0) + 1
      into v_turn_num
    from public.deck_game_turns
    where game_id = p_game_id;

    insert into public.deck_game_turns (
      game_id, turn_number, setter_id, copier_id, trick_id,
      setter_pct, setter_roll, setter_hit, is_auto_pass
    )
    values (
      p_game_id, v_turn_num, v_game.setter_id, v_other_id, 0,
      0, 0, false, true
    );

    update public.deck_games
    set setter_id = v_other_id,
        turn_user_id = v_other_id,
        turn_phase = 'set',
        current_trick_id = null,
        current_turn_id = null,
        turn_deadline_at = now() + interval '2 minutes'
    where id = p_game_id;
  else
    -- Os dois ficaram sem manobras vivas
    if v_game.host_letters < v_game.guest_letters then
      perform public.finish_deck_game(p_game_id, v_game.host_id, 'no_tricks');
    elsif v_game.guest_letters < v_game.host_letters then
      perform public.finish_deck_game(p_game_id, v_game.guest_id, 'no_tricks');
    else
      perform public.finish_deck_game_draw(p_game_id);
    end if;
  end if;
end;
$$;

-- 5. Atualizar create_deck_game_invite e respond_deck_game_invite para exigir >= 10 manobras aprovadas
create or replace function public.create_deck_game_invite(p_guest_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_my_count int;
  v_guest_count int;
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

  select count(*)::int into v_my_count
  from public.user_tricks
  where user_id = v_uid and landed = true and effective_pct > 0;

  if v_my_count < 10 then
    raise exception 'MIN_10_TRICKS_REQUIRED';
  end if;

  select count(*)::int into v_guest_count
  from public.user_tricks
  where user_id = p_guest_id and landed = true and effective_pct > 0;

  if v_guest_count < 10 then
    raise exception 'OPPONENT_MIN_10_TRICKS_REQUIRED';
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
  v_my_count int;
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
    select count(*)::int into v_my_count
    from public.user_tricks
    where user_id = v_uid and landed = true and effective_pct > 0;

    if v_my_count < 10 then
      raise exception 'MIN_10_TRICKS_REQUIRED';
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

-- 6. Atualizar deck_game_pull_trick (impede puxar manobra queimada + resolve auto-pass se sem manobra viva)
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

  if exists(
    select 1
    from public.deck_game_turns
    where game_id = p_game_id
      and trick_id = p_trick_id
      and setter_hit = true
  ) then
    raise exception 'TRICK_ALREADY_USED';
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
    where id = p_game_id;
  else
    update public.deck_games
    set setter_id = v_opp_id,
        turn_user_id = v_opp_id,
        turn_phase = 'set',
        current_trick_id = null,
        current_turn_id = null,
        turn_deadline_at = now() + interval '2 minutes'
    where id = p_game_id;

    perform public.resolve_next_setter_live_tricks(p_game_id);
  end if;

  select * into v_game from public.deck_games where id = p_game_id;
  return v_game;
end;
$$;

-- 7. Atualizar deck_game_copy_trick para verificar manobras vivas após retorno ao setter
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
  where id = p_game_id;

  perform public.resolve_next_setter_live_tricks(p_game_id);

  select * into v_game from public.deck_games where id = p_game_id;
  return v_game;
end;
$$;

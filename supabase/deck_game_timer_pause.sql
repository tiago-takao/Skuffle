-- ============================================================================
-- Skuffle: Pausa real do timer de turno durante apresentação (rolagem + vídeo)
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

alter table public.deck_games
  add column if not exists presentation_until timestamptz null;

-- Atualiza deck_game_pull_trick para pausar o timer durante a apresentação
-- (3s para erro, 13s teto para rolagem + vídeo de acerto)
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
  v_pres_interval interval;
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
  v_pres_interval := case when v_hit then interval '13 seconds' else interval '3 seconds' end;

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
        presentation_until = now() + v_pres_interval,
        turn_deadline_at = now() + v_pres_interval + interval '2 minutes'
    where id = p_game_id;
  else
    update public.deck_games
    set setter_id = v_opp_id,
        turn_user_id = v_opp_id,
        turn_phase = 'set',
        current_trick_id = null,
        current_turn_id = null,
        presentation_until = now() + v_pres_interval,
        turn_deadline_at = now() + v_pres_interval + interval '2 minutes'
    where id = p_game_id;

    perform public.resolve_next_setter_live_tricks(p_game_id);
  end if;

  select * into v_game from public.deck_games where id = p_game_id;
  return v_game;
end;
$$;

-- Atualiza deck_game_copy_trick para pausar o timer durante a apresentação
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
  v_pres_interval interval;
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

  v_pres_interval := case when v_hit then interval '13 seconds' else interval '3 seconds' end;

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
      presentation_until = now() + v_pres_interval,
      turn_deadline_at = now() + v_pres_interval + interval '2 minutes'
  where id = p_game_id;

  perform public.resolve_next_setter_live_tricks(p_game_id);

  select * into v_game from public.deck_games where id = p_game_id;
  return v_game;
end;
$$;

-- RPC chamada quando a apresentação termina antes do teto para retomar os 2 minutos completos
create or replace function public.finish_deck_game_presentation(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
begin
  if v_uid is null then
    return;
  end if;

  select * into v_game
  from public.deck_games
  where id = p_game_id
  for update;

  if not found or v_game.status <> 'active' or v_game.presentation_until is null then
    return;
  end if;
  if v_uid <> v_game.host_id and v_uid <> v_game.guest_id then
    return;
  end if;

  if now() < v_game.presentation_until then
    update public.deck_games
    set presentation_until = null,
        turn_deadline_at = now() + interval '2 minutes'
    where id = p_game_id;
  else
    update public.deck_games
    set presentation_until = null
    where id = p_game_id;
  end if;
end;
$$;

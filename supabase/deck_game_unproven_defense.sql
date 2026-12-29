-- ============================================================================
-- Skuffle: Defesa sem comprovação na Batalha de Deck (chance por nível 1-10)
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

-- 1. Tabela configurável de porcentagens por nível (1-10)
create table if not exists public.deck_game_unproven_defense_chances (
  level smallint primary key check (level between 1 and 10),
  chance_pct numeric(5,1) not null check (chance_pct >= 0 and chance_pct <= 100)
);

insert into public.deck_game_unproven_defense_chances (level, chance_pct)
values
  (1, 9.0),
  (2, 8.0),
  (3, 7.0),
  (4, 6.0),
  (5, 5.0),
  (6, 4.0),
  (7, 2.0),
  (8, 1.0),
  (9, 0.5),
  (10, 0.1)
on conflict (level) do update
  set chance_pct = excluded.chance_pct;

alter table public.deck_game_unproven_defense_chances enable row level security;

drop policy if exists "deck_game_unproven_defense_chances_select_all" on public.deck_game_unproven_defense_chances;
create policy "deck_game_unproven_defense_chances_select_all"
  on public.deck_game_unproven_defense_chances for select
  to anon, authenticated
  using (true);

-- 2. Evolução de public.deck_game_turns para suportar decimais (0.5%, 0.1%) e flag de defesa sem comprovação
alter table public.deck_game_turns
  alter column copier_pct type numeric(5,1) using copier_pct::numeric(5,1),
  alter column copier_roll type numeric(5,1) using copier_roll::numeric(5,1);

alter table public.deck_game_turns
  add column if not exists copier_without_proof boolean not null default false,
  add column if not exists trick_effective_level smallint null;

-- 3. Atualiza deck_game_copy_trick para usar a tabela de chance por nível quando não houver comprovação
create or replace function public.deck_game_copy_trick(p_game_id uuid)
returns public.deck_games
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.deck_games;
  v_pct numeric(5,1) := 0;
  v_roll numeric(5,1) := 0;
  v_hit boolean := false;
  v_without_proof boolean := false;
  v_trick_level smallint := 1;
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

  -- Nível vigente da manobra (override da comunidade/admin ou catálogo base)
  select coalesce(o.effective_level, c.base_level, 1)
    into v_trick_level
  from public.trick_catalog_levels c
  left join public.trick_level_overrides o on o.trick_id = c.trick_id
  where c.trick_id = v_game.current_trick_id;

  v_trick_level := coalesce(v_trick_level, 1);

  select effective_pct::numeric(5,1) into v_pct
  from public.user_tricks
  where user_id = v_uid
    and trick_id = v_game.current_trick_id
    and landed = true
    and effective_pct > 0;

  if v_pct is null or v_pct <= 0 then
    v_without_proof := true;
    select chance_pct into v_pct
    from public.deck_game_unproven_defense_chances
    where level = v_trick_level;
    v_pct := coalesce(v_pct, 1.0);
  else
    v_without_proof := false;
  end if;

  -- Rolagem 0.1 .. 100.0 (suporta 0.5% e 0.1% com precisão)
  v_roll := ((floor(random() * 1000)::int + 1)::numeric / 10.0);
  v_hit := (v_roll <= v_pct);

  if v_hit then
    v_pres_interval := case when v_without_proof then interval '7 seconds' else interval '13 seconds' end;
  else
    v_pres_interval := interval '3 seconds';
  end if;

  update public.deck_game_turns
  set copier_pct = v_pct,
      copier_roll = v_roll,
      copier_hit = v_hit,
      copier_without_proof = v_without_proof,
      trick_effective_level = v_trick_level,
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

-- Game of Skate Online 1x1 — Fase de filtros dos dois jogadores (setup)
-- Script idempotente: pode rodar mais de uma vez sem apagar dados existentes.

-- 1. Atualizar constraint de status em public.games para incluir 'setup'
do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.games'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%status%'
    and pg_get_constraintdef(oid) like '%waiting%';

  if c_name is not null then
    execute format('alter table public.games drop constraint %I', c_name);
  end if;
end $$;

alter table public.games
  add constraint games_status_check
  check (status in ('waiting', 'setup', 'active', 'finished', 'declined', 'cancelled', 'expired'));

-- 2. Adicionar colunas de filtros individuais e pronto para iniciar (defaults seguros)
alter table public.games
  add column if not exists host_filters jsonb null,
  add column if not exists guest_filters jsonb null,
  add column if not exists host_ready_to_start boolean not null default false,
  add column if not exists guest_ready_to_start boolean not null default false;

-- 3. Helper interno: interseção de arrays JSONB mantendo ordem única
create or replace function public._jsonb_array_intersect(a jsonb, b jsonb)
returns jsonb
language sql
immutable
as $$
  select coalesce(jsonb_agg(val), '[]'::jsonb)
  from (
    select distinct val
    from jsonb_array_elements(coalesce(a, '[]'::jsonb)) as t1(val)
    where val in (
      select val2 from jsonb_array_elements(coalesce(b, '[]'::jsonb)) as t2(val2)
    )
  ) sub;
$$;

-- 4. RPC: convidado aceita o convite -> entra em 'setup' (não pula direto pra 'active')
create or replace function public.accept_game_invite(
  p_game_id uuid
)
returns public.games
language plpgsql
security invoker
as $$
declare
  g public.games;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select * into g
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Partida não encontrada.';
  end if;

  if g.guest_id <> v_uid then
    raise exception 'Apenas o convidado pode aceitar este convite.';
  end if;

  if g.status <> 'waiting' then
    raise exception 'Este convite não está mais aguardando resposta.';
  end if;

  if g.expires_at <= now() then
    update public.games
    set status = 'expired'
    where id = g.id
    returning * into g;
    return g;
  end if;

  update public.games
  set
    status = 'setup',
    host_filters = coalesce(g.host_filters, g.filters),
    guest_filters = coalesce(g.guest_filters, g.filters),
    host_ready_to_start = false,
    guest_ready_to_start = false
  where id = g.id
  returning * into g;

  return g;
end;
$$;

-- 5. RPC: atualiza APENAS os filtros do próprio jogador e derruba o pronto dele
create or replace function public.update_game_setup_filters(
  p_game_id uuid,
  p_filters jsonb
)
returns public.games
language plpgsql
security invoker
as $$
declare
  g public.games;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select * into g
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Partida não encontrada.';
  end if;

  if g.host_id <> v_uid and g.guest_id <> v_uid then
    raise exception 'Sem permissão nesta partida.';
  end if;

  if g.status <> 'setup' then
    return g;
  end if;

  if g.host_id = v_uid then
    update public.games
    set
      host_filters = p_filters,
      host_ready_to_start = false
    where id = g.id
    returning * into g;
  else
    update public.games
    set
      guest_filters = p_filters,
      guest_ready_to_start = false
    where id = g.id
    returning * into g;
  end if;

  return g;
end;
$$;

-- 6. RPC atômica: marca/desmarca "Iniciar game" e, se os DOIS estiverem prontos,
--    calcula a interseção em games.filters e muda atomicamente para 'active'
create or replace function public.set_game_setup_ready(
  p_game_id uuid,
  p_ready boolean,
  p_filters jsonb,
  p_final_pool_count int
)
returns public.games
language plpgsql
security invoker
as $$
declare
  g public.games;
  v_uid uuid := auth.uid();
  v_host_f jsonb;
  v_guest_f jsonb;
  v_levels jsonb;
  v_stances jsonb;
  v_families jsonb;
  v_final jsonb;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  select * into g
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Partida não encontrada.';
  end if;

  if g.host_id <> v_uid and g.guest_id <> v_uid then
    raise exception 'Sem permissão nesta partida.';
  end if;

  if g.status <> 'setup' then
    return g;
  end if;

  if g.host_id = v_uid then
    g.host_filters := coalesce(p_filters, g.host_filters, g.filters);
    g.host_ready_to_start := coalesce(p_ready, false);
  else
    g.guest_filters := coalesce(p_filters, g.guest_filters, g.filters);
    g.guest_ready_to_start := coalesce(p_ready, false);
  end if;

  if g.host_ready_to_start and g.guest_ready_to_start then
    v_host_f := coalesce(g.host_filters, g.filters);
    v_guest_f := coalesce(g.guest_filters, g.filters);

    v_levels := public._jsonb_array_intersect(v_host_f -> 'levels', v_guest_f -> 'levels');
    v_stances := public._jsonb_array_intersect(v_host_f -> 'stances', v_guest_f -> 'stances');
    v_families := public._jsonb_array_intersect(v_host_f -> 'families', v_guest_f -> 'families');

    if jsonb_array_length(v_levels) = 0
       or jsonb_array_length(v_stances) = 0
       or jsonb_array_length(v_families) = 0
       or coalesce(p_final_pool_count, 0) <= 0 then
      raise exception 'Nenhuma manobra passa nos filtros dos dois — afrouxem algum filtro.';
    end if;

    v_final := jsonb_build_object(
      'levels', v_levels,
      'stances', v_stances,
      'families', v_families,
      'deckMode', 'all'
    );

    update public.games
    set
      host_filters = g.host_filters,
      guest_filters = g.guest_filters,
      host_ready_to_start = false,
      guest_ready_to_start = false,
      filters = v_final,
      status = 'active',
      round = 1,
      current_trick_id = null,
      used_trick_ids = '{}'::int[],
      host_ready_to_roll = false,
      guest_ready_to_roll = false,
      host_mark = null,
      guest_mark = null,
      tiebreak_round = false
    where id = g.id
    returning * into g;
  else
    update public.games
    set
      host_filters = g.host_filters,
      guest_filters = g.guest_filters,
      host_ready_to_start = g.host_ready_to_start,
      guest_ready_to_start = g.guest_ready_to_start
    where id = g.id
    returning * into g;
  end if;

  return g;
end;
$$;

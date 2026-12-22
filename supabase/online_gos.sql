-- Game of Skate Online 1x1 + Chat ao vivo (Fase 3)
-- Execute este script no SQL Editor do Supabase.

-- 1. Tabela public.games
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting'
    check (status in ('waiting', 'active', 'finished', 'declined', 'cancelled', 'expired')),
  filters jsonb not null default '{}'::jsonb,
  round int not null default 1,
  current_trick_id int null,
  used_trick_ids int[] not null default '{}'::int[],
  host_letters int not null default 0 check (host_letters between 0 and 5),
  guest_letters int not null default 0 check (guest_letters between 0 and 5),
  host_ready_to_roll boolean not null default false,
  guest_ready_to_roll boolean not null default false,
  host_mark text null check (host_mark in ('hit', 'miss')),
  guest_mark text null check (guest_mark in ('hit', 'miss')),
  host_landed_ids int[] not null default '{}'::int[],
  guest_landed_ids int[] not null default '{}'::int[],
  tiebreak_round boolean not null default false,
  winner_id uuid null references public.profiles(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (host_id <> guest_id)
);

-- 2. Tabela public.game_messages (chat ao vivo da partida)
create table if not exists public.game_messages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0 and char_length(body) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_games_host on public.games(host_id);
create index if not exists idx_games_guest on public.games(guest_id);
create index if not exists idx_games_status on public.games(status);
create index if not exists idx_game_messages_game_created on public.game_messages(game_id, created_at);

-- Trigger updated_at
create or replace function public.set_games_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_games_updated_at on public.games;
create trigger trg_games_updated_at
  before update on public.games
  for each row
  execute function public.set_games_updated_at();

-- 3. Row Level Security (RLS)
alter table public.games enable row level security;
alter table public.game_messages enable row level security;

-- games: apenas os dois jogadores leem/atualizam
create policy "games_select_participants"
  on public.games for select
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id);

-- games: apenas amigos aceitos podem criar convite (e quem cria é o host_id)
create policy "games_insert_accepted_friends"
  on public.games for insert
  to authenticated
  with check (
    auth.uid() = host_id
    and exists (
      select 1
      from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = host_id and f.addressee_id = guest_id)
          or (f.addressee_id = host_id and f.requester_id = guest_id)
        )
    )
  );

create policy "games_update_participants"
  on public.games for update
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id)
  with check (auth.uid() = host_id or auth.uid() = guest_id);

-- game_messages: apenas os dois jogadores da partida leem/enviam mensagens
create policy "game_messages_select_participants"
  on public.game_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.games g
      where g.id = game_messages.game_id
        and (g.host_id = auth.uid() or g.guest_id = auth.uid())
    )
  );

create policy "game_messages_insert_participants"
  on public.game_messages for insert
  to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.games g
      where g.id = game_messages.game_id
        and (g.host_id = auth.uid() or g.guest_id = auth.uid())
    )
  );

-- 4. RPC atômica: sorteio sincronizado (só sorteia quando os DOIS apertarem Sortear)
create or replace function public.request_game_roll(
  p_game_id uuid,
  p_trick_pool int[]
)
returns public.games
language plpgsql
security invoker
as $$
declare
  g public.games;
  v_uid uuid := auth.uid();
  v_is_host boolean;
  v_available int[];
  v_chosen int;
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

  if g.status <> 'active' then
    raise exception 'A partida não está ativa.';
  end if;

  -- Já existe manobra sorteada nesta rodada
  if g.current_trick_id is not null then
    return g;
  end if;

  v_is_host := (g.host_id = v_uid);
  if v_is_host then
    g.host_ready_to_roll := true;
  else
    g.guest_ready_to_roll := true;
  end if;

  -- Quando os dois estão prontos, sorteia uma única vez no servidor
  if g.host_ready_to_roll and g.guest_ready_to_roll then
    if p_trick_pool is null or array_length(p_trick_pool, 1) is null then
      raise exception 'Nenhuma manobra disponível nos filtros.';
    end if;

    select coalesce(array_agg(t), '{}'::int[]) into v_available
    from unnest(p_trick_pool) as t
    where not (t = any(g.used_trick_ids));

    -- Se todas as manobras do filtro já foram usadas, reinicia o pool
    if array_length(v_available, 1) is null then
      v_available := p_trick_pool;
      g.used_trick_ids := '{}'::int[];
    end if;

    v_chosen := v_available[1 + floor(random() * array_length(v_available, 1))::int];
    g.current_trick_id := v_chosen;
    g.used_trick_ids := array_append(g.used_trick_ids, v_chosen);
    g.host_ready_to_roll := false;
    g.guest_ready_to_roll := false;
    g.host_mark := null;
    g.guest_mark := null;
  end if;

  update public.games
  set
    host_ready_to_roll = g.host_ready_to_roll,
    guest_ready_to_roll = g.guest_ready_to_roll,
    current_trick_id = g.current_trick_id,
    used_trick_ids = g.used_trick_ids,
    host_mark = g.host_mark,
    guest_mark = g.guest_mark
  where id = g.id
  returning * into g;

  return g;
end;
$$;

-- 5. RPC atômica: marcação de rodada + empate/desempate automático
create or replace function public.submit_game_mark(
  p_game_id uuid,
  p_result text
)
returns public.games
language plpgsql
security invoker
as $$
declare
  g public.games;
  v_uid uuid := auth.uid();
  v_is_host boolean;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if p_result not in ('hit', 'miss') then
    raise exception 'Resultado inválido.';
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

  if g.status <> 'active' then
    raise exception 'A partida não está ativa.';
  end if;

  if g.current_trick_id is null then
    raise exception 'Nenhuma manobra sorteada nesta rodada.';
  end if;

  v_is_host := (g.host_id = v_uid);
  if v_is_host then
    if g.host_mark is not null then
      return g;
    end if;
    g.host_mark := p_result;
    if p_result = 'hit' and not (g.current_trick_id = any(g.host_landed_ids)) then
      g.host_landed_ids := array_append(g.host_landed_ids, g.current_trick_id);
    end if;
  else
    if g.guest_mark is not null then
      return g;
    end if;
    g.guest_mark := p_result;
    if p_result = 'hit' and not (g.current_trick_id = any(g.guest_landed_ids)) then
      g.guest_landed_ids := array_append(g.guest_landed_ids, g.current_trick_id);
    end if;
  end if;

  -- Se os dois já marcaram, resolve a rodada
  if g.host_mark is not null and g.guest_mark is not null then
    if g.tiebreak_round then
      -- Rodada extra de desempate: ambos já têm 5 letras.
      -- Se um errar sozinho, o outro vence; se ambos acertarem ou ambos errarem, segue desempate.
      if g.host_mark = 'hit' and g.guest_mark = 'miss' then
        g.status := 'finished';
        g.winner_id := g.host_id;
      elsif g.guest_mark = 'hit' and g.host_mark = 'miss' then
        g.status := 'finished';
        g.winner_id := g.guest_id;
      else
        g.round := g.round + 1;
        g.current_trick_id := null;
        g.host_mark := null;
        g.guest_mark := null;
        g.host_ready_to_roll := false;
        g.guest_ready_to_roll := false;
      end if;
    else
      if g.host_mark = 'miss' then
        g.host_letters := least(5, g.host_letters + 1);
      end if;
      if g.guest_mark = 'miss' then
        g.guest_letters := least(5, g.guest_letters + 1);
      end if;

      if g.host_letters >= 5 and g.guest_letters >= 5 then
        -- Empate de letras: os dois completaram S.K.A.T.E na mesma rodada -> desempate!
        g.tiebreak_round := true;
        g.round := g.round + 1;
        g.current_trick_id := null;
        g.host_mark := null;
        g.guest_mark := null;
        g.host_ready_to_roll := false;
        g.guest_ready_to_roll := false;
      elsif g.host_letters >= 5 then
        g.status := 'finished';
        g.winner_id := g.guest_id;
      elsif g.guest_letters >= 5 then
        g.status := 'finished';
        g.winner_id := g.host_id;
      else
        g.round := g.round + 1;
        g.current_trick_id := null;
        g.host_mark := null;
        g.guest_mark := null;
        g.host_ready_to_roll := false;
        g.guest_ready_to_roll := false;
      end if;
    end if;
  end if;

  update public.games
  set
    status = g.status,
    round = g.round,
    current_trick_id = g.current_trick_id,
    host_letters = g.host_letters,
    guest_letters = g.guest_letters,
    host_ready_to_roll = g.host_ready_to_roll,
    guest_ready_to_roll = g.guest_ready_to_roll,
    host_mark = g.host_mark,
    guest_mark = g.guest_mark,
    host_landed_ids = g.host_landed_ids,
    guest_landed_ids = g.guest_landed_ids,
    tiebreak_round = g.tiebreak_round,
    winner_id = g.winner_id
  where id = g.id
  returning * into g;

  return g;
end;
$$;

-- 6. Habilitar Realtime nas duas tabelas
alter publication supabase_realtime add table public.games;
alter publication supabase_realtime add table public.game_messages;

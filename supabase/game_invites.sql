-- ============================================================================
-- Skuffle: Convite por Link (Game of Skate Online + Batalha de Deck)
-- ============================================================================

create table if not exists public.game_invites (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  mode text not null check (mode in ('online_gos', 'deck_battle')),
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid null references public.profiles(id) on delete cascade,
  online_game_id uuid null references public.games(id) on delete cascade,
  deck_game_id uuid null references public.deck_games(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'expired', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  accepted_at timestamptz null,
  accepted_by uuid null references public.profiles(id) on delete set null
);

create index if not exists idx_game_invites_inviter_status
  on public.game_invites (inviter_id, status, created_at desc);

create index if not exists idx_game_invites_online_game
  on public.game_invites (online_game_id);

create index if not exists idx_game_invites_deck_game
  on public.game_invites (deck_game_id);

alter table public.game_invites enable row level security;

drop policy if exists "game_invites_select_participants" on public.game_invites;
create policy "game_invites_select_participants"
  on public.game_invites for select
  to authenticated
  using (
    auth.uid() = inviter_id
    or auth.uid() = invitee_id
    or auth.uid() = accepted_by
  );

-- 1. Cria ou reutiliza convite pendente para uma partida existente
create or replace function public.get_or_create_game_invite(
  p_mode text,
  p_game_id uuid
)
returns public.game_invites
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.game_invites;
  v_guest_id uuid;
  v_status text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_mode not in ('online_gos', 'deck_battle') then
    raise exception 'INVALID_MODE';
  end if;

  if p_mode = 'online_gos' then
    select guest_id, status into v_guest_id, v_status
    from public.games
    where id = p_game_id and host_id = v_uid;

    if not found or v_status <> 'waiting' then
      raise exception 'GAME_NOT_WAITING';
    end if;

    -- Garante validade de 24h na partida vinculada ao link
    update public.games
    set expires_at = greatest(expires_at, now() + interval '24 hours')
    where id = p_game_id;

    select * into v_invite
    from public.game_invites
    where mode = 'online_gos'
      and online_game_id = p_game_id
      and status = 'pending'
      and expires_at > now()
    order by created_at desc
    limit 1;

    if found then
      return v_invite;
    end if;

    insert into public.game_invites (
      mode, inviter_id, invitee_id, online_game_id, expires_at
    )
    values (
      'online_gos', v_uid, v_guest_id, p_game_id, now() + interval '24 hours'
    )
    returning * into v_invite;

    return v_invite;
  else
    select guest_id, status into v_guest_id, v_status
    from public.deck_games
    where id = p_game_id and host_id = v_uid;

    if not found or v_status <> 'waiting' then
      raise exception 'GAME_NOT_WAITING';
    end if;

    select * into v_invite
    from public.game_invites
    where mode = 'deck_battle'
      and deck_game_id = p_game_id
      and status = 'pending'
      and expires_at > now()
    order by created_at desc
    limit 1;

    if found then
      return v_invite;
    end if;

    insert into public.game_invites (
      mode, inviter_id, invitee_id, deck_game_id, expires_at
    )
    values (
      'deck_battle', v_uid, v_guest_id, p_game_id, now() + interval '24 hours'
    )
    returning * into v_invite;

    return v_invite;
  end if;
end;
$$;

-- 2. Leitura pública (inclusive deslogado) de um convite específico por token
create or replace function public.get_game_invite_by_token(p_token uuid)
returns table (
  id uuid,
  token uuid,
  mode text,
  status text,
  created_at timestamptz,
  expires_at timestamptz,
  accepted_at timestamptz,
  inviter_id uuid,
  inviter_username text,
  inviter_display_name text,
  inviter_avatar_url text,
  is_directed boolean,
  is_inviter boolean,
  is_for_me boolean,
  online_game_id uuid,
  deck_game_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.game_invites%rowtype;
  v_eff_status text;
  v_game_status text;
  v_prof record;
begin
  select * into v_inv
  from public.game_invites gi
  where gi.token = p_token;

  if not found then
    return;
  end if;

  v_eff_status := v_inv.status;

  if v_eff_status = 'pending' and now() > v_inv.expires_at then
    v_eff_status := 'expired';
  end if;

  if v_eff_status = 'pending' then
    if v_inv.mode = 'online_gos' and v_inv.online_game_id is not null then
      select og.status into v_game_status from public.games og where og.id = v_inv.online_game_id;
      if v_game_status in ('cancelled', 'declined') then
        v_eff_status := 'cancelled';
      elsif v_game_status = 'expired' then
        v_eff_status := 'expired';
      elsif v_game_status in ('setup', 'active', 'finished') then
        v_eff_status := 'accepted';
      end if;
    elsif v_inv.mode = 'deck_battle' and v_inv.deck_game_id is not null then
      select dg.status into v_game_status from public.deck_games dg where dg.id = v_inv.deck_game_id;
      if v_game_status in ('cancelled', 'declined') then
        v_eff_status := 'cancelled';
      elsif v_game_status in ('rps', 'active', 'finished') then
        v_eff_status := 'accepted';
      end if;
    end if;
  end if;

  select p.username, p.display_name, p.avatar_url
    into v_prof
  from public.profiles p
  where p.id = v_inv.inviter_id;

  return query select
    v_inv.id,
    v_inv.token,
    v_inv.mode,
    v_eff_status,
    v_inv.created_at,
    v_inv.expires_at,
    v_inv.accepted_at,
    v_inv.inviter_id,
    v_prof.username,
    v_prof.display_name,
    v_prof.avatar_url,
    (v_inv.invitee_id is not null),
    (v_uid is not null and v_uid = v_inv.inviter_id),
    (v_uid is not null and (v_inv.invitee_id is null or v_inv.invitee_id = v_uid)),
    v_inv.online_game_id,
    v_inv.deck_game_id;
end;
$$;

grant execute on function public.get_game_invite_by_token(uuid) to anon, authenticated;

-- 3. Aceitar convite por token (operação atômica: valida + cria amizade + entra na partida + marca aceito)
create or replace function public.accept_game_invite_by_token(p_token uuid)
returns table (
  mode text,
  game_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.game_invites%rowtype;
  v_my_deck_count int;
  v_inviter_deck_count int;
  v_game_id uuid;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_inv
  from public.game_invites gi
  where gi.token = p_token
  for update;

  if not found then
    raise exception 'INVITE_NOT_FOUND';
  end if;

  if v_inv.status = 'cancelled' then
    raise exception 'INVITE_CANCELLED';
  end if;
  if v_inv.status = 'accepted' then
    raise exception 'INVITE_ALREADY_ACCEPTED';
  end if;
  if v_inv.status = 'expired' or now() > v_inv.expires_at then
    update public.game_invites set status = 'expired' where id = v_inv.id;
    raise exception 'INVITE_EXPIRED';
  end if;
  if v_inv.inviter_id = v_uid then
    raise exception 'CANNOT_ACCEPT_OWN_INVITE';
  end if;
  if v_inv.invitee_id is not null and v_inv.invitee_id <> v_uid then
    raise exception 'INVITE_FOR_OTHER_USER';
  end if;

  if v_inv.mode = 'deck_battle' then
    select count(*)::int into v_my_deck_count
    from public.user_tricks
    where user_id = v_uid and landed = true and effective_pct > 0;

    if v_my_deck_count < 10 then
      raise exception 'MIN_10_TRICKS_REQUIRED:%', v_my_deck_count;
    end if;

    select count(*)::int into v_inviter_deck_count
    from public.user_tricks
    where user_id = v_inv.inviter_id and landed = true and effective_pct > 0;

    if v_inviter_deck_count < 10 then
      raise exception 'OPPONENT_MIN_10_TRICKS_REQUIRED';
    end if;
  end if;

  -- Cria/aceita amizade automaticamente se ainda não forem amigos aceitos
  if not exists (
    select 1 from public.friendships f
    where ((f.requester_id = v_inv.inviter_id and f.addressee_id = v_uid)
        or (f.requester_id = v_uid and f.addressee_id = v_inv.inviter_id))
      and f.status = 'accepted'
  ) then
    delete from public.friendships f
    where (f.requester_id = v_inv.inviter_id and f.addressee_id = v_uid)
       or (f.requester_id = v_uid and f.addressee_id = v_inv.inviter_id);

    insert into public.friendships (requester_id, addressee_id, status)
    values (v_inv.inviter_id, v_uid, 'accepted');
  end if;

  if v_inv.mode = 'online_gos' then
    v_game_id := v_inv.online_game_id;
    update public.games
    set guest_id = v_uid,
        status = 'setup',
        host_filters = coalesce(host_filters, filters),
        guest_filters = coalesce(guest_filters, filters),
        host_ready_to_start = false,
        guest_ready_to_start = false,
        expires_at = greatest(expires_at, now() + interval '24 hours')
    where id = v_game_id
      and status = 'waiting';

    if not found then
      raise exception 'GAME_NO_LONGER_WAITING';
    end if;
  else
    v_game_id := v_inv.deck_game_id;
    update public.deck_games
    set guest_id = v_uid,
        status = 'rps',
        turn_deadline_at = now() + interval '2 minutes'
    where id = v_game_id
      and status = 'waiting';

    if not found then
      raise exception 'GAME_NO_LONGER_WAITING';
    end if;
  end if;

  update public.game_invites
  set status = 'accepted',
      accepted_at = now(),
      accepted_by = v_uid
  where id = v_inv.id;

  return query select v_inv.mode, v_game_id;
end;
$$;

-- 4. Cancelar convite pendente (também cancela a partida associada)
create or replace function public.cancel_game_invite(p_token uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.game_invites%rowtype;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_inv
  from public.game_invites gi
  where gi.token = p_token
  for update;

  if not found or v_inv.inviter_id <> v_uid then
    raise exception 'NOT_INVITER';
  end if;
  if v_inv.status <> 'pending' then
    return;
  end if;

  update public.game_invites
  set status = 'cancelled'
  where id = v_inv.id;

  if v_inv.mode = 'online_gos' and v_inv.online_game_id is not null then
    update public.games
    set status = 'cancelled'
    where id = v_inv.online_game_id and status = 'waiting';
  elsif v_inv.mode = 'deck_battle' and v_inv.deck_game_id is not null then
    update public.deck_games
    set status = 'cancelled'
    where id = v_inv.deck_game_id and status = 'waiting';
  end if;
end;
$$;

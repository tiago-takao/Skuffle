-- ============================================================================
-- Skuffle: Identidade do Skatista + Validação Automática do Vídeo Único
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

-- 1. Campos de identidade e moderação em public.profiles
alter table public.profiles
  add column if not exists avatar_url text null,
  add column if not exists instagram_handle text null,
  add column if not exists other_social_url text null,
  add column if not exists fraud_removals_count int not null default 0,
  add column if not exists auto_approve_revoked boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'is_profile_complete'
  ) then
    alter table public.profiles
      add column is_profile_complete boolean
      generated always as (
        coalesce(trim(avatar_url), '') <> ''
        and coalesce(trim(instagram_handle), '') <> ''
      ) stored;
  end if;
end $$;

alter table public.profiles
  drop constraint if exists profiles_instagram_handle_check,
  add constraint profiles_instagram_handle_check
    check (
      instagram_handle is null
      or instagram_handle ~ '^[a-zA-Z0-9._]{1,30}$'
    );

alter table public.profiles
  drop constraint if exists profiles_other_social_url_check,
  add constraint profiles_other_social_url_check
    check (
      other_social_url is null
      or other_social_url ~* '^https?://.+'
    );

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
  ) then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_current_user_admin() then
      raise exception 'PROFILE_MODERATION_FIELDS_PROTECTED';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_moderation_fields on public.profiles;
create trigger trg_protect_profile_moderation_fields
  before update on public.profiles
  for each row
  execute function public.protect_profile_moderation_fields();

create or replace function public.is_profile_complete(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = p_user_id
      and is_profile_complete = true
  );
$$;

-- 2. Bucket de avatares no Supabase Storage
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "avatars_public_select" on storage.objects;
create policy "avatars_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_auth_insert" on storage.objects;
create policy "avatars_auth_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_auth_update" on storage.objects;
create policy "avatars_auth_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_auth_delete" on storage.objects;
create policy "avatars_auth_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Novos status em public.trick_videos + aprovação automática do vídeo único
alter table public.trick_videos
  drop constraint if exists trick_videos_status_check,
  add constraint trick_videos_status_check
    check (
      status in (
        'pending',
        'approved',
        'auto_approved',
        'reported',
        'suspended',
        'removed',
        'rejected'
      )
    );

-- Recalcula deck considerando apenas vídeos aprovados que estão valendo
-- (approved, auto_approved e reported continuam valendo; suspended, removed, pending e rejected não valem)
create or replace function public.recalculate_user_trick_deck(p_user_id uuid, p_trick_id int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_approved boolean := false;
  v_best_hits smallint := 0;
  v_best_url text := null;
  v_pct smallint := 0;
begin
  select
    exists(
      select 1
      from public.trick_videos
      where user_id = p_user_id
        and trick_id = p_trick_id
        and status in ('approved', 'auto_approved', 'reported')
    ),
    coalesce(
      (
        select max(consistency_hits)
        from public.trick_videos
        where user_id = p_user_id
          and trick_id = p_trick_id
          and video_type = 'consistency'
          and status in ('approved', 'reported')
      ),
      0
    ),
    (
      select video_url
      from public.trick_videos
      where user_id = p_user_id
        and trick_id = p_trick_id
        and status in ('approved', 'auto_approved', 'reported')
      order by
        case when video_type = 'consistency' then coalesce(consistency_hits, 0) * 10 else 10 end desc,
        created_at desc
      limit 1
    )
  into v_has_approved, v_best_hits, v_best_url;

  if v_has_approved then
    v_pct := greatest(10, (v_best_hits * 10)::smallint);
    insert into public.user_tricks (user_id, trick_id, landed, proof_url, proof_status, effective_pct)
    values (p_user_id, p_trick_id, true, v_best_url, 'verified', v_pct)
    on conflict (user_id, trick_id) do update
      set landed = true,
          proof_url = excluded.proof_url,
          proof_status = 'verified',
          effective_pct = excluded.effective_pct,
          updated_at = now();
  else
    delete from public.user_tricks
    where user_id = p_user_id
      and trick_id = p_trick_id
      and proof_status = 'verified';

    update public.user_tricks
    set effective_pct = 0
    where user_id = p_user_id
      and trick_id = p_trick_id;
  end if;
end;
$$;

-- Aprovação automática no envio de vídeo único (salvo se auto_approve_revoked = true)
create or replace function public.enforce_trick_video_submission_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_revoked boolean := false;
begin
  if (tg_op = 'INSERT') then
    select coalesce(auto_approve_revoked, false)
      into v_revoked
    from public.profiles
    where id = new.user_id;

    if new.video_type = 'proof' and not v_revoked then
      new.status := 'auto_approved';
      new.email_status := 'skipped';
    else
      new.status := 'pending';
      new.email_status := 'pending';
    end if;

    new.consistency_hits := null;
    new.rejection_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.email_error := null;
    return new;
  elsif (tg_op = 'UPDATE') then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_current_user_admin() then
      if (new.video_url is distinct from old.video_url or new.video_type is distinct from old.video_type) then
        select coalesce(auto_approve_revoked, false)
          into v_revoked
        from public.profiles
        where id = new.user_id;

        if new.video_type = 'proof' and not v_revoked then
          new.status := 'auto_approved';
          new.email_status := 'skipped';
        else
          new.status := 'pending';
          new.email_status := 'pending';
        end if;

        new.consistency_hits := null;
        new.rejection_reason := null;
        new.reviewed_by := null;
        new.reviewed_at := null;
        new.email_error := null;
      else
        new.status := old.status;
        new.consistency_hits := old.consistency_hits;
        new.rejection_reason := old.rejection_reason;
        new.reviewed_by := old.reviewed_by;
        new.reviewed_at := old.reviewed_at;
      end if;
    end if;
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_trick_video_submission_status on public.trick_videos;
create trigger trg_enforce_trick_video_submission_status
  before insert or update on public.trick_videos
  for each row
  execute function public.enforce_trick_video_submission_status();

-- RLS: vídeos públicos são approved, auto_approved e reported; demais só dono e admin
drop policy if exists "trick_videos_select_visible" on public.trick_videos;
create policy "trick_videos_select_visible"
  on public.trick_videos for select
  to anon, authenticated
  using (
    status in ('approved', 'auto_approved', 'reported')
    or auth.uid() = user_id
    or public.is_current_user_admin()
  );

-- 4. Denúncias em public.video_content_reports + suspensão automática com 3+ denúncias
alter table public.video_content_reports
  add column if not exists reason_code text null,
  add column if not exists details text null,
  add column if not exists resolved_at timestamptz null,
  add column if not exists resolution text null;

alter table public.video_content_reports
  drop constraint if exists video_content_reports_resolution_check,
  add constraint video_content_reports_resolution_check
    check (resolution is null or resolution in ('kept', 'removed', 'replaced'));

create unique index if not exists uq_video_content_reports_user_video
  on public.video_content_reports (reporter_id, video_id)
  where target_type = 'video' and video_id is not null and resolved_at is null;

drop policy if exists "video_content_reports_select_own" on public.video_content_reports;
drop policy if exists "video_content_reports_select_own_or_admin" on public.video_content_reports;
create policy "video_content_reports_select_own_or_admin"
  on public.video_content_reports for select
  to authenticated
  using (
    auth.uid() = reporter_id
    or public.is_current_user_admin()
  );

create or replace function public.enforce_content_report_daily_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_count int;
  v_video_owner uuid;
begin
  if new.target_type = 'video' and new.video_id is not null then
    select user_id into v_video_owner
    from public.trick_videos
    where id = new.video_id;

    if not found then
      raise exception 'VIDEO_NOT_FOUND';
    end if;
    if v_video_owner = new.reporter_id then
      raise exception 'CANNOT_REPORT_OWN_VIDEO';
    end if;
  end if;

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

create or replace function public.handle_video_report_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report_count int;
  v_status text;
begin
  if new.target_type <> 'video' or new.video_id is null then
    return new;
  end if;

  select count(distinct reporter_id)::int
    into v_report_count
  from public.video_content_reports
  where target_type = 'video'
    and video_id = new.video_id
    and resolved_at is null;

  select status into v_status
  from public.trick_videos
  where id = new.video_id
  for update;

  if v_report_count >= 3 and v_status in ('approved', 'auto_approved', 'reported') then
    update public.trick_videos
    set status = 'suspended'
    where id = new.video_id;
  elsif v_report_count >= 1 and v_status in ('approved', 'auto_approved') then
    update public.trick_videos
    set status = 'reported'
    where id = new.video_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_handle_video_report_insert on public.video_content_reports;
create trigger trg_handle_video_report_insert
  after insert on public.video_content_reports
  for each row
  execute function public.handle_video_report_insert();

-- Quando usuário troca o URL de um vídeo, denúncias antigas pendentes são encerradas como 'replaced'
create or replace function public.clear_reports_on_video_replace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.video_url is distinct from old.video_url then
    update public.video_content_reports
    set resolved_at = now(),
        resolution = 'replaced'
    where target_type = 'video'
      and video_id = new.id
      and resolved_at is null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_clear_reports_on_video_replace on public.trick_videos;
create trigger trg_clear_reports_on_video_replace
  after update on public.trick_videos
  for each row
  execute function public.clear_reports_on_video_replace();

-- RPC para denunciar vídeo e retornar contagem + se houve suspensão automática
create or replace function public.report_trick_video(
  p_video_id uuid,
  p_reason_code text,
  p_reason_text text,
  p_details text default null
)
returns table (
  report_count int,
  auto_suspended boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
  v_count int;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  insert into public.video_content_reports (
    reporter_id,
    target_type,
    video_id,
    reason_code,
    reason,
    details
  )
  values (
    v_uid,
    'video',
    p_video_id,
    nullif(trim(coalesce(p_reason_code, '')), ''),
    left(trim(p_reason_text), 500),
    nullif(left(trim(coalesce(p_details, '')), 300), '')
  );

  select count(distinct reporter_id)::int
    into v_count
  from public.video_content_reports
  where target_type = 'video'
    and video_id = p_video_id
    and resolved_at is null;

  select status into v_status
  from public.trick_videos
  where id = p_video_id;

  return query select v_count, (v_status = 'suspended');
end;
$$;

-- 5. RPC de admin para julgar denúncia (manter ou remover; 2 remoções por fraude revogam auto-aprovação)
create or replace function public.resolve_reported_video(
  p_video_id uuid,
  p_action text,
  p_reason text default null,
  p_is_fraud boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_video public.trick_videos%rowtype;
  v_clean_reason text;
  v_new_fraud_count int;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_action not in ('keep', 'remove') then
    raise exception 'INVALID_ACTION';
  end if;

  select * into v_video
  from public.trick_videos
  where id = p_video_id
  for update;

  if not found then
    raise exception 'VIDEO_NOT_FOUND';
  end if;

  if p_action = 'keep' then
    update public.trick_videos
    set status = case
          when v_video.video_type = 'consistency' and v_video.consistency_hits is not null then 'approved'
          else 'auto_approved'
        end,
        rejection_reason = null,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = p_video_id;

    update public.video_content_reports
    set resolved_at = now(),
        resolution = 'kept'
    where target_type = 'video'
      and video_id = p_video_id
      and resolved_at is null;
  else
    v_clean_reason := trim(coalesce(p_reason, ''));
    if char_length(v_clean_reason) = 0 then
      raise exception 'REJECTION_REASON_REQUIRED';
    end if;

    update public.trick_videos
    set status = 'removed',
        consistency_hits = null,
        rejection_reason = left(v_clean_reason, 300),
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = p_video_id;

    update public.video_content_reports
    set resolved_at = now(),
        resolution = 'removed'
    where target_type = 'video'
      and video_id = p_video_id
      and resolved_at is null;

    if coalesce(p_is_fraud, true) then
      update public.profiles
      set fraud_removals_count = fraud_removals_count + 1,
          auto_approve_revoked = (fraud_removals_count + 1 >= 2)
      where id = v_video.user_id
      returning fraud_removals_count into v_new_fraud_count;
    end if;
  end if;
end;
$$;

-- 6. Bloqueio de perfil incompleto para batalhar e entrar no ranking
create or replace function public.enforce_games_profile_complete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_profile_complete(new.host_id) then
    raise exception 'PROFILE_INCOMPLETE_TO_BATTLE';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_games_profile_complete on public.games;
create trigger trg_enforce_games_profile_complete
  before insert on public.games
  for each row
  execute function public.enforce_games_profile_complete();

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

  if not public.is_profile_complete(v_uid) then
    raise exception 'PROFILE_INCOMPLETE_TO_BATTLE';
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
  if not public.is_profile_complete(v_uid) then
    raise exception 'PROFILE_INCOMPLETE_TO_BATTLE';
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
    if not public.is_profile_complete(v_uid) then
      raise exception 'PROFILE_INCOMPLETE_TO_BATTLE';
    end if;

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

-- Atualiza accept_game_invite_by_token (se já existir) para exigir perfil completo
do $$
begin
  if exists (
    select 1 from pg_proc
    where proname = 'accept_game_invite_by_token'
      and pronamespace = 'public'::regnamespace
  ) then
    execute $fn$
      create or replace function public.accept_game_invite_by_token(p_token uuid)
      returns table (
        mode text,
        game_id uuid
      )
      language plpgsql
      security definer
      set search_path = public
      as $body$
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
        if not public.is_profile_complete(v_uid) then
          raise exception 'PROFILE_INCOMPLETE_TO_BATTLE';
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
      $body$;
    $fn$;
  end if;
end $$;

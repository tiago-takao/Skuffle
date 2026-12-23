-- ============================================================================
-- Skuffle: Game com Deck - Etapa 1 (Validação + Consistência + Porcentagem)
-- ============================================================================

-- 1. Flag de admin em public.profiles + proteção contra auto-promoção
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_admin = true
  );
$$;

create or replace function public.protect_profile_is_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.is_admin is distinct from old.is_admin) then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_current_user_admin() then
      raise exception 'ADMIN_FLAG_PROTECTED';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_is_admin on public.profiles;
create trigger trg_protect_profile_is_admin
  before update on public.profiles
  for each row
  execute function public.protect_profile_is_admin();

-- 2. Evolução de public.trick_videos (tipo, status, acertos, rejeição, revisão, email)
alter table public.trick_videos
  add column if not exists video_type text not null default 'proof',
  add column if not exists status text not null default 'pending',
  add column if not exists consistency_hits smallint null,
  add column if not exists rejection_reason text null,
  add column if not exists reviewed_by uuid null references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz null,
  add column if not exists email_status text not null default 'pending',
  add column if not exists email_error text null;

-- Migração: vídeos já existentes antes desta etapa entram como proof + approved (10%)
update public.trick_videos
set video_type = 'proof',
    status = 'approved',
    email_status = case when email_status = 'pending' then 'skipped' else email_status end
where reviewed_at is null
  and status = 'pending'
  and video_type = 'proof'
  and created_at < now();

-- Constraints idempotentes
alter table public.trick_videos
  drop constraint if exists trick_videos_video_type_check,
  add constraint trick_videos_video_type_check check (video_type in ('proof', 'consistency'));

alter table public.trick_videos
  drop constraint if exists trick_videos_status_check,
  add constraint trick_videos_status_check check (status in ('pending', 'approved', 'rejected'));

alter table public.trick_videos
  drop constraint if exists trick_videos_consistency_hits_check,
  add constraint trick_videos_consistency_hits_check check (consistency_hits is null or (consistency_hits between 0 and 10));

alter table public.trick_videos
  drop constraint if exists trick_videos_email_status_check,
  add constraint trick_videos_email_status_check check (email_status in ('pending', 'sent', 'failed', 'skipped'));

-- Remove unique antigo (user_id, trick_id) para permitir histórico de consistência
alter table public.trick_videos
  drop constraint if exists trick_videos_user_id_trick_id_key;

-- Garante no máximo 1 vídeo proof por (user_id, trick_id) e no máximo 1 consistência pendente
create unique index if not exists uq_trick_videos_proof_user_trick
  on public.trick_videos (user_id, trick_id)
  where video_type = 'proof';

create unique index if not exists uq_trick_videos_pending_consistency_user_trick
  on public.trick_videos (user_id, trick_id)
  where video_type = 'consistency' and status = 'pending';

create index if not exists idx_trick_videos_status_created
  on public.trick_videos (status, created_at asc);

-- 3. Porcentagem vigente em user_tricks derivada no backend
alter table public.user_tricks
  add column if not exists effective_pct smallint not null default 0;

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
        and status = 'approved'
    ),
    coalesce(
      (
        select max(consistency_hits)
        from public.trick_videos
        where user_id = p_user_id
          and trick_id = p_trick_id
          and video_type = 'consistency'
          and status = 'approved'
      ),
      0
    ),
    (
      select video_url
      from public.trick_videos
      where user_id = p_user_id
        and trick_id = p_trick_id
        and status = 'approved'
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
    -- Sem vídeo aprovado: se era verificado antes, desmarca; se era marcação antiga sem link, preserva com effective_pct = 0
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

-- Atualiza trigger de sync em trick_videos
create or replace function public.sync_user_tricks_from_video()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'DELETE') then
    perform public.recalculate_user_trick_deck(old.user_id, old.trick_id);
    return old;
  else
    perform public.recalculate_user_trick_deck(new.user_id, new.trick_id);
    return new;
  end if;
end;
$$;

drop trigger if exists trg_sync_user_tricks_from_video on public.trick_videos;
create trigger trg_sync_user_tricks_from_video
  after insert or update or delete on public.trick_videos
  for each row
  execute function public.sync_user_tricks_from_video();

-- Força novos/editados vídeos por não-admins a entrarem sempre como pending
create or replace function public.enforce_trick_video_submission_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    new.status := 'pending';
    new.consistency_hits := null;
    new.rejection_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.email_status := 'pending';
    new.email_error := null;
    return new;
  elsif (tg_op = 'UPDATE') then
    if current_user not in ('postgres', 'supabase_admin', 'service_role')
       and not public.is_current_user_admin() then
      if (new.video_url is distinct from old.video_url or new.video_type is distinct from old.video_type) then
        new.status := 'pending';
        new.consistency_hits := null;
        new.rejection_reason := null;
        new.reviewed_by := null;
        new.reviewed_at := null;
        new.email_status := 'pending';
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

-- Backfill de porcentagem para todos os vídeos já aprovados
do $$
declare
  rec record;
begin
  for rec in
    select distinct user_id, trick_id
    from public.trick_videos
    where status = 'approved'
  loop
    perform public.recalculate_user_trick_deck(rec.user_id, rec.trick_id);
  end loop;
end;
$$;

-- 4. RLS atualizado em trick_videos (aprovados são públicos; pendente/rejeitado só dono e admin)
drop policy if exists "trick_videos_select_all" on public.trick_videos;
drop policy if exists "trick_videos_select_visible" on public.trick_videos;
create policy "trick_videos_select_visible"
  on public.trick_videos for select
  to anon, authenticated
  using (
    status = 'approved'
    or auth.uid() = user_id
    or public.is_current_user_admin()
  );

-- 5. RPC exclusivo de admin para aprovar ou rejeitar vídeo
create or replace function public.review_trick_video(
  p_video_id uuid,
  p_decision text,
  p_hits smallint default null,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_video public.trick_videos%rowtype;
  v_clean_reason text;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'INVALID_DECISION';
  end if;

  select * into v_video
  from public.trick_videos
  where id = p_video_id;

  if not found then
    raise exception 'VIDEO_NOT_FOUND';
  end if;

  if p_decision = 'approved' then
    if v_video.video_type = 'consistency' then
      if p_hits is null or p_hits < 0 or p_hits > 10 then
        raise exception 'INVALID_CONSISTENCY_HITS';
      end if;
    end if;

    update public.trick_videos
    set status = 'approved',
        consistency_hits = case when v_video.video_type = 'consistency' then p_hits else null end,
        rejection_reason = null,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = p_video_id;
  else
    v_clean_reason := trim(coalesce(p_reason, ''));
    if char_length(v_clean_reason) = 0 then
      raise exception 'REJECTION_REASON_REQUIRED';
    end if;

    update public.trick_videos
    set status = 'rejected',
        consistency_hits = null,
        rejection_reason = left(v_clean_reason, 300),
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = p_video_id;
  end if;
end;
$$;

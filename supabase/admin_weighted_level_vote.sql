-- ============================================================================
-- Skuffle: Voto do Admin (is_admin = true) vale peso 5 na votação de nível
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

-- 1. Marca se há voto de admin na contagem agregada e no override
alter table public.trick_level_vote_counts
  add column if not exists has_admin_vote boolean not null default false;

alter table public.trick_level_overrides
  add column if not exists has_admin_vote boolean not null default false;

-- 2. Atualiza recalculate_trick_level para aplicar peso 5 ao voto de is_admin = true
create or replace function public.recalculate_trick_level(p_trick_id int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base_level smallint;
  v_current_level smallint;
  v_current_votes int := 0;
  v_current_has_admin boolean := false;
  v_best_level smallint;
  v_best_votes int := 0;
  v_best_has_admin boolean := false;
  v_new_level smallint;
  v_new_winning_votes int := 0;
  v_new_has_admin boolean := false;
begin
  select base_level
    into v_base_level
  from public.trick_catalog_levels
  where trick_id = p_trick_id;

  if v_base_level is null then
    return;
  end if;

  select effective_level
    into v_current_level
  from public.trick_level_overrides
  where trick_id = p_trick_id;

  if v_current_level is null then
    v_current_level := v_base_level;
  end if;

  -- Atualiza contagens agregadas da manobra com peso 5 para admin e 1 para comum
  delete from public.trick_level_vote_counts
  where trick_id = p_trick_id;

  insert into public.trick_level_vote_counts (
    trick_id, voted_level, vote_count, has_admin_vote
  )
  select
    p_trick_id,
    v.voted_level,
    sum(case when coalesce(p.is_admin, false) then 5 else 1 end)::int,
    bool_or(coalesce(p.is_admin, false))
  from public.trick_level_votes v
  join public.profiles p on p.id = v.user_id
  where v.trick_id = p_trick_id
  group by v.voted_level;

  -- Votos atuais do nível vigente
  select coalesce(vote_count, 0), coalesce(has_admin_vote, false)
    into v_current_votes, v_current_has_admin
  from public.trick_level_vote_counts
  where trick_id = p_trick_id
    and voted_level = v_current_level;

  v_current_votes := coalesce(v_current_votes, 0);
  v_current_has_admin := coalesce(v_current_has_admin, false);

  -- Melhor candidato diferente do nível vigente
  select voted_level, vote_count, has_admin_vote
    into v_best_level, v_best_votes, v_best_has_admin
  from public.trick_level_vote_counts
  where trick_id = p_trick_id
    and voted_level <> v_current_level
  order by vote_count desc, has_admin_vote desc, voted_level asc
  limit 1;

  v_best_votes := coalesce(v_best_votes, 0);
  v_best_has_admin := coalesce(v_best_has_admin, false);

  if v_best_level is not null and v_best_votes >= 5 and v_best_votes > v_current_votes then
    v_new_level := v_best_level;
    v_new_winning_votes := v_best_votes;
    v_new_has_admin := v_best_has_admin;
  elsif v_current_level <> v_base_level and v_current_votes < 5 then
    -- Se o nível vigente perdeu sustentação mínima (ex.: admin retirou/trocou o voto), volta ao catálogo
    v_new_level := v_base_level;
    select coalesce(vote_count, 0), coalesce(has_admin_vote, false)
      into v_new_winning_votes, v_new_has_admin
    from public.trick_level_vote_counts
    where trick_id = p_trick_id
      and voted_level = v_base_level;
  else
    v_new_level := v_current_level;
    v_new_winning_votes := v_current_votes;
    v_new_has_admin := v_current_has_admin;
  end if;

  if v_new_level = v_base_level then
    delete from public.trick_level_overrides
    where trick_id = p_trick_id;
  else
    insert into public.trick_level_overrides (
      trick_id, original_level, effective_level, winning_votes, has_admin_vote, updated_at
    )
    values (
      p_trick_id, v_base_level, v_new_level, v_new_winning_votes, coalesce(v_new_has_admin, false), now()
    )
    on conflict (trick_id) do update
      set original_level = excluded.original_level,
          effective_level = excluded.effective_level,
          winning_votes = excluded.winning_votes,
          has_admin_vote = excluded.has_admin_vote,
          updated_at = now();
  end if;
end;
$$;

-- 3. Recalcula todas as manobras que já possuem votos
do $$
declare
  rec record;
begin
  for rec in
    select distinct trick_id
    from public.trick_level_votes
  loop
    perform public.recalculate_trick_level(rec.trick_id);
  end loop;
end;
$$;

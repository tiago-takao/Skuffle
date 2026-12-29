-- ============================================================================
-- Skuffle: Migração e remoção das 4 manobras duplicadas do catálogo
-- Pares:
--   433 -> 113  (Fakie Bs Anti Bigspin)
--   436 -> 1081 (Fakie Varial Flip Anti Casper Flip)
--   462 -> 712  (Nollie Late Bs Shove It)
--   476 -> 773  (Nollie Bs 360 Heelflip)
-- ============================================================================

do $$
declare
  pair record;
  v_row record;
  v_keep_exists boolean;
begin
  for pair in
    select * from (values
      (433, 113),
      (436, 1081),
      (462, 712),
      (476, 773)
    ) as t(old_id, keep_id)
  loop
    -- 1. user_tricks: se o usuário tiver os dois, mantém o melhor (maior effective_pct / verified)
    for v_row in
      select * from public.user_tricks where trick_id = pair.old_id
    loop
      select exists(
        select 1 from public.user_tricks
        where user_id = v_row.user_id and trick_id = pair.keep_id
      ) into v_keep_exists;

      if v_keep_exists then
        update public.user_tricks k
        set landed = (k.landed or v_row.landed),
            effective_pct = greatest(coalesce(k.effective_pct, 0), coalesce(v_row.effective_pct, 0)),
            proof_status = case
              when k.proof_status = 'verified' or v_row.proof_status = 'verified' then 'verified'
              else coalesce(k.proof_status, v_row.proof_status)
            end,
            proof_url = coalesce(k.proof_url, v_row.proof_url)
        where k.user_id = v_row.user_id and k.trick_id = pair.keep_id;

        delete from public.user_tricks
        where user_id = v_row.user_id and trick_id = pair.old_id;
      else
        update public.user_tricks
        set trick_id = pair.keep_id
        where user_id = v_row.user_id and trick_id = pair.old_id;
      end if;
    end loop;

    -- 2. trick_videos: evita conflito de unique em proof ou pending consistency
    for v_row in
      select * from public.trick_videos where trick_id = pair.old_id
    loop
      if v_row.video_type = 'proof' then
        if exists(
          select 1 from public.trick_videos
          where user_id = v_row.user_id and trick_id = pair.keep_id and video_type = 'proof'
        ) then
          -- Mantém o aprovado se o antigo for aprovado e o mantido não for
          if v_row.status = 'approved' then
            delete from public.trick_videos
            where user_id = v_row.user_id and trick_id = pair.keep_id and video_type = 'proof' and status <> 'approved';
          end if;
          if not exists(
            select 1 from public.trick_videos
            where user_id = v_row.user_id and trick_id = pair.keep_id and video_type = 'proof'
          ) then
            update public.trick_videos set trick_id = pair.keep_id where id = v_row.id;
          else
            delete from public.trick_videos where id = v_row.id;
          end if;
        else
          update public.trick_videos set trick_id = pair.keep_id where id = v_row.id;
        end if;
      elsif v_row.video_type = 'consistency' and v_row.status = 'pending' then
        if exists(
          select 1 from public.trick_videos
          where user_id = v_row.user_id and trick_id = pair.keep_id and video_type = 'consistency' and status = 'pending'
        ) then
          delete from public.trick_videos where id = v_row.id;
        else
          update public.trick_videos set trick_id = pair.keep_id where id = v_row.id;
        end if;
      else
        update public.trick_videos set trick_id = pair.keep_id where id = v_row.id;
      end if;
    end loop;

    -- 3. trick_level_votes: evita conflito de PK (trick_id, user_id)
    for v_row in
      select * from public.trick_level_votes where trick_id = pair.old_id
    loop
      if exists(
        select 1 from public.trick_level_votes
        where user_id = v_row.user_id and trick_id = pair.keep_id
      ) then
        delete from public.trick_level_votes
        where user_id = v_row.user_id and trick_id = pair.old_id;
      else
        update public.trick_level_votes
        set trick_id = pair.keep_id
        where user_id = v_row.user_id and trick_id = pair.old_id;
      end if;
    end loop;

    -- 4. description_reports, deck_game_turns, deck_games
    update public.description_reports set trick_id = pair.keep_id where trick_id = pair.old_id;
    update public.deck_game_turns set trick_id = pair.keep_id where trick_id = pair.old_id;
    update public.deck_games set current_trick_id = pair.keep_id where current_trick_id = pair.old_id;

    -- 5. Remove id antigo de trick_catalog_levels (cascata limpa contagens/overrides órfãos)
    delete from public.trick_catalog_levels where trick_id = pair.old_id;
  end loop;
end;
$$;

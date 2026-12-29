-- ============================================================================
-- Skuffle: Chat em tempo real na Batalha de Deck (1x1)
-- Script idempotente: pode ser executado mais de uma vez com segurança.
-- ============================================================================

create table if not exists public.deck_game_messages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.deck_games(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0 and char_length(body) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_deck_game_messages_game_created
  on public.deck_game_messages (game_id, created_at);

alter table public.deck_game_messages enable row level security;

drop policy if exists "deck_game_messages_select_participants" on public.deck_game_messages;
create policy "deck_game_messages_select_participants"
  on public.deck_game_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.deck_games g
      where g.id = deck_game_messages.game_id
        and (g.host_id = auth.uid() or g.guest_id = auth.uid())
    )
  );

drop policy if exists "deck_game_messages_insert_participants" on public.deck_game_messages;
create policy "deck_game_messages_insert_participants"
  on public.deck_game_messages for insert
  to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.deck_games g
      where g.id = deck_game_messages.game_id
        and (g.host_id = auth.uid() or g.guest_id = auth.uid())
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'deck_game_messages'
  ) then
    alter publication supabase_realtime add table public.deck_game_messages;
  end if;
exception
  when undefined_object then
    null;
end $$;

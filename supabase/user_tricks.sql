-- Tabela public.user_tricks (Meu Deck - Fase 1)
create table if not exists public.user_tricks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  trick_id int not null,
  landed boolean not null default true,
  proof_url text null,
  proof_status text null check (proof_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, trick_id)
);

-- Atualiza updated_at automaticamente
create or replace function public.set_user_tricks_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_user_tricks_updated_at on public.user_tricks;
create trigger trg_user_tricks_updated_at
  before update on public.user_tricks
  for each row
  execute function public.set_user_tricks_updated_at();

-- Row Level Security (RLS)
alter table public.user_tricks enable row level security;

-- SELECT: próprio usuário OU amigo aceito (em qualquer direção)
create policy "user_tricks_select_own_or_friends"
  on public.user_tricks for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = auth.uid() and f.addressee_id = user_tricks.user_id)
          or (f.addressee_id = auth.uid() and f.requester_id = user_tricks.user_id)
        )
    )
  );

-- INSERT / UPDATE / DELETE: somente o próprio usuário
create policy "user_tricks_insert_own"
  on public.user_tricks for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_tricks_update_own"
  on public.user_tricks for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_tricks_delete_own"
  on public.user_tricks for delete
  to authenticated
  using (auth.uid() = user_id);

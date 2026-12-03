-- VANTA arena leaderboard. Old ORANGE public tables were retired during the project conversion.
create table if not exists public.vanta_leaderboard (
  id uuid primary key default gen_random_uuid(),
  callsign text not null check (char_length(callsign) between 1 and 16),
  score integer not null default 0 check (score between 0 and 1000000),
  kills integer not null default 0 check (kills between 0 and 100000),
  wins integer not null default 0 check (wins between 0 and 100000),
  updated_at timestamptz not null default now()
);
create index if not exists vanta_leaderboard_score_idx on public.vanta_leaderboard (score desc, updated_at desc);
alter table public.vanta_leaderboard enable row level security;
drop policy if exists "VANTA leaderboard is readable" on public.vanta_leaderboard;
drop policy if exists "VANTA scores can be submitted" on public.vanta_leaderboard;
create policy "VANTA leaderboard is readable" on public.vanta_leaderboard
  for select to anon, authenticated using (true);
create policy "VANTA scores can be submitted" on public.vanta_leaderboard
  for insert to anon, authenticated
  with check (char_length(callsign) between 1 and 16 and score between 0 and 1000000 and kills between 0 and 100000 and wins between 0 and 100000);
grant usage on schema public to anon, authenticated;
grant select, insert on public.vanta_leaderboard to anon, authenticated;

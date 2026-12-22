-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0011: Magic Touch Pack
--   - love_pulses ("Thinking of You" live pulse counter & history)
--   - sleep_status (Virtual Goodnight Lamp: awake / sleepy / asleep)
--   - time_capsules (Sealed letters unlocked on a future date)
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

-- 1. Thinking-of-You Pulses
create table if not exists public.love_pulses (
  id uuid primary key default gen_random_uuid(),
  from_person text not null check (from_person in ('vinay', 'ririn')),
  to_person text not null check (to_person in ('vinay', 'ririn')),
  message text not null default '' check (char_length(message) <= 120),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_love_pulses_created_at
  on public.love_pulses (created_at desc);
create index if not exists idx_love_pulses_created_by
  on public.love_pulses (created_by);

alter table public.love_pulses enable row level security;

drop policy if exists "Couple members can read love_pulses" on public.love_pulses;
drop policy if exists "Couple members can insert love_pulses" on public.love_pulses;
drop policy if exists "Couple members can delete love_pulses" on public.love_pulses;

create policy "Couple members can read love_pulses"
  on public.love_pulses for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert love_pulses"
  on public.love_pulses for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can delete love_pulses"
  on public.love_pulses for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.love_pulses from anon;
grant select, insert, delete on table public.love_pulses to authenticated;

-- 2. Virtual Goodnight Lamp (Sleep Status Sync)
create table if not exists public.sleep_status (
  person_key text primary key check (person_key in ('vinay', 'ririn')),
  state text not null default 'awake' check (state in ('awake', 'sleepy', 'asleep')),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

alter table public.sleep_status enable row level security;

drop policy if exists "Couple members can read sleep_status" on public.sleep_status;
drop policy if exists "Couple members can insert sleep_status" on public.sleep_status;
drop policy if exists "Couple members can update sleep_status" on public.sleep_status;

create policy "Couple members can read sleep_status"
  on public.sleep_status for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert sleep_status"
  on public.sleep_status for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update sleep_status"
  on public.sleep_status for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());

revoke all on table public.sleep_status from anon;
grant select, insert, update on table public.sleep_status to authenticated;

insert into public.sleep_status (person_key, state)
values
  ('vinay', 'awake'),
  ('ririn', 'awake')
on conflict (person_key) do nothing;

-- 3. Time Capsule Letters (Locked until unlock_date)
create table if not exists public.time_capsules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 140),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  unlock_date date not null,
  seal_emoji text not null default '💌' check (char_length(seal_emoji) <= 16),
  from_person text not null check (from_person in ('vinay', 'ririn')),
  to_person text not null check (to_person in ('vinay', 'ririn')),
  opened_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_time_capsules_unlock_date
  on public.time_capsules (unlock_date asc, created_at desc);
create index if not exists idx_time_capsules_created_by
  on public.time_capsules (created_by);

alter table public.time_capsules enable row level security;

drop policy if exists "Couple members can read time_capsules" on public.time_capsules;
drop policy if exists "Couple members can insert time_capsules" on public.time_capsules;
drop policy if exists "Couple members can update time_capsules" on public.time_capsules;
drop policy if exists "Couple members can delete time_capsules" on public.time_capsules;

create policy "Couple members can read time_capsules"
  on public.time_capsules for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert time_capsules"
  on public.time_capsules for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update time_capsules"
  on public.time_capsules for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete time_capsules"
  on public.time_capsules for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.time_capsules from anon;
grant select, insert, update, delete on table public.time_capsules to authenticated;

-- Idempotent sealed starter letter for 1st Online Wedding Anniversary (16 Nov 2027)
insert into public.time_capsules (title, body, unlock_date, seal_emoji, from_person, to_person)
select
  'For Our 1st Anniversary, Wifey 💛',
  E'Happy 1st online wedding anniversary, sayang.\n\nIf you are reading this a year after 16 Nov 2026, thank you for walking slowly, honestly, and patiently beside me. I never wanted promises to carry all the weight — I wanted time, small daily care, and quiet safety to prove how serious I am about you.\n\nI love you always and forever, istriku. 🥹❤️\n— Suamimu, Vinay',
  '2027-11-16'::date,
  '💍',
  'vinay',
  'ririn'
where not exists (
  select 1 from public.time_capsules where title = 'For Our 1st Anniversary, Wifey 💛'
);

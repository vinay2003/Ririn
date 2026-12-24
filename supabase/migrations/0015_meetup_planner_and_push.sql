-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0015: "When We Finally Meet" Planner, Shared Savings Jar & Web Push
-- Additive/idempotent — preserves all existing rows, tables, and columns.
-- =============================================================================

-- 1. Meetup Checklist Steps
create table if not exists public.meetup_steps (
  id uuid primary key default gen_random_uuid(),
  phase text not null default 'prep'
    check (phase in ('prep', 'travel', 'first_day', 'dream')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  note text not null default '' check (char_length(note) <= 400),
  emoji text not null default '💛' check (char_length(emoji) <= 16),
  is_done boolean not null default false,
  target_date date,
  sort_order integer not null default 0,
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_meetup_steps_phase_order
  on public.meetup_steps (phase, sort_order asc, created_at asc);
create index if not exists idx_meetup_steps_created_by
  on public.meetup_steps (created_by);

alter table public.meetup_steps enable row level security;

drop policy if exists "Couple members can read meetup_steps" on public.meetup_steps;
drop policy if exists "Couple members can insert meetup_steps" on public.meetup_steps;
drop policy if exists "Couple members can update meetup_steps" on public.meetup_steps;
drop policy if exists "Couple members can delete meetup_steps" on public.meetup_steps;

create policy "Couple members can read meetup_steps"
  on public.meetup_steps for select to authenticated
  using ((select public.is_couple_member()));
create policy "Couple members can insert meetup_steps"
  on public.meetup_steps for insert to authenticated
  with check ((select public.is_couple_member()));
create policy "Couple members can update meetup_steps"
  on public.meetup_steps for update to authenticated
  using ((select public.is_couple_member()))
  with check ((select public.is_couple_member()));
create policy "Couple members can delete meetup_steps"
  on public.meetup_steps for delete to authenticated
  using ((select public.is_couple_member()));

revoke all on table public.meetup_steps from anon;
grant select, insert, update, delete on table public.meetup_steps to authenticated;

insert into public.meetup_steps (phase, title, note, emoji, sort_order, author_key)
select v.phase, v.title, v.note, v.emoji, v.sort_order, v.author_key
from (values
  ('prep', 'Passports & Travel Documents Ready', 'Check expiry dates calmly ahead of time — zero last-minute stress.', '🛂', 1, 'vinay'),
  ('prep', 'Pick Our First Meetup Window', 'Choose calm days that work well for your children, home, and schedules.', '📅', 2, 'vinay'),
  ('travel', 'Book Flight Tickets & Cozy Stay', 'Save flight details and airport pickup plan safely together.', '✈️', 3, 'vinay'),
  ('first_day', 'Our Very First Airport Hug', 'No rush, no cameras needed at first — just a long warm hug.', '🫂', 4, 'vinay'),
  ('first_day', 'Secret Beach Sunset Walk', 'Quiet ocean breeze, warm smiles, and watching the golden sky together.', '🌅', 5, 'vinay'),
  ('first_day', 'Cinema Movie Date Side by Side', 'Popcorn, holding hands, no phone screens needed this time!', '🎬', 6, 'vinay'),
  ('dream', 'Rings & Honest Celebration', 'Standing openly beside each other with gratitude and calm.', '💍', 7, 'vinay'),
  ('dream', 'Halal Ramen Night in Tokyo', 'Walking through Kyoto & Tokyo streets together someday.', '🍜', 8, 'vinay')
) as v(phase, title, note, emoji, sort_order, author_key)
where not exists (
  select 1 from public.meetup_steps m where m.title = v.title
);

-- 2. Shared Manual Savings Jars (zero bank info — purely a visual goal tracker!)
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  emoji text not null default '🫙' check (char_length(emoji) <= 16),
  currency text not null default 'INR' check (currency in ('INR', 'IDR', 'USD', 'JPY')),
  target_amount numeric(14,2) not null check (target_amount > 0),
  saved_amount numeric(14,2) not null default 0 check (saved_amount >= 0),
  note text not null default '' check (char_length(note) <= 300),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_savings_goals_created_by
  on public.savings_goals (created_by);

alter table public.savings_goals enable row level security;

drop policy if exists "Couple members can read savings_goals" on public.savings_goals;
drop policy if exists "Couple members can insert savings_goals" on public.savings_goals;
drop policy if exists "Couple members can update savings_goals" on public.savings_goals;
drop policy if exists "Couple members can delete savings_goals" on public.savings_goals;

create policy "Couple members can read savings_goals"
  on public.savings_goals for select to authenticated
  using ((select public.is_couple_member()));
create policy "Couple members can insert savings_goals"
  on public.savings_goals for insert to authenticated
  with check ((select public.is_couple_member()));
create policy "Couple members can update savings_goals"
  on public.savings_goals for update to authenticated
  using ((select public.is_couple_member()))
  with check ((select public.is_couple_member()));
create policy "Couple members can delete savings_goals"
  on public.savings_goals for delete to authenticated
  using ((select public.is_couple_member()));

revoke all on table public.savings_goals from anon;
grant select, insert, update, delete on table public.savings_goals to authenticated;

insert into public.savings_goals (title, emoji, currency, target_amount, saved_amount, note, author_key)
select v.title, v.emoji, v.currency, v.target_amount, v.saved_amount, v.note, v.author_key
from (values
  ('First Meetup Flights & Stay', '✈️', 'INR', 80000, 0, 'Step by step — every little saving brings our first hug closer 💛', 'vinay'),
  ('Japan Dream Trip Fund', '🌸', 'JPY', 350000, 0, 'Tokyo ramen, Kyoto streets & Nara deer someday!', 'vinay')
) as v(title, emoji, currency, target_amount, saved_amount, note, author_key)
where not exists (
  select 1 from public.savings_goals s where s.title = v.title
);

-- 3. Web Push Subscriptions (strictly owner-scoped writes; couple server reads via RLS)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  person_key text not null check (person_key in ('vinay', 'ririn')),
  endpoint text not null unique check (char_length(endpoint) between 10 and 2000),
  p256dh text not null check (char_length(p256dh) between 10 and 500),
  auth text not null check (char_length(auth) between 8 and 200),
  user_agent text not null default '' check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user_id
  on public.push_subscriptions (user_id);
create index if not exists idx_push_subscriptions_person_key
  on public.push_subscriptions (person_key);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Couple members can read push_subscriptions" on public.push_subscriptions;
drop policy if exists "Users can insert own push_subscriptions" on public.push_subscriptions;
drop policy if exists "Users can update own push_subscriptions" on public.push_subscriptions;
drop policy if exists "Users can delete own push_subscriptions" on public.push_subscriptions;

create policy "Couple members can read push_subscriptions"
  on public.push_subscriptions for select to authenticated
  using ((select public.is_couple_member()));
create policy "Users can insert own push_subscriptions"
  on public.push_subscriptions for insert to authenticated
  with check ((select public.is_couple_member()) and user_id = (select auth.uid()));
create policy "Users can update own push_subscriptions"
  on public.push_subscriptions for update to authenticated
  using ((select public.is_couple_member()) and user_id = (select auth.uid()))
  with check ((select public.is_couple_member()) and user_id = (select auth.uid()));
create policy "Users can delete own push_subscriptions"
  on public.push_subscriptions for delete to authenticated
  using ((select public.is_couple_member()) and user_id = (select auth.uid()));

revoke all on table public.push_subscriptions from anon;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

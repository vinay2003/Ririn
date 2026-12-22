-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0010: Treats Pro, Love Coupons, Shared Watchlist, Voice Letters,
-- Countdowns & Gentle Mood Check-ins
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

-- 1. Additive columns on treat_orders
alter table public.treat_orders
  add column if not exists amount_label text not null default '' check (char_length(amount_label) <= 40),
  add column if not exists reply_note text not null default '' check (char_length(reply_note) <= 500),
  add column if not exists reply_emoji text not null default '' check (char_length(reply_emoji) <= 16),
  add column if not exists replied_at timestamptz,
  add column if not exists gallery_photo_id uuid references public.photos(id) on delete set null;

create index if not exists idx_treat_orders_gallery_photo_id
  on public.treat_orders (gallery_photo_id);

-- 2. Love Coupons / Treat Vouchers Wallet
create table if not exists public.love_coupons (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 400),
  emoji text not null default '🎟️' check (char_length(emoji) <= 16),
  from_person text not null check (from_person in ('vinay', 'ririn')),
  to_person text not null check (to_person in ('vinay', 'ririn')),
  status text not null default 'available'
    check (status in ('available', 'redeemed', 'completed')),
  redeem_note text not null default '' check (char_length(redeem_note) <= 300),
  redeemed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_love_coupons_created_at
  on public.love_coupons (created_at desc);
create index if not exists idx_love_coupons_created_by
  on public.love_coupons (created_by);

alter table public.love_coupons enable row level security;

drop policy if exists "Couple members can read love_coupons" on public.love_coupons;
drop policy if exists "Couple members can insert love_coupons" on public.love_coupons;
drop policy if exists "Couple members can update love_coupons" on public.love_coupons;
drop policy if exists "Couple members can delete love_coupons" on public.love_coupons;

create policy "Couple members can read love_coupons"
  on public.love_coupons for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert love_coupons"
  on public.love_coupons for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update love_coupons"
  on public.love_coupons for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete love_coupons"
  on public.love_coupons for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.love_coupons from anon;
grant select, insert, update, delete on table public.love_coupons to authenticated;

-- Idempotent starter Love Coupons
insert into public.love_coupons (title, description, emoji, from_person, to_person)
select v.title, v.description, v.emoji, v.from_person, v.to_person
from (values
  ('1 Free GrabFood / GoFood Treat', 'Order anything you are craving tonight — completely on me, sayang.', '🍜', 'vinay', 'ririn'),
  ('Late-Night Dessert / Boba Pass', 'Sweet drink or cake whenever your day feels heavy.', '🧋', 'vinay', 'ririn'),
  ('Tonight''s Movie — Your Pick', 'Zero vetoes! You choose the movie, anime, or K-drama.', '🎬', 'vinay', 'ririn'),
  ('No-Coding Quiet Call Night', 'Laptop completely closed — 100% calm listening & soft talks.', '🌙', 'vinay', 'ririn'),
  ('15-Min Shoulder Massage Voucher', 'Redeemable immediately when we finally hug in person!', '💆', 'vinay', 'ririn'),
  ('Surprise Chai / Snack Order', 'A tiny cozy surprise whenever you miss your wifey.', '☕', 'ririn', 'vinay')
) as v(title, description, emoji, from_person, to_person)
where not exists (
  select 1 from public.love_coupons c where c.title = v.title
);

-- 3. Shared Movie / Anime / K-Drama Watchlist
create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 140),
  media_type text not null default 'movie'
    check (media_type in ('movie', 'anime', 'kdrama', 'series')),
  platform text not null default '' check (char_length(platform) <= 60),
  status text not null default 'to_watch'
    check (status in ('to_watch', 'watching', 'watched')),
  rating smallint check (rating between 1 and 5),
  memory_note text not null default '' check (char_length(memory_note) <= 400),
  watched_on date,
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_watchlist_items_status_created
  on public.watchlist_items (status, created_at desc);
create index if not exists idx_watchlist_items_created_by
  on public.watchlist_items (created_by);

alter table public.watchlist_items enable row level security;

drop policy if exists "Couple members can read watchlist_items" on public.watchlist_items;
drop policy if exists "Couple members can insert watchlist_items" on public.watchlist_items;
drop policy if exists "Couple members can update watchlist_items" on public.watchlist_items;
drop policy if exists "Couple members can delete watchlist_items" on public.watchlist_items;

create policy "Couple members can read watchlist_items"
  on public.watchlist_items for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert watchlist_items"
  on public.watchlist_items for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update watchlist_items"
  on public.watchlist_items for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete watchlist_items"
  on public.watchlist_items for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.watchlist_items from anon;
grant select, insert, update, delete on table public.watchlist_items to authenticated;

insert into public.watchlist_items (title, media_type, platform, status, memory_note, author_key)
select v.title, v.media_type, v.platform, v.status, v.memory_note, v.author_key
from (values
  ('Your Name (Kimi no Na wa)', 'anime', 'Netflix / Watch Party', 'to_watch', 'Long-distance Japanese romance — basically our story in Tokyo.', 'vinay'),
  ('Spirited Away', 'anime', 'Netflix', 'to_watch', 'Cozy Studio Ghibli night while dreaming of Japan together.', 'vinay'),
  ('Weathering With You', 'anime', 'Watch Party', 'to_watch', 'Rainy Tokyo skies and warm cocoa on call.', 'vinay')
) as v(title, media_type, platform, status, memory_note, author_key)
where not exists (
  select 1 from public.watchlist_items w where w.title = v.title
);

-- 4. Voice Letters ("Hear My Voice") — audio files stored in private `songs` bucket under `voice-notes/`
create table if not exists public.voice_notes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  mood text not null default 'warm'
    check (mood in ('morning', 'goodnight', 'calm', 'miss_you', 'warm')),
  storage_path text not null check (char_length(storage_path) <= 300),
  duration_sec integer check (duration_sec is null or (duration_sec >= 0 and duration_sec <= 600)),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_voice_notes_created_at
  on public.voice_notes (created_at desc);
create index if not exists idx_voice_notes_created_by
  on public.voice_notes (created_by);

alter table public.voice_notes enable row level security;

drop policy if exists "Couple members can read voice_notes" on public.voice_notes;
drop policy if exists "Couple members can insert voice_notes" on public.voice_notes;
drop policy if exists "Couple members can update voice_notes" on public.voice_notes;
drop policy if exists "Couple members can delete voice_notes" on public.voice_notes;

create policy "Couple members can read voice_notes"
  on public.voice_notes for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert voice_notes"
  on public.voice_notes for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update voice_notes"
  on public.voice_notes for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete voice_notes"
  on public.voice_notes for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.voice_notes from anon;
grant select, insert, update, delete on table public.voice_notes to authenticated;

-- 5. Couple Countdowns (special dates)
create table if not exists public.couple_countdowns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 100),
  target_date date not null,
  emoji text not null default '💛' check (char_length(emoji) <= 16),
  is_yearly boolean not null default false,
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_couple_countdowns_target_date
  on public.couple_countdowns (target_date asc);
create index if not exists idx_couple_countdowns_created_by
  on public.couple_countdowns (created_by);

alter table public.couple_countdowns enable row level security;

drop policy if exists "Couple members can read couple_countdowns" on public.couple_countdowns;
drop policy if exists "Couple members can insert couple_countdowns" on public.couple_countdowns;
drop policy if exists "Couple members can update couple_countdowns" on public.couple_countdowns;
drop policy if exists "Couple members can delete couple_countdowns" on public.couple_countdowns;

create policy "Couple members can read couple_countdowns"
  on public.couple_countdowns for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert couple_countdowns"
  on public.couple_countdowns for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update couple_countdowns"
  on public.couple_countdowns for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete couple_countdowns"
  on public.couple_countdowns for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.couple_countdowns from anon;
grant select, insert, update, delete on table public.couple_countdowns to authenticated;

insert into public.couple_countdowns (title, target_date, emoji, is_yearly, author_key)
select v.title, v.target_date::date, v.emoji, v.is_yearly, v.author_key
from (values
  ('Our Online Wedding Anniversary', '2026-11-16', '💍', true, 'vinay'),
  ('Japan Dream Trip (Someday)', '2027-10-16', '🌸', false, 'vinay')
) as v(title, target_date, emoji, is_yearly, author_key)
where not exists (
  select 1 from public.couple_countdowns cd where cd.title = v.title
);

-- 6. Gentle Daily Mood Check-ins (shows partner a soft treat hint!)
create table if not exists public.mood_checkins (
  person_key text primary key check (person_key in ('vinay', 'ririn')),
  mood_key text not null default 'calm'
    check (mood_key in ('calm', 'happy', 'tired', 'overthinking', 'missing', 'craving')),
  note text not null default '' check (char_length(note) <= 240),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

alter table public.mood_checkins enable row level security;

drop policy if exists "Couple members can read mood_checkins" on public.mood_checkins;
drop policy if exists "Couple members can insert mood_checkins" on public.mood_checkins;
drop policy if exists "Couple members can update mood_checkins" on public.mood_checkins;
drop policy if exists "Couple members can delete mood_checkins" on public.mood_checkins;

create policy "Couple members can read mood_checkins"
  on public.mood_checkins for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert mood_checkins"
  on public.mood_checkins for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update mood_checkins"
  on public.mood_checkins for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete mood_checkins"
  on public.mood_checkins for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.mood_checkins from anon;
grant select, insert, update, delete on table public.mood_checkins to authenticated;

insert into public.mood_checkins (person_key, mood_key, note)
values
  ('vinay', 'happy', ''),
  ('ririn', 'calm', '')
on conflict (person_key) do nothing;

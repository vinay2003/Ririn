-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0012: Lifelong Story Timeline & Gentle Reminders
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

-- 1. Life Moments (grows across every chapter from first chat to growing old together)
create table if not exists public.life_moments (
  id uuid primary key default gen_random_uuid(),
  chapter text not null default 'beginning'
    check (chapter in ('beginning', 'long_distance', 'wedding', 'first_home', 'adventures', 'forever')),
  title text not null check (char_length(trim(title)) between 1 and 140),
  story text not null default '' check (char_length(story) <= 1500),
  moment_date date not null default current_date,
  emoji text not null default '💛' check (char_length(emoji) <= 16),
  photo_path text,
  gallery_photo_id uuid references public.photos(id) on delete set null,
  is_milestone boolean not null default false,
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_life_moments_date_created
  on public.life_moments (moment_date asc, created_at asc);
create index if not exists idx_life_moments_chapter
  on public.life_moments (chapter);
create index if not exists idx_life_moments_created_by
  on public.life_moments (created_by);
create index if not exists idx_life_moments_gallery_photo_id
  on public.life_moments (gallery_photo_id);

alter table public.life_moments enable row level security;

drop policy if exists "Couple members can read life_moments" on public.life_moments;
drop policy if exists "Couple members can insert life_moments" on public.life_moments;
drop policy if exists "Couple members can update life_moments" on public.life_moments;
drop policy if exists "Couple members can delete life_moments" on public.life_moments;

create policy "Couple members can read life_moments"
  on public.life_moments for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert life_moments"
  on public.life_moments for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update life_moments"
  on public.life_moments for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete life_moments"
  on public.life_moments for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.life_moments from anon;
grant select, insert, update, delete on table public.life_moments to authenticated;

insert into public.life_moments (chapter, title, story, moment_date, emoji, is_milestone, author_key)
select v.chapter, v.title, v.story, v.moment_date::date, v.emoji, v.is_milestone, v.author_key
from (values
  ('beginning', 'When You Trusted Me With Your Story', 'Thank you for opening your heart honestly—no pretending, no rushing. That honesty became the safest foundation of everything we build.', '2026-10-01', '💌', true, 'vinay'),
  ('long_distance', 'Morning Video Calls & Quiet Smiles', 'Simple morning calls across India and Indonesia—learning each other''s small habits, laughs, and daily rhythms.', '2026-10-20', '☀️', false, 'vinay'),
  ('wedding', 'Our Online Wedding Day', '16 November 2026 — the day we chose patience, honesty, and walking forward side by side.', '2026-11-16', '💍', true, 'vinay'),
  ('adventures', 'Dreaming of Japan Together', 'Saving every ramen stall, Kyoto street, and snowy morning we want to walk through hand in hand someday.', '2026-12-21', '🌸', false, 'vinay')
) as v(chapter, title, story, moment_date, emoji, is_milestone, author_key)
where not exists (
  select 1 from public.life_moments m where m.title = v.title
);

-- 2. Gentle Couple Reminders (once / monthly / yearly + .ics Calendar Export!)
create table if not exists public.couple_reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 140),
  note text not null default '' check (char_length(note) <= 400),
  remind_date date not null default current_date,
  remind_time text not null default '' check (char_length(remind_time) <= 10),
  repeat_rule text not null default 'once'
    check (repeat_rule in ('once', 'monthly', 'yearly')),
  category text not null default 'love'
    check (category in ('love', 'anniversary', 'care', 'call', 'gift')),
  emoji text not null default '🔔' check (char_length(emoji) <= 16),
  for_person text not null default 'both'
    check (for_person in ('both', 'vinay', 'ririn')),
  is_done boolean not null default false,
  last_done_date date,
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_couple_reminders_remind_date
  on public.couple_reminders (remind_date asc);
create index if not exists idx_couple_reminders_created_by
  on public.couple_reminders (created_by);

alter table public.couple_reminders enable row level security;

drop policy if exists "Couple members can read couple_reminders" on public.couple_reminders;
drop policy if exists "Couple members can insert couple_reminders" on public.couple_reminders;
drop policy if exists "Couple members can update couple_reminders" on public.couple_reminders;
drop policy if exists "Couple members can delete couple_reminders" on public.couple_reminders;

create policy "Couple members can read couple_reminders"
  on public.couple_reminders for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert couple_reminders"
  on public.couple_reminders for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update couple_reminders"
  on public.couple_reminders for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete couple_reminders"
  on public.couple_reminders for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.couple_reminders from anon;
grant select, insert, update, delete on table public.couple_reminders to authenticated;

insert into public.couple_reminders (title, note, remind_date, remind_time, repeat_rule, category, emoji, for_person, author_key)
select v.title, v.note, v.remind_date::date, v.remind_time, v.repeat_rule, v.category, v.emoji, v.for_person, v.author_key
from (values
  ('Monthly 16th Check-in', 'One more calm month together — write a short note or snap a Photo Booth strip 💛', '2026-12-16', '20:00', 'monthly', 'anniversary', '💛', 'both', 'vinay'),
  ('Our Online Wedding Anniversary', 'Celebrate another year from 16 Nov 2026 — open a Time Capsule letter together!', '2026-11-16', '19:00', 'yearly', 'anniversary', '💍', 'both', 'vinay'),
  ('Surprise Treat Check-in', 'Check her mood & wishlist — send a warm snack or bouquet if her week felt heavy 🎁', '2026-12-28', '17:00', 'monthly', 'gift', '🎁', 'vinay', 'vinay')
) as v(title, note, remind_date, remind_time, repeat_rule, category, emoji, for_person, author_key)
where not exists (
  select 1 from public.couple_reminders r where r.title = v.title
);

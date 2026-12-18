-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Initial Database Schema & Row Level Security (RLS)
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. diary_entries
-- -----------------------------------------------------------------------------
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  mood text not null default 'warm',
  entry_date date not null default current_date,
  language text not null default 'id' check (language in ('id', 'en')),
  created_at timestamptz not null default now()
);

create index if not exists idx_diary_entries_date
  on public.diary_entries (entry_date desc, created_at desc);

alter table public.diary_entries enable row level security;

drop policy if exists "Authenticated users can read diary_entries" on public.diary_entries;
create policy "Authenticated users can read diary_entries"
  on public.diary_entries for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert diary_entries" on public.diary_entries;
create policy "Authenticated users can insert diary_entries"
  on public.diary_entries for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update diary_entries" on public.diary_entries;
create policy "Authenticated users can update diary_entries"
  on public.diary_entries for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete diary_entries" on public.diary_entries;
create policy "Authenticated users can delete diary_entries"
  on public.diary_entries for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 2. photos
-- -----------------------------------------------------------------------------
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid references public.diary_entries(id) on delete set null,
  milestone_key text check (
    milestone_key is null
    or milestone_key in ('honest_opening', 'morning_vcall', 'simple_warmth', 'movie_date')
  ),
  storage_path text not null unique,
  caption text not null default '',
  taken_on date,
  created_at timestamptz not null default now()
);

create index if not exists idx_photos_entry_id on public.photos (entry_id);
create index if not exists idx_photos_milestone_key on public.photos (milestone_key);
create index if not exists idx_photos_taken_on on public.photos (taken_on desc, created_at desc);

alter table public.photos enable row level security;

drop policy if exists "Authenticated users can read photos" on public.photos;
create policy "Authenticated users can read photos"
  on public.photos for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert photos" on public.photos;
create policy "Authenticated users can insert photos"
  on public.photos for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update photos" on public.photos;
create policy "Authenticated users can update photos"
  on public.photos for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete photos" on public.photos;
create policy "Authenticated users can delete photos"
  on public.photos for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 3. comfort_notes ("Open When..." notes, editable later)
-- -----------------------------------------------------------------------------
create table if not exists public.comfort_notes (
  id uuid primary key default gen_random_uuid(),
  mood_key text not null unique check (
    mood_key in ('overthinking', 'tired_home', 'missing_me')
  ),
  title_id text not null,
  body_id text not null,
  title_en text not null,
  body_en text not null,
  updated_at timestamptz not null default now()
);

alter table public.comfort_notes enable row level security;

drop policy if exists "Authenticated users can read comfort_notes" on public.comfort_notes;
create policy "Authenticated users can read comfort_notes"
  on public.comfort_notes for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert comfort_notes" on public.comfort_notes;
create policy "Authenticated users can insert comfort_notes"
  on public.comfort_notes for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update comfort_notes" on public.comfort_notes;
create policy "Authenticated users can update comfort_notes"
  on public.comfort_notes for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete comfort_notes" on public.comfort_notes;
create policy "Authenticated users can delete comfort_notes"
  on public.comfort_notes for delete
  to authenticated
  using (true);

-- Seed initial gentle notes (safe to re-run)
insert into public.comfort_notes (mood_key, title_id, body_id, title_en, body_en)
values
  (
    'overthinking',
    'Tarik napas pelan dulu ya, sayang',
    'Wajar banget kalau pikiranmu kadang muter ke mana-mana dan bikin takut. Kamu nggak salah karena hati-hati—itu cara hatimu menjaga diri. Kamu nggak harus memutuskan atau memastikan semuanya malam ini. Kalau ada yang bikin kamu ragu, bilang aja pelan-pelan ke aku, kita bicarain baik-baik. Aku tetap di sini, nggak ke mana-mana. 💛',
    'Take one slow breath first, sayang',
    'It makes complete sense when your thoughts spiral and make you cautious. You''re not wrong for protecting your heart. You don''t have to decide or solve everything tonight. Whenever something makes you uneasy, just tell me gently and we''ll talk it through calmly. I''m right here, not going anywhere. 💛'
  ),
  (
    'tired_home',
    'Istirahat ya, wanita hebatku',
    'Aku tahu hari-harimu padat banget dan banyak yang bergantung sama kamu. Kalau malam ini rumah masih ada yang belum rapi atau kamu ngerasa tenagamu udah habis, nggak apa-apa banget. Kamu udah ngelakuin yang terbaik hari ini. Minum air hangat, rebahan sebentar, dan izinin dirimu istirahat tanpa rasa bersalah ya, istriku. 💛',
    'Rest now, my strong woman',
    'I know how full your days are and how many people lean on you. If tonight something is still undone or you feel completely drained, that is more than okay. You already gave your best today. Have some warm water, lie down, and let yourself rest with zero guilt, istriku. 💛'
  ),
  (
    'missing_me',
    'Aku juga lagi kangen kamu, wifey',
    'Lucu ya, bahkan pas aku lagi sok fokus ngoding pun, tiba-tiba bisa senyum sendiri gara-gara inget suara atau ketawamu. Kalau lagi kangen, tinggal kirim pesan kecil atau panggil aja—nggak pernah ganggu. Tutup mata sebentar, bayangin pelukan hangatku dari jauh. Sebentar lagi kita ngobrol lagi ya, sayang. 💛',
    'I''m missing you too, wifey',
    'It''s funny—even when I''m pretending to focus on code, I still catch myself smiling just remembering your voice or your laugh. Whenever you miss me, send a little message or call—you never disturb me. Close your eyes for a moment and picture my warm hug from afar. We''ll talk soon, sayang. 💛'
  )
on conflict (mood_key) do nothing;

-- -----------------------------------------------------------------------------
-- 4. Private Storage bucket: "memories"
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memories',
  'memories',
  false,
  10485760, -- 10 MB per compressed image
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

-- Storage RLS: only authenticated users can read/write inside "memories"
drop policy if exists "Authenticated users can view memories" on storage.objects;
create policy "Authenticated users can view memories"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'memories');

drop policy if exists "Authenticated users can upload memories" on storage.objects;
create policy "Authenticated users can upload memories"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'memories');

drop policy if exists "Authenticated users can update memories" on storage.objects;
create policy "Authenticated users can update memories"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'memories')
  with check (bucket_id = 'memories');

drop policy if exists "Authenticated users can delete memories" on storage.objects;
create policy "Authenticated users can delete memories"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'memories');

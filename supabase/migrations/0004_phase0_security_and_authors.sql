-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0004 (Phase 0): Hardened Couple-Only RLS + Author Tracking
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Security-invoker couple membership check (strictly Vinay & Ririn only)
-- -----------------------------------------------------------------------------
create or replace function public.is_couple_member()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and lower(coalesce((select auth.jwt() ->> 'email'), '')) in (
      'husband@untukririn.app',
      'wife@untukririn.app'
    );
$$;

revoke all on function public.is_couple_member() from public;
revoke all on function public.is_couple_member() from anon;
grant execute on function public.is_couple_member() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Ensure RLS is enabled on every public table
-- -----------------------------------------------------------------------------
alter table public.diary_entries enable row level security;
alter table public.photos enable row level security;
alter table public.songs enable row level security;
alter table public.comfort_notes enable row level security;
alter table public.shared_locations enable row level security;

-- -----------------------------------------------------------------------------
-- 3. Add nullable created_by author column (default auth.uid()) + backfill Vinay
-- -----------------------------------------------------------------------------
alter table public.diary_entries
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

alter table public.photos
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

alter table public.songs
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

alter table public.comfort_notes
  add column if not exists created_by uuid references auth.users(id) on delete set null default auth.uid();

create index if not exists idx_diary_entries_created_by on public.diary_entries (created_by);
create index if not exists idx_photos_created_by on public.photos (created_by);
create index if not exists idx_songs_created_by on public.songs (created_by);
create index if not exists idx_comfort_notes_created_by on public.comfort_notes (created_by);

-- Backfill existing rows with Vinay's auth user ID where unknown
do $$
declare
  vinay_id uuid;
begin
  select id into vinay_id
  from auth.users
  where lower(email) = 'husband@untukririn.app'
  limit 1;

  if vinay_id is not null then
    update public.diary_entries set created_by = vinay_id where created_by is null;
    update public.photos set created_by = vinay_id where created_by is null;
    update public.songs set created_by = vinay_id where created_by is null;
    update public.comfort_notes set created_by = vinay_id where created_by is null;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Tighten RLS policies: strictly the two couple members (not any auth user)
-- -----------------------------------------------------------------------------
-- diary_entries
drop policy if exists "Authenticated users can read diary_entries" on public.diary_entries;
drop policy if exists "Authenticated users can insert diary_entries" on public.diary_entries;
drop policy if exists "Authenticated users can update diary_entries" on public.diary_entries;
drop policy if exists "Authenticated users can delete diary_entries" on public.diary_entries;
drop policy if exists "Couple members can read diary_entries" on public.diary_entries;
drop policy if exists "Couple members can insert diary_entries" on public.diary_entries;
drop policy if exists "Couple members can update diary_entries" on public.diary_entries;
drop policy if exists "Couple members can delete diary_entries" on public.diary_entries;

create policy "Couple members can read diary_entries"
  on public.diary_entries for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert diary_entries"
  on public.diary_entries for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update diary_entries"
  on public.diary_entries for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete diary_entries"
  on public.diary_entries for delete to authenticated
  using (public.is_couple_member());

-- photos
drop policy if exists "Authenticated users can read photos" on public.photos;
drop policy if exists "Authenticated users can insert photos" on public.photos;
drop policy if exists "Authenticated users can update photos" on public.photos;
drop policy if exists "Authenticated users can delete photos" on public.photos;
drop policy if exists "Couple members can read photos" on public.photos;
drop policy if exists "Couple members can insert photos" on public.photos;
drop policy if exists "Couple members can update photos" on public.photos;
drop policy if exists "Couple members can delete photos" on public.photos;

create policy "Couple members can read photos"
  on public.photos for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert photos"
  on public.photos for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update photos"
  on public.photos for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete photos"
  on public.photos for delete to authenticated
  using (public.is_couple_member());

-- songs
drop policy if exists "Authenticated users can read songs" on public.songs;
drop policy if exists "Authenticated users can insert songs" on public.songs;
drop policy if exists "Authenticated users can update songs" on public.songs;
drop policy if exists "Authenticated users can delete songs" on public.songs;
drop policy if exists "Couple members can read songs" on public.songs;
drop policy if exists "Couple members can insert songs" on public.songs;
drop policy if exists "Couple members can update songs" on public.songs;
drop policy if exists "Couple members can delete songs" on public.songs;

create policy "Couple members can read songs"
  on public.songs for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert songs"
  on public.songs for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update songs"
  on public.songs for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete songs"
  on public.songs for delete to authenticated
  using (public.is_couple_member());

-- comfort_notes
drop policy if exists "Authenticated users can read comfort_notes" on public.comfort_notes;
drop policy if exists "Authenticated users can insert comfort_notes" on public.comfort_notes;
drop policy if exists "Authenticated users can update comfort_notes" on public.comfort_notes;
drop policy if exists "Authenticated users can delete comfort_notes" on public.comfort_notes;
drop policy if exists "Couple members can read comfort_notes" on public.comfort_notes;
drop policy if exists "Couple members can insert comfort_notes" on public.comfort_notes;
drop policy if exists "Couple members can update comfort_notes" on public.comfort_notes;
drop policy if exists "Couple members can delete comfort_notes" on public.comfort_notes;

create policy "Couple members can read comfort_notes"
  on public.comfort_notes for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert comfort_notes"
  on public.comfort_notes for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update comfort_notes"
  on public.comfort_notes for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete comfort_notes"
  on public.comfort_notes for delete to authenticated
  using (public.is_couple_member());

-- shared_locations
drop policy if exists "Authenticated users can read shared_locations" on public.shared_locations;
drop policy if exists "Authenticated users can insert shared_locations" on public.shared_locations;
drop policy if exists "Authenticated users can update shared_locations" on public.shared_locations;
drop policy if exists "Authenticated users can delete shared_locations" on public.shared_locations;
drop policy if exists "Couple members can read shared_locations" on public.shared_locations;
drop policy if exists "Couple members can insert shared_locations" on public.shared_locations;
drop policy if exists "Couple members can update shared_locations" on public.shared_locations;
drop policy if exists "Couple members can delete shared_locations" on public.shared_locations;

create policy "Couple members can read shared_locations"
  on public.shared_locations for select to authenticated
  using (public.is_couple_member());
create policy "Couple members can insert shared_locations"
  on public.shared_locations for insert to authenticated
  with check (public.is_couple_member());
create policy "Couple members can update shared_locations"
  on public.shared_locations for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());
create policy "Couple members can delete shared_locations"
  on public.shared_locations for delete to authenticated
  using (public.is_couple_member());

-- -----------------------------------------------------------------------------
-- 5. Tighten Storage RLS (memories + songs buckets strictly couple-only)
-- -----------------------------------------------------------------------------
drop policy if exists "Authenticated users can view memories" on storage.objects;
drop policy if exists "Authenticated users can upload memories" on storage.objects;
drop policy if exists "Authenticated users can update memories" on storage.objects;
drop policy if exists "Authenticated users can delete memories" on storage.objects;

create policy "Couple members can view memories"
  on storage.objects for select to authenticated
  using (bucket_id = 'memories' and public.is_couple_member());
create policy "Couple members can upload memories"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and public.is_couple_member());
create policy "Couple members can update memories"
  on storage.objects for update to authenticated
  using (bucket_id = 'memories' and public.is_couple_member())
  with check (bucket_id = 'memories' and public.is_couple_member());
create policy "Couple members can delete memories"
  on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and public.is_couple_member());

drop policy if exists "Authenticated users can view songs files" on storage.objects;
drop policy if exists "Authenticated users can upload songs files" on storage.objects;
drop policy if exists "Authenticated users can update songs files" on storage.objects;
drop policy if exists "Authenticated users can delete songs files" on storage.objects;

create policy "Couple members can view songs files"
  on storage.objects for select to authenticated
  using (bucket_id = 'songs' and public.is_couple_member());
create policy "Couple members can upload songs files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'songs' and public.is_couple_member());
create policy "Couple members can update songs files"
  on storage.objects for update to authenticated
  using (bucket_id = 'songs' and public.is_couple_member())
  with check (bucket_id = 'songs' and public.is_couple_member());
create policy "Couple members can delete songs files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'songs' and public.is_couple_member());

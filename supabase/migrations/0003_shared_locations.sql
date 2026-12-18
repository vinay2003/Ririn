-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0003: Opt-in Shared Locations ("Where We Are & Distance Between Us")
-- Privacy: rows are only written when a user explicitly clicks "Share My Location"
-- and can be removed at any time with "Stop & Remove".
-- =============================================================================

create table if not exists public.shared_locations (
  id uuid primary key default gen_random_uuid(),
  person_key text not null unique,
  display_name text not null,
  lat double precision not null check (lat >= -90 and lat <= 90),
  lng double precision not null check (lng >= -180 and lng <= 180),
  accuracy double precision,
  place_label text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_shared_locations_updated_at
  on public.shared_locations (updated_at desc);

alter table public.shared_locations enable row level security;

drop policy if exists "Authenticated users can read shared_locations" on public.shared_locations;
create policy "Authenticated users can read shared_locations"
  on public.shared_locations for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert shared_locations" on public.shared_locations;
create policy "Authenticated users can insert shared_locations"
  on public.shared_locations for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update shared_locations" on public.shared_locations;
create policy "Authenticated users can update shared_locations"
  on public.shared_locations for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete shared_locations" on public.shared_locations;
create policy "Authenticated users can delete shared_locations"
  on public.shared_locations for delete
  to authenticated
  using (true);

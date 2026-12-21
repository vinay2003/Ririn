-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0007: Shared Couple Photo Booth ("Together Booth" async/live drafts)
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

create table if not exists public.booth_sessions (
  id uuid primary key default gen_random_uuid(),
  layout text not null check (layout in ('split2', 'grid4', 'strip4')),
  slots jsonb not null default '[]'::jsonb,
  filter_key text not null default 'warm',
  frame_key text not null default 'ivory',
  stamp_key text not null default 'none',
  caption text not null default '' check (char_length(caption) <= 160),
  status text not null default 'open' check (status in ('open', 'saved')),
  created_by_key text not null check (created_by_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_booth_sessions_status_updated
  on public.booth_sessions (status, updated_at desc);
create index if not exists idx_booth_sessions_created_by
  on public.booth_sessions (created_by);

alter table public.booth_sessions enable row level security;

drop policy if exists "Couple members can read booth_sessions" on public.booth_sessions;
drop policy if exists "Couple members can insert booth_sessions" on public.booth_sessions;
drop policy if exists "Couple members can update booth_sessions" on public.booth_sessions;
drop policy if exists "Couple members can delete booth_sessions" on public.booth_sessions;

create policy "Couple members can read booth_sessions"
  on public.booth_sessions for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert booth_sessions"
  on public.booth_sessions for insert to authenticated
  with check (public.is_couple_member());

create policy "Couple members can update booth_sessions"
  on public.booth_sessions for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());

create policy "Couple members can delete booth_sessions"
  on public.booth_sessions for delete to authenticated
  using (public.is_couple_member());

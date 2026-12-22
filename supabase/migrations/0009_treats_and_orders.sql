-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0009: Surprises, Treat Orders & Partner Preferences
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

create table if not exists public.treat_orders (
  id uuid primary key default gen_random_uuid(),
  from_person text not null check (from_person in ('vinay', 'ririn')),
  to_person text not null check (to_person in ('vinay', 'ririn')),
  country_code text not null default 'ID' check (char_length(trim(country_code)) between 2 and 4),
  platform text not null default '' check (char_length(platform) <= 60),
  item_title text not null check (char_length(trim(item_title)) between 1 and 140),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'planned'
    check (status in ('planned', 'ordered', 'on_the_way', 'delivered', 'loved')),
  is_mystery boolean not null default false,
  order_date date not null default current_date,
  dream_item_id uuid references public.dream_items(id) on delete set null,
  photo_path text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_treat_orders_date_created
  on public.treat_orders (order_date desc, created_at desc);
create index if not exists idx_treat_orders_created_by
  on public.treat_orders (created_by);
create index if not exists idx_treat_orders_dream_item_id
  on public.treat_orders (dream_item_id);

alter table public.treat_orders enable row level security;

drop policy if exists "Couple members can read treat_orders" on public.treat_orders;
drop policy if exists "Couple members can insert treat_orders" on public.treat_orders;
drop policy if exists "Couple members can update treat_orders" on public.treat_orders;
drop policy if exists "Couple members can delete treat_orders" on public.treat_orders;

create policy "Couple members can read treat_orders"
  on public.treat_orders for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert treat_orders"
  on public.treat_orders for insert to authenticated
  with check (public.is_couple_member());

create policy "Couple members can update treat_orders"
  on public.treat_orders for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());

create policy "Couple members can delete treat_orders"
  on public.treat_orders for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.treat_orders from anon;
grant select, insert, update, delete on table public.treat_orders to authenticated;

-- Partner Wishlist, Sizes, Diet/Halal & Delivery Helper Notes (1 row per person)
create table if not exists public.partner_preferences (
  person_key text primary key check (person_key in ('vinay', 'ririn')),
  country_code text not null default 'ID' check (char_length(trim(country_code)) between 2 and 4),
  fav_food_drinks text not null default '' check (char_length(fav_food_drinks) <= 600),
  diet_spice_note text not null default '' check (char_length(diet_spice_note) <= 400),
  wishlist_gifts text not null default '' check (char_length(wishlist_gifts) <= 600),
  sizes_colors text not null default '' check (char_length(sizes_colors) <= 400),
  delivery_note text not null default '' check (char_length(delivery_note) <= 500),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

alter table public.partner_preferences enable row level security;

drop policy if exists "Couple members can read partner_preferences" on public.partner_preferences;
drop policy if exists "Couple members can insert partner_preferences" on public.partner_preferences;
drop policy if exists "Couple members can update partner_preferences" on public.partner_preferences;
drop policy if exists "Couple members can delete partner_preferences" on public.partner_preferences;

create policy "Couple members can read partner_preferences"
  on public.partner_preferences for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert partner_preferences"
  on public.partner_preferences for insert to authenticated
  with check (public.is_couple_member());

create policy "Couple members can update partner_preferences"
  on public.partner_preferences for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());

create policy "Couple members can delete partner_preferences"
  on public.partner_preferences for delete to authenticated
  using (public.is_couple_member());

revoke all on table public.partner_preferences from anon;
grant select, insert, update, delete on table public.partner_preferences to authenticated;

-- Idempotent starter rows (both Vinay in IN and Ririn in ID)
insert into public.partner_preferences (person_key, country_code, fav_food_drinks, diet_spice_note, wishlist_gifts, sizes_colors, delivery_note)
values
  ('vinay', 'IN', '', '', '', '', ''),
  ('ririn', 'ID', '', 'Halal friendly', '', '', '')
on conflict (person_key) do nothing;

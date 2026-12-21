-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0008: "Our Japan Dream" Bucket List & Foodie Diary
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

create table if not exists public.dream_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('japan_place', 'food_dish')),
  region text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 140),
  note text not null default '' check (char_length(note) <= 500),
  halal_friendly boolean not null default false,
  voucher_from text check (voucher_from in ('vinay', 'ririn')),
  rating smallint check (rating between 1 and 5),
  is_done boolean not null default false,
  photo_path text,
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_dream_items_category_created
  on public.dream_items (category, created_at desc);
create index if not exists idx_dream_items_created_by
  on public.dream_items (created_by);

alter table public.dream_items enable row level security;

drop policy if exists "Couple members can read dream_items" on public.dream_items;
drop policy if exists "Couple members can insert dream_items" on public.dream_items;
drop policy if exists "Couple members can update dream_items" on public.dream_items;
drop policy if exists "Couple members can delete dream_items" on public.dream_items;

create policy "Couple members can read dream_items"
  on public.dream_items for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert dream_items"
  on public.dream_items for insert to authenticated
  with check (public.is_couple_member());

create policy "Couple members can update dream_items"
  on public.dream_items for update to authenticated
  using (public.is_couple_member())
  with check (public.is_couple_member());

create policy "Couple members can delete dream_items"
  on public.dream_items for delete to authenticated
  using (public.is_couple_member());

-- Idempotent thoughtful starter list for Ririn's Japan dream & foodie soul
insert into public.dream_items (category, region, title, note, halal_friendly, voucher_from, author_key)
select v.category, v.region, v.title, v.note, v.halal_friendly, v.voucher_from, v.author_key
from (values
  ('japan_place', 'Kyoto', 'Fushimi Inari & Arashiyama Bamboo Forest', 'Quiet morning walk holding hands beneath the torii gates and bamboo breeze.', false, 'vinay', 'vinay'),
  ('japan_place', 'Mount Fuji', 'Lake Kawaguchiko Sunrise', 'Watching Mount Fuji glow golden at sunrise with warm drinks.', false, 'vinay', 'vinay'),
  ('japan_place', 'Tokyo', 'Shibuya Sky & Senso-ji Asakusa', 'Golden hour city lights, cute souvenirs, and slow evening strolls.', false, 'vinay', 'vinay'),
  ('japan_place', 'Osaka', 'Dotonbori Street Food Night', 'Trying every snack stall side by side and laughing at our favorites.', false, 'vinay', 'vinay'),
  ('japan_place', 'Nara', 'Nara Park & Friendly Deer', 'Feeding deer gently and snapping cute couple polaroids.', false, null, 'vinay'),
  ('japan_place', 'Hokkaido', 'Sapporo Snow & Warm Curry', 'Cozy winter scarves, twinkling lights, and steaming bowls together.', false, null, 'vinay'),
  ('food_dish', 'Japanese', 'Halal Rich Chicken Ramen', 'Slurping a hot, cozy bowl together on a cool evening in Tokyo.', true, 'vinay', 'vinay'),
  ('food_dish', 'Japanese', 'Osaka Takoyaki', 'Crispy outside, soft inside — first bite carefully so it is not too hot!', true, 'vinay', 'vinay'),
  ('food_dish', 'Japanese', 'Matcha Parfait & Soft Serve', 'Sweet Kyoto matcha dessert date for two.', true, 'vinay', 'vinay'),
  ('food_dish', 'Japanese', 'Fluffy Japanese Cheesecake', 'Sharing the softest, jiggly cheesecake fresh out of the oven.', true, 'vinay', 'vinay'),
  ('food_dish', 'Japanese', 'Taiyaki & Onigiri Convenience Store Tour', 'Late-night Japanese konbini snack haul just for us two.', true, null, 'vinay'),
  ('food_dish', 'Japanese', 'Chicken Katsu Curry', 'Comfort food night with rich Japanese curry rice.', true, null, 'vinay'),
  ('food_dish', 'Indonesian', 'Martabak Manis & Sate Ayam', 'Vinay promises to try Ririn''s favorite Indonesian comfort snacks!', true, null, 'vinay'),
  ('food_dish', 'Indonesian', 'Warm Beef Rendang', 'Slow-cooked comfort dish worth savoring slowly.', true, null, 'vinay'),
  ('food_dish', 'Indian', 'Masala Chai & Pani Puri', 'Fun spice test for wifey when we finally sit side by side!', true, 'vinay', 'vinay'),
  ('food_dish', 'Indian', 'Butter Chicken & Garlic Naan', 'Warm cozy dinner date — mild & creamy just how you like it.', true, 'vinay', 'vinay')
) as v(category, region, title, note, halal_friendly, voucher_from, author_key)
where not exists (
  select 1 from public.dream_items d where d.title = v.title and d.category = v.category
);

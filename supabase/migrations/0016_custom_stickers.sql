-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0016: Custom Couple Emojis & Stickers Pack
-- Additive/idempotent — preserves all existing rows, tables, and columns.
-- =============================================================================

create table if not exists public.custom_stickers (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'sticker'
    check (kind in ('sticker', 'emoji')),
  label text not null check (char_length(trim(label)) between 1 and 32),
  shortcode text not null default '' check (char_length(shortcode) <= 24),
  emoji_char text check (emoji_char is null or char_length(emoji_char) <= 16),
  storage_path text check (storage_path is null or char_length(storage_path) between 3 and 500),
  style_tag text not null default 'purikura' check (char_length(style_tag) <= 32),
  bg_color text not null default '#fce7f3' check (char_length(bg_color) <= 24),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_custom_stickers_created_by
  on public.custom_stickers (created_by);
create index if not exists idx_custom_stickers_created_at
  on public.custom_stickers (created_at desc);

alter table public.custom_stickers enable row level security;

drop policy if exists "Couple members can read custom_stickers" on public.custom_stickers;
drop policy if exists "Couple members can insert custom_stickers" on public.custom_stickers;
drop policy if exists "Couple members can update custom_stickers" on public.custom_stickers;
drop policy if exists "Couple members can delete custom_stickers" on public.custom_stickers;

create policy "Couple members can read custom_stickers"
  on public.custom_stickers for select to authenticated
  using ((select public.is_couple_member()));
create policy "Couple members can insert custom_stickers"
  on public.custom_stickers for insert to authenticated
  with check ((select public.is_couple_member()));
create policy "Couple members can update custom_stickers"
  on public.custom_stickers for update to authenticated
  using ((select public.is_couple_member()))
  with check ((select public.is_couple_member()));
create policy "Couple members can delete custom_stickers"
  on public.custom_stickers for delete to authenticated
  using ((select public.is_couple_member()));

revoke all on table public.custom_stickers from anon;
grant select, insert, update, delete on table public.custom_stickers to authenticated;

-- Seed 6 cute starter custom badges so the pack feels warm immediately
insert into public.custom_stickers (kind, label, shortcode, emoji_char, style_tag, bg_color, author_key)
select v.kind, v.label, v.shortcode, v.emoji_char, v.style_tag, v.bg_color, v.author_key
from (values
  ('emoji', 'Sayang', 'sayang', '💛', 'gold', '#fef3c7', 'vinay'),
  ('emoji', 'Peluk', 'peluk', '🫂', 'blush', '#fce7f3', 'vinay'),
  ('emoji', 'Miss U', 'missu', '🥺', 'lavender', '#ede9fe', 'ririn'),
  ('emoji', 'Ramen?', 'ramen', '🍜', 'sakura', '#ffe4e6', 'ririn'),
  ('emoji', 'Goodnight', 'gn', '🌙', 'night', '#2c2420', 'vinay'),
  ('emoji', '16 Nov', '16nov', '💍', 'gold', '#fdf2f8', 'vinay')
) as v(kind, label, shortcode, emoji_char, style_tag, bg_color, author_key)
where not exists (
  select 1 from public.custom_stickers s where s.shortcode = v.shortcode
);

-- Refresh PostgREST schema cache immediately so PGRST205 clears right away
notify pgrst, 'reload schema';

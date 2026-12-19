-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0005: Photo Reactions, Comments, and Clear Author Attribution
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Add author_key ('vinay' | 'ririn') to photos & diary_entries for instant attribution
-- -----------------------------------------------------------------------------
alter table public.photos
  add column if not exists author_key text check (author_key in ('vinay', 'ririn'));

alter table public.diary_entries
  add column if not exists author_key text check (author_key in ('vinay', 'ririn'));

-- Backfill existing rows cleanly from auth.users email (without leaking emails to client)
update public.photos p
set author_key = case
  when lower(u.email) = 'wife@untukririn.app' then 'ririn'
  else 'vinay'
end
from auth.users u
where p.created_by = u.id and p.author_key is null;

update public.diary_entries d
set author_key = case
  when lower(u.email) = 'wife@untukririn.app' then 'ririn'
  else 'vinay'
end
from auth.users u
where d.created_by = u.id and d.author_key is null;

-- -----------------------------------------------------------------------------
-- 2. Photo Reactions (one row per photo + author_key + emoji)
-- -----------------------------------------------------------------------------
create table if not exists public.photo_reactions (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (photo_id, author_key, emoji)
);

create index if not exists idx_photo_reactions_photo_id
  on public.photo_reactions (photo_id);
create index if not exists idx_photo_reactions_created_by
  on public.photo_reactions (created_by);
create index if not exists idx_photo_reactions_created_at
  on public.photo_reactions (created_at desc);

alter table public.photo_reactions enable row level security;

drop policy if exists "Couple members can read photo_reactions" on public.photo_reactions;
drop policy if exists "Couple members can insert photo_reactions" on public.photo_reactions;
drop policy if exists "Couple members can delete photo_reactions" on public.photo_reactions;

create policy "Couple members can read photo_reactions"
  on public.photo_reactions for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert photo_reactions"
  on public.photo_reactions for insert to authenticated
  with check (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

create policy "Couple members can delete photo_reactions"
  on public.photo_reactions for delete to authenticated
  using (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

-- -----------------------------------------------------------------------------
-- 3. Photo Comments
-- -----------------------------------------------------------------------------
create table if not exists public.photo_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 600),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_photo_comments_photo_created
  on public.photo_comments (photo_id, created_at asc);
create index if not exists idx_photo_comments_created_by
  on public.photo_comments (created_by);
create index if not exists idx_photo_comments_created_at
  on public.photo_comments (created_at desc);

alter table public.photo_comments enable row level security;

drop policy if exists "Couple members can read photo_comments" on public.photo_comments;
drop policy if exists "Couple members can insert photo_comments" on public.photo_comments;
drop policy if exists "Couple members can delete photo_comments" on public.photo_comments;

create policy "Couple members can read photo_comments"
  on public.photo_comments for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert photo_comments"
  on public.photo_comments for insert to authenticated
  with check (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

create policy "Couple members can delete photo_comments"
  on public.photo_comments for delete to authenticated
  using (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

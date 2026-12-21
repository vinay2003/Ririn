-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0006: Diary Note Reactions/Comments + Couple Truth or Dare Game
-- Additive migration — preserves all existing rows, tables, and columns.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Diary Entry Reactions
-- -----------------------------------------------------------------------------
create table if not exists public.entry_reactions (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (entry_id, author_key, emoji)
);

create index if not exists idx_entry_reactions_entry_id
  on public.entry_reactions (entry_id);
create index if not exists idx_entry_reactions_created_by
  on public.entry_reactions (created_by);
create index if not exists idx_entry_reactions_created_at
  on public.entry_reactions (created_at desc);

alter table public.entry_reactions enable row level security;

drop policy if exists "Couple members can read entry_reactions" on public.entry_reactions;
drop policy if exists "Couple members can insert entry_reactions" on public.entry_reactions;
drop policy if exists "Couple members can delete entry_reactions" on public.entry_reactions;

create policy "Couple members can read entry_reactions"
  on public.entry_reactions for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert entry_reactions"
  on public.entry_reactions for insert to authenticated
  with check (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

create policy "Couple members can delete entry_reactions"
  on public.entry_reactions for delete to authenticated
  using (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

-- -----------------------------------------------------------------------------
-- 2. Diary Entry Comments
-- -----------------------------------------------------------------------------
create table if not exists public.entry_comments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 800),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_entry_comments_entry_created
  on public.entry_comments (entry_id, created_at asc);
create index if not exists idx_entry_comments_created_by
  on public.entry_comments (created_by);
create index if not exists idx_entry_comments_created_at
  on public.entry_comments (created_at desc);

alter table public.entry_comments enable row level security;

drop policy if exists "Couple members can read entry_comments" on public.entry_comments;
drop policy if exists "Couple members can insert entry_comments" on public.entry_comments;
drop policy if exists "Couple members can delete entry_comments" on public.entry_comments;

create policy "Couple members can read entry_comments"
  on public.entry_comments for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert entry_comments"
  on public.entry_comments for insert to authenticated
  with check (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

create policy "Couple members can delete entry_comments"
  on public.entry_comments for delete to authenticated
  using (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

-- -----------------------------------------------------------------------------
-- 3. Custom Truth or Dare Prompts
-- -----------------------------------------------------------------------------
create table if not exists public.game_prompts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('truth', 'dare')),
  level text not null check (level in ('sweet', 'deep', 'flirty')),
  text_id text not null check (char_length(trim(text_id)) between 1 and 400),
  text_en text not null default '' check (char_length(text_en) <= 400),
  author_key text not null check (author_key in ('vinay', 'ririn')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_game_prompts_created_at
  on public.game_prompts (created_at desc);
create index if not exists idx_game_prompts_created_by
  on public.game_prompts (created_by);

alter table public.game_prompts enable row level security;

drop policy if exists "Couple members can read game_prompts" on public.game_prompts;
drop policy if exists "Couple members can insert game_prompts" on public.game_prompts;
drop policy if exists "Couple members can delete game_prompts" on public.game_prompts;

create policy "Couple members can read game_prompts"
  on public.game_prompts for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert game_prompts"
  on public.game_prompts for insert to authenticated
  with check (
    public.is_couple_member()
    and author_key = case
      when lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'wife@untukririn.app' then 'ririn'
      else 'vinay'
    end
  );

create policy "Couple members can delete game_prompts"
  on public.game_prompts for delete to authenticated
  using (public.is_couple_member());

-- -----------------------------------------------------------------------------
-- 4. Shared Game Round Log (Memories of Truths & Dares played together)
-- -----------------------------------------------------------------------------
create table if not exists public.game_history (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('truth', 'dare')),
  level text not null check (level in ('sweet', 'deep', 'flirty')),
  prompt_text text not null check (char_length(trim(prompt_text)) between 1 and 400),
  player_key text not null check (player_key in ('vinay', 'ririn')),
  outcome text not null check (outcome in ('done', 'skipped')),
  note text not null default '' check (char_length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_game_history_created_at
  on public.game_history (created_at desc);
create index if not exists idx_game_history_created_by
  on public.game_history (created_by);

alter table public.game_history enable row level security;

drop policy if exists "Couple members can read game_history" on public.game_history;
drop policy if exists "Couple members can insert game_history" on public.game_history;
drop policy if exists "Couple members can delete game_history" on public.game_history;

create policy "Couple members can read game_history"
  on public.game_history for select to authenticated
  using (public.is_couple_member());

create policy "Couple members can insert game_history"
  on public.game_history for insert to authenticated
  with check (public.is_couple_member());

create policy "Couple members can delete game_history"
  on public.game_history for delete to authenticated
  using (public.is_couple_member());

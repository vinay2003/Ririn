-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0013: Backend Performance & RLS Initplan Cleanup
-- Fixes:
--   - 9 auth_rls_initplan warnings (evaluate auth.jwt() once per query)
--   - 3 unindexed_foreign_keys info notices (updated_by FK indexes)
-- Additive/idempotent — preserves all data & exact couple-only permissions.
-- =============================================================================

-- 1. Add missing FK covering indexes
create index if not exists idx_mood_checkins_updated_by
  on public.mood_checkins (updated_by);
create index if not exists idx_partner_preferences_updated_by
  on public.partner_preferences (updated_by);
create index if not exists idx_sleep_status_updated_by
  on public.sleep_status (updated_by);

-- 2. Recreate the 9 policies using scalar initplan subquery for auth.jwt()
--    so Postgres evaluates the current user key once per statement, not per row.

drop policy if exists "Couple members can insert photo_reactions" on public.photo_reactions;
drop policy if exists "Couple members can delete photo_reactions" on public.photo_reactions;
create policy "Couple members can insert photo_reactions"
  on public.photo_reactions for insert to authenticated
  with check (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );
create policy "Couple members can delete photo_reactions"
  on public.photo_reactions for delete to authenticated
  using (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );

drop policy if exists "Couple members can insert photo_comments" on public.photo_comments;
drop policy if exists "Couple members can delete photo_comments" on public.photo_comments;
create policy "Couple members can insert photo_comments"
  on public.photo_comments for insert to authenticated
  with check (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );
create policy "Couple members can delete photo_comments"
  on public.photo_comments for delete to authenticated
  using (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );

drop policy if exists "Couple members can insert entry_reactions" on public.entry_reactions;
drop policy if exists "Couple members can delete entry_reactions" on public.entry_reactions;
create policy "Couple members can insert entry_reactions"
  on public.entry_reactions for insert to authenticated
  with check (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );
create policy "Couple members can delete entry_reactions"
  on public.entry_reactions for delete to authenticated
  using (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );

drop policy if exists "Couple members can insert entry_comments" on public.entry_comments;
drop policy if exists "Couple members can delete entry_comments" on public.entry_comments;
create policy "Couple members can insert entry_comments"
  on public.entry_comments for insert to authenticated
  with check (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );
create policy "Couple members can delete entry_comments"
  on public.entry_comments for delete to authenticated
  using (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );

drop policy if exists "Couple members can insert game_prompts" on public.game_prompts;
create policy "Couple members can insert game_prompts"
  on public.game_prompts for insert to authenticated
  with check (
    (select public.is_couple_member())
    and author_key = (
      select case
        when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
        else 'vinay'
      end
    )
  );

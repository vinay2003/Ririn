-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0014: Resolve remaining auth_rls_initplan warnings cleanly
-- Uses a STABLE SECURITY INVOKER helper called via scalar subquery (select ...)
-- =============================================================================

create or replace function public.current_author_key()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when lower(coalesce(auth.jwt() ->> 'email', '')) = 'wife@untukririn.app' then 'ririn'
    else 'vinay'
  end;
$$;

revoke all on function public.current_author_key() from public, anon;
grant execute on function public.current_author_key() to authenticated;

drop policy if exists "Couple members can insert photo_reactions" on public.photo_reactions;
drop policy if exists "Couple members can delete photo_reactions" on public.photo_reactions;
create policy "Couple members can insert photo_reactions"
  on public.photo_reactions for insert to authenticated
  with check ((select public.is_couple_member()) and author_key = (select public.current_author_key()));
create policy "Couple members can delete photo_reactions"
  on public.photo_reactions for delete to authenticated
  using ((select public.is_couple_member()) and author_key = (select public.current_author_key()));

drop policy if exists "Couple members can insert photo_comments" on public.photo_comments;
drop policy if exists "Couple members can delete photo_comments" on public.photo_comments;
create policy "Couple members can insert photo_comments"
  on public.photo_comments for insert to authenticated
  with check ((select public.is_couple_member()) and author_key = (select public.current_author_key()));
create policy "Couple members can delete photo_comments"
  on public.photo_comments for delete to authenticated
  using ((select public.is_couple_member()) and author_key = (select public.current_author_key()));

drop policy if exists "Couple members can insert entry_reactions" on public.entry_reactions;
drop policy if exists "Couple members can delete entry_reactions" on public.entry_reactions;
create policy "Couple members can insert entry_reactions"
  on public.entry_reactions for insert to authenticated
  with check ((select public.is_couple_member()) and author_key = (select public.current_author_key()));
create policy "Couple members can delete entry_reactions"
  on public.entry_reactions for delete to authenticated
  using ((select public.is_couple_member()) and author_key = (select public.current_author_key()));

drop policy if exists "Couple members can insert entry_comments" on public.entry_comments;
drop policy if exists "Couple members can delete entry_comments" on public.entry_comments;
create policy "Couple members can insert entry_comments"
  on public.entry_comments for insert to authenticated
  with check ((select public.is_couple_member()) and author_key = (select public.current_author_key()));
create policy "Couple members can delete entry_comments"
  on public.entry_comments for delete to authenticated
  using ((select public.is_couple_member()) and author_key = (select public.current_author_key()));

drop policy if exists "Couple members can insert game_prompts" on public.game_prompts;
create policy "Couple members can insert game_prompts"
  on public.game_prompts for insert to authenticated
  with check ((select public.is_couple_member()) and author_key = (select public.current_author_key()));

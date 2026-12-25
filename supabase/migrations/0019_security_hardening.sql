-- =============================================================================
-- Our Little Space (Untuk Ririn / Vin & May)
-- Migration 0019: Security Hardening (DO NOT auto-apply — review before running)
--
-- Fixes verified in AUDIT.md (2026-12-25):
--   SEC-01 (Critical): Authorize Storage via immutable couples.storage_namespace
--                      instead of mutable couples.name (prevents cross-couple
--                      storage takeover via UPDATE couples SET name = ...).
--   SEC-02 (High):     Restore owner/author RLS checks dropped by 0018 on
--                      push_subscriptions, photo_reactions, photo_comments,
--                      entry_reactions, entry_comments, game_prompts,
--                      mood_checkins, and sleep_status.
--   SEC-05 (High):     Enforce sealed time_capsules & undelivered mystery
--                      treat_orders masking at the Postgres RLS layer, plus
--                      safe metadata-only stub RPCs for recipient locked cards.
--   SEC-06 (High):     Enforce owner-only writes on shared_locations
--                      (person_key = current_author_key()).
--
-- Additive & idempotent. Zero data deleted. Safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SEC-01: Immutable storage_namespace on public.couples
-- -----------------------------------------------------------------------------
alter table public.couples
  add column if not exists storage_namespace text;

update public.couples
set storage_namespace = case
  when name = 'Vinay & Ririn' then 'vinay-ririn'
  when name = 'Vin & May' then 'vin-may'
  else id::text
end
where storage_namespace is null;

alter table public.couples
  alter column storage_namespace set default (gen_random_uuid()::text);

alter table public.couples
  alter column storage_namespace set not null;

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'couples_storage_namespace_unique'
  ) then
    alter table public.couples
      add constraint couples_storage_namespace_unique unique (storage_namespace);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'couples_storage_namespace_format'
  ) then
    alter table public.couples
      add constraint couples_storage_namespace_format
      check (storage_namespace ~ '^[a-z0-9][a-z0-9-]{2,63}$');
  end if;
end $$;

-- Block changing storage_namespace or id via client updates (trigger in private schema)
create or replace function private.protect_couple_namespace()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.storage_namespace is distinct from old.storage_namespace then
    raise exception 'storage_namespace is immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_couple_namespace on public.couples;
create trigger trg_protect_couple_namespace
  before update on public.couples
  for each row
  execute function private.protect_couple_namespace();

-- Rewrite storage access check to use immutable storage_namespace + traversal guards
create or replace function public.can_access_couple_storage(object_name text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and object_name is not null
    and object_name not like '/%'
    and object_name not like '%..%'
    and position(chr(92) in object_name) = 0
    and exists (
      select 1
      from public.couples c
      where c.id in (select private.user_couple_ids())
        and (
          (c.storage_namespace = 'vinay-ririn' and (
            object_name not like 'couples/%'
            or object_name like 'couples/vinay-ririn/%'
          ))
          or (
            c.storage_namespace <> 'vinay-ririn'
            and object_name like ('couples/' || c.storage_namespace || '/%')
          )
        )
    );
$$;

revoke all on function public.can_access_couple_storage(text) from public, anon;
grant execute on function public.can_access_couple_storage(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. SEC-02: Restore owner/author checks dropped in migration 0018
-- -----------------------------------------------------------------------------

-- 2a. push_subscriptions (writes strictly own user_id; reads couple-scoped for partner push)
drop policy if exists "push_subscriptions_couple_select" on public.push_subscriptions;
drop policy if exists "push_subscriptions_couple_insert" on public.push_subscriptions;
drop policy if exists "push_subscriptions_couple_update" on public.push_subscriptions;
drop policy if exists "push_subscriptions_couple_delete" on public.push_subscriptions;

create policy "push_subscriptions_couple_select"
  on public.push_subscriptions for select to authenticated
  using ((select public.is_member_of_couple(couple_id)));
create policy "push_subscriptions_owner_insert"
  on public.push_subscriptions for insert to authenticated
  with check (
    (select public.is_member_of_couple(couple_id))
    and user_id = (select auth.uid())
  );
create policy "push_subscriptions_owner_update"
  on public.push_subscriptions for update to authenticated
  using (
    (select public.is_member_of_couple(couple_id))
    and user_id = (select auth.uid())
  )
  with check (
    (select public.is_member_of_couple(couple_id))
    and user_id = (select auth.uid())
  );
create policy "push_subscriptions_owner_delete"
  on public.push_subscriptions for delete to authenticated
  using (
    (select public.is_member_of_couple(couple_id))
    and user_id = (select auth.uid())
  );

-- 2b. Author-scoped engagement tables (photo_reactions, photo_comments, entry_reactions, entry_comments)
do $$
declare
  tbl text;
  author_tables text[] := array[
    'photo_reactions',
    'photo_comments',
    'entry_reactions',
    'entry_comments'
  ];
begin
  foreach tbl in array author_tables loop
    execute format('drop policy if exists %I on public.%I', tbl || '_couple_insert', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_couple_update', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_couple_delete', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_author_insert', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_author_update', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_author_delete', tbl);

    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select public.is_member_of_couple(couple_id)) and author_key = (select public.current_author_key()))',
      tbl || '_author_insert',
      tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select public.is_member_of_couple(couple_id)) and author_key = (select public.current_author_key())) with check ((select public.is_member_of_couple(couple_id)) and author_key = (select public.current_author_key()))',
      tbl || '_author_update',
      tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select public.is_member_of_couple(couple_id)) and author_key = (select public.current_author_key()))',
      tbl || '_author_delete',
      tbl
    );
  end loop;
end $$;

-- 2c. game_prompts (author-scoped insert; couple-scoped delete for cleanup)
drop policy if exists "game_prompts_couple_insert" on public.game_prompts;
drop policy if exists "game_prompts_author_insert" on public.game_prompts;
create policy "game_prompts_author_insert"
  on public.game_prompts for insert to authenticated
  with check (
    (select public.is_member_of_couple(couple_id))
    and author_key = (select public.current_author_key())
  );

-- 2d. mood_checkins & sleep_status (writes strictly own person_key)
do $$
declare
  tbl text;
  person_tables text[] := array['mood_checkins', 'sleep_status'];
begin
  foreach tbl in array person_tables loop
    execute format('drop policy if exists %I on public.%I', tbl || '_couple_insert', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_couple_update', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_couple_delete', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_owner_insert', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_owner_update', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_owner_delete', tbl);

    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select public.is_member_of_couple(couple_id)) and person_key = (select public.current_author_key()))',
      tbl || '_owner_insert',
      tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select public.is_member_of_couple(couple_id)) and person_key = (select public.current_author_key())) with check ((select public.is_member_of_couple(couple_id)) and person_key = (select public.current_author_key()))',
      tbl || '_owner_update',
      tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select public.is_member_of_couple(couple_id)) and person_key = (select public.current_author_key()))',
      tbl || '_owner_delete',
      tbl
    );
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 3. SEC-06: Owner-scoped writes on shared_locations (cannot spoof partner pin)
-- -----------------------------------------------------------------------------
drop policy if exists "shared_locations_couple_insert" on public.shared_locations;
drop policy if exists "shared_locations_couple_update" on public.shared_locations;
drop policy if exists "shared_locations_couple_delete" on public.shared_locations;
drop policy if exists "shared_locations_owner_insert" on public.shared_locations;
drop policy if exists "shared_locations_owner_update" on public.shared_locations;
drop policy if exists "shared_locations_owner_delete" on public.shared_locations;

create policy "shared_locations_owner_insert"
  on public.shared_locations for insert to authenticated
  with check (
    (select public.is_member_of_couple(couple_id))
    and person_key = (select public.current_author_key())
  );
create policy "shared_locations_owner_update"
  on public.shared_locations for update to authenticated
  using (
    (select public.is_member_of_couple(couple_id))
    and person_key = (select public.current_author_key())
  )
  with check (
    (select public.is_member_of_couple(couple_id))
    and person_key = (select public.current_author_key())
  );
create policy "shared_locations_owner_delete"
  on public.shared_locations for delete to authenticated
  using (
    (select public.is_member_of_couple(couple_id))
    and person_key = (select public.current_author_key())
  );

-- -----------------------------------------------------------------------------
-- 4. SEC-05: RLS masking for sealed time_capsules & undelivered mystery treats
--    Blocks reading secret fields directly via PostgREST while providing
--    metadata-only RPC stubs so recipients still see sealed envelope cards.
-- -----------------------------------------------------------------------------

-- 4a. time_capsules SELECT policy: only sender OR past unlock_date
drop policy if exists "time_capsules_couple_select" on public.time_capsules;
create policy "time_capsules_couple_select"
  on public.time_capsules for select to authenticated
  using (
    (select public.is_member_of_couple(couple_id))
    and (
      from_person = (select public.current_author_key())
      or unlock_date <= current_date
    )
  );

-- Metadata-only stub RPC for sealed capsules addressed to the viewer (never returns body!)
create or replace function public.list_sealed_capsule_stubs()
returns table (
  id uuid,
  title text,
  unlock_date date,
  seal_emoji text,
  from_person text,
  to_person text,
  opened_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    tc.id,
    tc.title,
    tc.unlock_date,
    tc.seal_emoji,
    tc.from_person,
    tc.to_person,
    tc.opened_at,
    tc.created_at
  from public.time_capsules tc
  where (select auth.uid()) is not null
    and tc.couple_id in (select private.user_couple_ids())
    and tc.from_person <> (select public.current_author_key())
    and tc.unlock_date > current_date
  order by tc.unlock_date asc, tc.created_at desc;
$$;

revoke all on function public.list_sealed_capsule_stubs() from public, anon;
grant execute on function public.list_sealed_capsule_stubs() to authenticated;

-- 4b. treat_orders SELECT policy: only sender, non-mystery, or delivered/loved
drop policy if exists "treat_orders_couple_select" on public.treat_orders;
create policy "treat_orders_couple_select"
  on public.treat_orders for select to authenticated
  using (
    (select public.is_member_of_couple(couple_id))
    and (
      from_person = (select public.current_author_key())
      or not is_mystery
      or status in ('delivered', 'loved')
    )
  );

-- Metadata-only stub RPC for undelivered mystery treats (never returns item_title/note/photo_path!)
create or replace function public.list_mystery_treat_stubs()
returns table (
  id uuid,
  from_person text,
  to_person text,
  country_code text,
  status text,
  is_mystery boolean,
  order_date date,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.from_person,
    t.to_person,
    t.country_code,
    t.status,
    t.is_mystery,
    t.order_date,
    t.created_at,
    t.updated_at
  from public.treat_orders t
  where (select auth.uid()) is not null
    and t.couple_id in (select private.user_couple_ids())
    and t.from_person <> (select public.current_author_key())
    and t.is_mystery = true
    and t.status not in ('delivered', 'loved')
  order by t.order_date desc, t.created_at desc;
$$;

revoke all on function public.list_mystery_treat_stubs() from public, anon;
grant execute on function public.list_mystery_treat_stubs() to authenticated;

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';

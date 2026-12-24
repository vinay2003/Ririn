-- =============================================================================
-- Migration 0018: Complete Multi-Couple Data Isolation (Vinay & Ririn | Vin & May)
--
-- Isolates EVERY public table + private Storage buckets ("memories", "songs")
-- by couple_id so Vin & May can NEVER read, write, list, or delete any of
-- Vinay & Ririn's private diary entries, photos, songs, voice notes, locations,
-- treats, stickers, or game history (and vice versa).
--
-- Run AFTER 0016_custom_stickers.sql and 0017_gaming_platform_core.sql.
-- Safe & idempotent — preserves all existing Vinay & Ririn rows untouched.
-- =============================================================================

-- 1. Recursion-free private helper schema + functions (defensive if 0017 ran earlier)
create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon;
grant usage on schema private to authenticated;

create or replace function private.user_couple_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.couple_id
  from public.couple_members cm
  where (select auth.uid()) is not null
    and cm.user_id = (select auth.uid());
$$;

revoke all on function private.user_couple_ids() from public;
revoke all on function private.user_couple_ids() from anon;
grant execute on function private.user_couple_ids() to authenticated;

create or replace function public.is_member_of_couple(target_couple_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and target_couple_id in (select private.user_couple_ids());
$$;

revoke all on function public.is_member_of_couple(uuid) from public;
revoke all on function public.is_member_of_couple(uuid) from anon;
grant execute on function public.is_member_of_couple(uuid) to authenticated;

create or replace function public.current_couple_id()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select id from (select private.user_couple_ids() as id) s limit 1;
$$;

revoke all on function public.current_couple_id() from public;
revoke all on function public.current_couple_id() from anon;
grant execute on function public.current_couple_id() to authenticated;

-- Slot key mapping for both couples:
--   Partner A ('vinay' slot): husband@untukririn.app (Vinay) | vin@untukmay.app (Vin)
--   Partner B ('ririn' slot): wife@untukririn.app    (Ririn) | may@untukmay.app (May)
create or replace function public.current_author_key()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when lower(coalesce((select auth.jwt() ->> 'email'), '')) in (
      'wife@untukririn.app',
      'may@untukmay.app'
    ) then 'ririn'
    else 'vinay'
  end;
$$;

revoke all on function public.current_author_key() from public;
revoke all on function public.current_author_key() from anon;
grant execute on function public.current_author_key() to authenticated;

-- Storage prefix check:
--   Vinay & Ririn (Couple #1) -> legacy root paths (NOT starting with 'couples/')
--                                or 'couples/vinay-ririn/%'
--   Vin & May     (Couple #2) -> strictly 'couples/vin-may/%' ONLY
create or replace function public.can_access_couple_storage(object_name text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.couples c
      where c.id in (select private.user_couple_ids())
        and (
          (c.name = 'Vinay & Ririn' and (
            object_name not like 'couples/%'
            or object_name like 'couples/vinay-ririn/%'
          ))
          or (c.name = 'Vin & May' and object_name like 'couples/vin-may/%')
        )
    );
$$;

revoke all on function public.can_access_couple_storage(text) from public;
revoke all on function public.can_access_couple_storage(text) from anon;
grant execute on function public.can_access_couple_storage(text) to authenticated;

-- 2. Ensure Couple #1 (Vinay & Ririn) and Couple #2 (Vin & May — Table Tennis) exist
do $$
declare
  v_c1 uuid;
  v_c2 uuid;
  v_vinay_id uuid;
  v_ririn_id uuid;
  v_vin_id uuid;
  v_may_id uuid;
begin
  select id into v_c1 from public.couples where name = 'Vinay & Ririn' limit 1;
  if v_c1 is null then
    insert into public.couples (name, anniversary_date, invite_code)
    values ('Vinay & Ririn', '2026-11-16', 'RIRIN1')
    returning id into v_c1;
  end if;

  select id into v_c2 from public.couples where name = 'Vin & May' limit 1;
  if v_c2 is null then
    insert into public.couples (name, anniversary_date, invite_code)
    values ('Vin & May', '2007-05-01', 'VINMAY')
    returning id into v_c2;
  end if;

  select id into v_vinay_id from auth.users where lower(email) = 'husband@untukririn.app' limit 1;
  select id into v_ririn_id from auth.users where lower(email) = 'wife@untukririn.app' limit 1;
  select id into v_vin_id   from auth.users where lower(email) = 'vin@untukmay.app' limit 1;
  select id into v_may_id   from auth.users where lower(email) = 'may@untukmay.app' limit 1;

  if v_vinay_id is not null then
    insert into public.couple_members (couple_id, user_id, display_name, role)
    values (v_c1, v_vinay_id, 'Vinay', 'partner_a') on conflict do nothing;
  end if;
  if v_ririn_id is not null then
    insert into public.couple_members (couple_id, user_id, display_name, role)
    values (v_c1, v_ririn_id, 'Ririn', 'partner_b') on conflict do nothing;
  end if;
  if v_vin_id is not null then
    insert into public.couple_members (couple_id, user_id, display_name, role)
    values (v_c2, v_vin_id, 'Vin', 'partner_a') on conflict do nothing;
  end if;
  if v_may_id is not null then
    insert into public.couple_members (couple_id, user_id, display_name, role)
    values (v_c2, v_may_id, 'May', 'partner_b') on conflict do nothing;
  end if;
end $$;

-- 3. Add couple_id + backfill Couple #1 + index on ALL legacy tables
do $$
declare
  v_c1 uuid;
  tbl text;
  tables text[] := array[
    'diary_entries',
    'photos',
    'comfort_notes',
    'songs',
    'shared_locations',
    'photo_reactions',
    'photo_comments',
    'entry_reactions',
    'entry_comments',
    'game_prompts',
    'game_history',
    'booth_sessions',
    'dream_items',
    'treat_orders',
    'partner_preferences',
    'love_coupons',
    'watchlist_items',
    'voice_notes',
    'couple_countdowns',
    'mood_checkins',
    'love_pulses',
    'sleep_status',
    'time_capsules',
    'life_moments',
    'couple_reminders',
    'meetup_steps',
    'savings_goals',
    'push_subscriptions',
    'custom_stickers'
  ];
begin
  select id into v_c1 from public.couples where name = 'Vinay & Ririn' limit 1;

  foreach tbl in array tables loop
    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = tbl
    ) then
      execute format(
        'alter table public.%I add column if not exists couple_id uuid references public.couples(id) on delete cascade',
        tbl
      );
      execute format(
        'update public.%I set couple_id = $1 where couple_id is null',
        tbl
      ) using v_c1;
      execute format(
        'alter table public.%I alter column couple_id set default public.current_couple_id()',
        tbl
      );
      execute format(
        'alter table public.%I alter column couple_id set not null',
        tbl
      );
      execute format(
        'create index if not exists %I on public.%I (couple_id)',
        'idx_' || tbl || '_couple_id',
        tbl
      );
    end if;
  end loop;
end $$;

-- 4. Upgrade single-couple UNIQUE / PRIMARY KEY constraints to composite (couple_id, key)
alter table public.comfort_notes drop constraint if exists comfort_notes_mood_key_key;
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'comfort_notes_couple_mood_unique'
  ) then
    alter table public.comfort_notes
      add constraint comfort_notes_couple_mood_unique unique (couple_id, mood_key);
  end if;
end $$;

alter table public.shared_locations drop constraint if exists shared_locations_person_key_key;
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'shared_locations_couple_person_unique'
  ) then
    alter table public.shared_locations
      add constraint shared_locations_couple_person_unique unique (couple_id, person_key);
  end if;
end $$;

alter table public.partner_preferences drop constraint if exists partner_preferences_pkey;
alter table public.partner_preferences
  add constraint partner_preferences_pkey primary key (couple_id, person_key);

alter table public.mood_checkins drop constraint if exists mood_checkins_pkey;
alter table public.mood_checkins
  add constraint mood_checkins_pkey primary key (couple_id, person_key);

alter table public.sleep_status drop constraint if exists sleep_status_pkey;
alter table public.sleep_status
  add constraint sleep_status_pkey primary key (couple_id, person_key);

-- 5. Replace ALL legacy table RLS policies with strict per-couple isolation
do $$
declare
  tbl text;
  pol record;
  tables text[] := array[
    'diary_entries',
    'photos',
    'comfort_notes',
    'songs',
    'shared_locations',
    'photo_reactions',
    'photo_comments',
    'entry_reactions',
    'entry_comments',
    'game_prompts',
    'game_history',
    'booth_sessions',
    'dream_items',
    'treat_orders',
    'partner_preferences',
    'love_coupons',
    'watchlist_items',
    'voice_notes',
    'couple_countdowns',
    'mood_checkins',
    'love_pulses',
    'sleep_status',
    'time_capsules',
    'life_moments',
    'couple_reminders',
    'meetup_steps',
    'savings_goals',
    'push_subscriptions',
    'custom_stickers'
  ];
begin
  foreach tbl in array tables loop
    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = tbl
    ) then
      for pol in
        select policyname from pg_policies
        where schemaname = 'public' and tablename = tbl
      loop
        execute format('drop policy if exists %I on public.%I', pol.policyname, tbl);
      end loop;

      execute format('alter table public.%I enable row level security', tbl);
      execute format('revoke all on table public.%I from anon', tbl);
      execute format('grant select, insert, update, delete on table public.%I to authenticated', tbl);

      execute format(
        'create policy %I on public.%I for select to authenticated using ((select public.is_member_of_couple(couple_id)))',
        tbl || '_couple_select',
        tbl
      );
      execute format(
        'create policy %I on public.%I for insert to authenticated with check ((select public.is_member_of_couple(couple_id)))',
        tbl || '_couple_insert',
        tbl
      );
      execute format(
        'create policy %I on public.%I for update to authenticated using ((select public.is_member_of_couple(couple_id))) with check ((select public.is_member_of_couple(couple_id)))',
        tbl || '_couple_update',
        tbl
      );
      execute format(
        'create policy %I on public.%I for delete to authenticated using ((select public.is_member_of_couple(couple_id)))',
        tbl || '_couple_delete',
        tbl
      );
    end if;
  end loop;
end $$;

-- 6. Tighten private Storage RLS ("memories" & "songs") per couple folder prefix
drop policy if exists "Couple members can view memories" on storage.objects;
drop policy if exists "Couple members can upload memories" on storage.objects;
drop policy if exists "Couple members can update memories" on storage.objects;
drop policy if exists "Couple members can delete memories" on storage.objects;
drop policy if exists "Couple members can view songs files" on storage.objects;
drop policy if exists "Couple members can upload songs files" on storage.objects;
drop policy if exists "Couple members can update songs files" on storage.objects;
drop policy if exists "Couple members can delete songs files" on storage.objects;
drop policy if exists "Couple storage select memories" on storage.objects;
drop policy if exists "Couple storage insert memories" on storage.objects;
drop policy if exists "Couple storage update memories" on storage.objects;
drop policy if exists "Couple storage delete memories" on storage.objects;
drop policy if exists "Couple storage select songs" on storage.objects;
drop policy if exists "Couple storage insert songs" on storage.objects;
drop policy if exists "Couple storage update songs" on storage.objects;
drop policy if exists "Couple storage delete songs" on storage.objects;

create policy "Couple storage select memories"
  on storage.objects for select to authenticated
  using (bucket_id = 'memories' and public.can_access_couple_storage(name));
create policy "Couple storage insert memories"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and public.can_access_couple_storage(name));
create policy "Couple storage update memories"
  on storage.objects for update to authenticated
  using (bucket_id = 'memories' and public.can_access_couple_storage(name))
  with check (bucket_id = 'memories' and public.can_access_couple_storage(name));
create policy "Couple storage delete memories"
  on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and public.can_access_couple_storage(name));

create policy "Couple storage select songs"
  on storage.objects for select to authenticated
  using (bucket_id = 'songs' and public.can_access_couple_storage(name));
create policy "Couple storage insert songs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'songs' and public.can_access_couple_storage(name));
create policy "Couple storage update songs"
  on storage.objects for update to authenticated
  using (bucket_id = 'songs' and public.can_access_couple_storage(name))
  with check (bucket_id = 'songs' and public.can_access_couple_storage(name));
create policy "Couple storage delete songs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'songs' and public.can_access_couple_storage(name));

-- 7. Seed Vin & May starter content (Table Tennis flavored! 🏓)
do $$
declare
  v_c2 uuid;
begin
  select id into v_c2 from public.couples where name = 'Vin & May' limit 1;
  if v_c2 is null then
    return;
  end if;

  insert into public.comfort_notes (couple_id, mood_key, title_id, body_id, title_en, body_en)
  values
    (v_c2, 'overthinking',
      'Tarik napas dulu ya, May 🏓',
      'Tidak apa-apa kalau pikiran sedang penuh. Seperti reli panjang di meja ping pong, kita ambil satu poin demi satu poin dengan tenang bersama.',
      'Take one calm breath first, May 🏓',
      'It is completely okay when your mind feels crowded. Just like a long rally at the table, we take it one point at a time — calm and together.'),
    (v_c2, 'tired_home',
      'Istirahat sebentar, juara kita 🏓',
      'Hari ini kamu sudah berjuang hebat. Letakkan raketmu sebentar, minum air hangat, dan biarkan dirimu istirahat tanpa rasa bersalah.',
      'Rest for a while, champion 🏓',
      'You gave today your very best. Put the paddle down, sip some warm water, and let yourself rest with zero guilt.'),
    (v_c2, 'missing_me',
      'Aku juga rindu kamu, May 🏓',
      'Kapan pun kamu kangen, kirim pesan saja — tidak pernah mengganggu. Kita selalu satu tim, di dalam maupun di luar meja!',
      'I am missing you too, May 🏓',
      'Whenever you miss me, drop a message — you never disturb me. Same team forever, on and off the table!')
  on conflict (couple_id, mood_key) do nothing;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'custom_stickers'
  ) then
    insert into public.custom_stickers (couple_id, kind, label, shortcode, emoji_char, style_tag, bg_color, author_key)
    select v_c2, v.kind, v.label, v.shortcode, v.emoji_char, v.style_tag, v.bg_color, v.author_key
    from (values
      ('emoji', 'Ping Pong!', 'pingpong', '🏓', 'gold', '#fef3c7', 'vinay'),
      ('emoji', 'Match Point', 'matchpoint', '🏆', 'blush', '#fce7f3', 'vinay'),
      ('emoji', 'Nice Smash!', 'smash', '⚡', 'lavender', '#ede9fe', 'ririn'),
      ('emoji', 'Love U', 'loveu', '💛', 'gold', '#fef3c7', 'ririn'),
      ('emoji', 'Rematch?', 'rematch', '🔥', 'sakura', '#ffe4e6', 'vinay'),
      ('emoji', '1 May 07', '1may07', '💍', 'gold', '#fdf2f8', 'vinay')
    ) as v(kind, label, shortcode, emoji_char, style_tag, bg_color, author_key)
    where not exists (
      select 1 from public.custom_stickers s
      where s.couple_id = v_c2 and s.shortcode = v.shortcode
    );
  end if;
end $$;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';

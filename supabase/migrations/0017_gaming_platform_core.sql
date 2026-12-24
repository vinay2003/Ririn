-- =============================================================================
-- Untuk Ririn — Couple Gaming Platform Core Schema
-- Migration 0017: Multi-couple rooms, authoritative sessions, blind secrets,
--                 scores ledger, achievements & daily challenges.
-- Additive & idempotent — preserves all existing 0001..0016 tables & rows.
-- =============================================================================

-- 1. Couples & Members (Multi-tenant ready, Couple #1 = Vinay & Ririn)
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  anniversary_date date,
  invite_code text unique check (invite_code is null or char_length(invite_code) between 6 and 16),
  created_at timestamptz not null default now()
);

create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 40),
  role text not null check (role in ('partner_a', 'partner_b')),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create index if not exists idx_couple_members_user_id
  on public.couple_members (user_id);

-- Helper schema & SECURITY DEFINER lookup (non-exposed schema) to prevent
-- infinite RLS recursion on public.couple_members.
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

-- Helper function (SECURITY INVOKER, locked search_path, recursion-free)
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

alter table public.couples enable row level security;
alter table public.couple_members enable row level security;

drop policy if exists "Members read own couple" on public.couples;
drop policy if exists "Members update own couple" on public.couples;
create policy "Members read own couple"
  on public.couples for select to authenticated
  using ((select public.is_member_of_couple(id)));
create policy "Members update own couple"
  on public.couples for update to authenticated
  using ((select public.is_member_of_couple(id)))
  with check ((select public.is_member_of_couple(id)));

drop policy if exists "Members read own couple_members" on public.couple_members;
drop policy if exists "Users update own member profile" on public.couple_members;
create policy "Members read own couple_members"
  on public.couple_members for select to authenticated
  using ((select public.is_member_of_couple(couple_id)));
create policy "Users update own member profile"
  on public.couple_members for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on table public.couples from anon;
revoke all on table public.couple_members from anon;
grant select, update on table public.couples to authenticated;
grant select, update on table public.couple_members to authenticated;

-- 2. Games Catalog Metadata
create table if not exists public.games (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  category text not null check (category in ('romantic', 'fun', 'competitive', 'date_night')),
  title_en text not null,
  title_id text not null,
  min_players int not null default 1 check (min_players between 1 and 4),
  max_players int not null default 2 check (max_players between 1 and 4),
  avg_minutes int not null default 5 check (avg_minutes between 1 and 120),
  supports_solo boolean not null default false,
  supports_local boolean not null default false,
  supports_online boolean not null default true,
  is_active boolean not null default true,
  sort_order int not null default 100
);

alter table public.games enable row level security;
drop policy if exists "Authenticated read games" on public.games;
create policy "Authenticated read games"
  on public.games for select to authenticated
  using (true);
revoke all on table public.games from anon;
grant select on table public.games to authenticated;

-- 3. Game Questions / Prompt Bank
create table if not exists public.game_questions (
  id uuid primary key default gen_random_uuid(),
  game_slug text not null references public.games(slug) on delete cascade,
  couple_id uuid references public.couples(id) on delete cascade,
  pack_key text not null default 'sweet',
  kind text not null default 'prompt',
  prompt_en text not null check (char_length(trim(prompt_en)) between 1 and 500),
  prompt_id text not null check (char_length(trim(prompt_id)) between 1 and 500),
  payload_json jsonb not null default '{}'::jsonb,
  is_adult boolean not null default false,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_game_questions_game_slug on public.game_questions (game_slug);
create index if not exists idx_game_questions_couple_id on public.game_questions (couple_id);
create index if not exists idx_game_questions_created_by on public.game_questions (created_by);

alter table public.game_questions enable row level security;
drop policy if exists "Read public or own couple questions" on public.game_questions;
drop policy if exists "Insert own couple questions" on public.game_questions;
drop policy if exists "Delete own couple questions" on public.game_questions;
create policy "Read public or own couple questions"
  on public.game_questions for select to authenticated
  using (couple_id is null or (select public.is_member_of_couple(couple_id)));
create policy "Insert own couple questions"
  on public.game_questions for insert to authenticated
  with check (couple_id is not null and (select public.is_member_of_couple(couple_id)));
create policy "Delete own couple questions"
  on public.game_questions for delete to authenticated
  using (couple_id is not null and (select public.is_member_of_couple(couple_id)));
revoke all on table public.game_questions from anon;
grant select, insert, delete on table public.game_questions to authenticated;

-- 4. Private Couple Game Rooms
create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  couple_id uuid not null references public.couples(id) on delete cascade,
  game_slug text not null references public.games(slug) on delete cascade,
  host_user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null default 'online' check (mode in ('online', 'local', 'solo')),
  status text not null default 'lobby' check (status in ('lobby', 'active', 'finished', 'expired')),
  settings_json jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

create index if not exists idx_game_rooms_couple_id on public.game_rooms (couple_id);
create index if not exists idx_game_rooms_game_slug on public.game_rooms (game_slug);
create index if not exists idx_game_rooms_host_user_id on public.game_rooms (host_user_id);

alter table public.game_rooms enable row level security;
drop policy if exists "Members manage own couple rooms" on public.game_rooms;
create policy "Members manage own couple rooms"
  on public.game_rooms for all to authenticated
  using ((select public.is_member_of_couple(couple_id)))
  with check ((select public.is_member_of_couple(couple_id)));
revoke all on table public.game_rooms from anon;
grant select, insert, update, delete on table public.game_rooms to authenticated;

-- 5. Authoritative Game Sessions & Players
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.game_rooms(id) on delete set null,
  couple_id uuid not null references public.couples(id) on delete cascade,
  game_slug text not null references public.games(slug) on delete cascade,
  mode text not null default 'online' check (mode in ('online', 'local', 'solo')),
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  current_turn_user_id uuid references auth.users(id) on delete set null,
  round_number int not null default 1 check (round_number >= 1),
  total_rounds int not null default 1 check (total_rounds >= 1),
  state_json jsonb not null default '{}'::jsonb,
  state_version int not null default 1 check (state_version >= 1),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists idx_game_sessions_couple_ended on public.game_sessions (couple_id, ended_at desc);
create index if not exists idx_game_sessions_room_id on public.game_sessions (room_id);
create index if not exists idx_game_sessions_game_slug on public.game_sessions (game_slug);
create index if not exists idx_game_sessions_turn_user on public.game_sessions (current_turn_user_id);

alter table public.game_sessions enable row level security;
drop policy if exists "Members read own couple sessions" on public.game_sessions;
drop policy if exists "Members insert own couple sessions" on public.game_sessions;
drop policy if exists "Members update own couple sessions" on public.game_sessions;
create policy "Members read own couple sessions"
  on public.game_sessions for select to authenticated
  using ((select public.is_member_of_couple(couple_id)));
create policy "Members insert own couple sessions"
  on public.game_sessions for insert to authenticated
  with check ((select public.is_member_of_couple(couple_id)));
create policy "Members update own couple sessions"
  on public.game_sessions for update to authenticated
  using ((select public.is_member_of_couple(couple_id)))
  with check ((select public.is_member_of_couple(couple_id)));
revoke all on table public.game_sessions from anon;
grant select, insert, update on table public.game_sessions to authenticated;

create table if not exists public.game_session_players (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score int not null default 0,
  is_winner boolean not null default false,
  is_ready boolean not null default false,
  metrics_json jsonb not null default '{}'::jsonb,
  primary key (session_id, user_id)
);

create index if not exists idx_game_session_players_user_id on public.game_session_players (user_id);

alter table public.game_session_players enable row level security;
drop policy if exists "Members read session players" on public.game_session_players;
drop policy if exists "Users manage own ready state" on public.game_session_players;
drop policy if exists "Users update own ready state" on public.game_session_players;
create policy "Members read session players"
  on public.game_session_players for select to authenticated
  using (exists (
    select 1 from public.game_sessions gs
    where gs.id = session_id and (select public.is_member_of_couple(gs.couple_id))
  ));
create policy "Users manage own ready state"
  on public.game_session_players for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and (select public.is_member_of_couple(gs.couple_id))
    )
  );
create policy "Users update own ready state"
  on public.game_session_players for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and (select public.is_member_of_couple(gs.couple_id))
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and (select public.is_member_of_couple(gs.couple_id))
    )
  );
revoke all on table public.game_session_players from anon;
grant select, insert, update on table public.game_session_players to authenticated;

-- 6. Blind-Commit Secret Vault (blocks opponent peeking before reveal!)
create table if not exists public.game_session_secrets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  round_number int not null check (round_number >= 1),
  user_id uuid not null references auth.users(id) on delete cascade,
  secret_json jsonb not null,
  revealed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, round_number, user_id)
);

create index if not exists idx_game_session_secrets_user_id on public.game_session_secrets (user_id);

alter table public.game_session_secrets enable row level security;
drop policy if exists "Owner or revealed read secret" on public.game_session_secrets;
drop policy if exists "Owner inserts own secret" on public.game_session_secrets;
create policy "Owner or revealed read secret"
  on public.game_session_secrets for select to authenticated
  using (
    exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and (select public.is_member_of_couple(gs.couple_id))
    )
    and (user_id = (select auth.uid()) or revealed = true)
  );
create policy "Owner inserts own secret"
  on public.game_session_secrets for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.game_sessions gs
      where gs.id = session_id and (select public.is_member_of_couple(gs.couple_id))
    )
  );
revoke all on table public.game_session_secrets from anon;
grant select, insert on table public.game_session_secrets to authenticated;

-- 7. Score Ledger (read-only for clients — server-authoritative writes!)
create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  session_id uuid references public.game_sessions(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  game_slug text not null references public.games(slug) on delete cascade,
  points int not null default 0 check (points between 0 and 1000),
  outcome text not null check (outcome in ('win', 'loss', 'draw', 'coop')),
  recorded_at timestamptz not null default now()
);

create index if not exists idx_game_scores_couple_recorded on public.game_scores (couple_id, recorded_at desc);
create index if not exists idx_game_scores_user_id on public.game_scores (user_id);
create index if not exists idx_game_scores_session_id on public.game_scores (session_id);
create index if not exists idx_game_scores_game_slug on public.game_scores (game_slug);

alter table public.game_scores enable row level security;
drop policy if exists "Members read own couple scores" on public.game_scores;
create policy "Members read own couple scores"
  on public.game_scores for select to authenticated
  using ((select public.is_member_of_couple(couple_id)));
revoke all on table public.game_scores from anon;
grant select on table public.game_scores to authenticated;

-- 8. Achievements & Daily Challenges
create table if not exists public.achievements (
  key text primary key,
  category text not null check (category in ('streak', 'mastery', 'romantic', 'competitive', 'night_owl')),
  title_en text not null,
  title_id text not null,
  description_en text not null,
  description_id text not null,
  icon text not null default '🏆',
  target_value int not null default 1 check (target_value >= 1)
);

alter table public.achievements enable row level security;
drop policy if exists "Authenticated read achievements" on public.achievements;
create policy "Authenticated read achievements"
  on public.achievements for select to authenticated using (true);
revoke all on table public.achievements from anon;
grant select on table public.achievements to authenticated;

create table if not exists public.couple_achievements (
  couple_id uuid not null references public.couples(id) on delete cascade,
  achievement_key text not null references public.achievements(key) on delete cascade,
  progress int not null default 0,
  unlocked_at timestamptz,
  primary key (couple_id, achievement_key)
);

create index if not exists idx_couple_achievements_key on public.couple_achievements (achievement_key);

alter table public.couple_achievements enable row level security;
drop policy if exists "Members read own achievements" on public.couple_achievements;
create policy "Members read own achievements"
  on public.couple_achievements for select to authenticated
  using ((select public.is_member_of_couple(couple_id)));
revoke all on table public.couple_achievements from anon;
grant select on table public.couple_achievements to authenticated;

create table if not exists public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_date date not null unique,
  game_slug text references public.games(slug) on delete set null,
  prompt_en text not null,
  prompt_id text not null,
  payload_json jsonb not null default '{}'::jsonb
);

create index if not exists idx_daily_challenges_game_slug on public.daily_challenges (game_slug);

alter table public.daily_challenges enable row level security;
drop policy if exists "Authenticated read daily challenges" on public.daily_challenges;
create policy "Authenticated read daily challenges"
  on public.daily_challenges for select to authenticated using (true);
revoke all on table public.daily_challenges from anon;
grant select on table public.daily_challenges to authenticated;

create table if not exists public.daily_challenge_logs (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  challenge_id uuid not null references public.daily_challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  response_text text not null default '' check (char_length(response_text) <= 500),
  media_path text check (media_path is null or char_length(media_path) <= 500),
  completed_at timestamptz not null default now(),
  unique (couple_id, challenge_id, user_id)
);

create index if not exists idx_daily_challenge_logs_challenge on public.daily_challenge_logs (challenge_id);
create index if not exists idx_daily_challenge_logs_user on public.daily_challenge_logs (user_id);

alter table public.daily_challenge_logs enable row level security;
drop policy if exists "Members read own daily logs" on public.daily_challenge_logs;
drop policy if exists "Members insert own daily logs" on public.daily_challenge_logs;
create policy "Members read own daily logs"
  on public.daily_challenge_logs for select to authenticated
  using ((select public.is_member_of_couple(couple_id)));
create policy "Members insert own daily logs"
  on public.daily_challenge_logs for insert to authenticated
  with check ((select public.is_member_of_couple(couple_id)) and user_id = (select auth.uid()));
revoke all on table public.daily_challenge_logs from anon;
grant select, insert on table public.daily_challenge_logs to authenticated;

-- 9. Seed Starter Achievements Catalog
insert into public.achievements (key, category, title_en, title_id, description_en, description_id, icon, target_value)
values
  ('first_match', 'mastery', 'First Game Night', 'Malam Game Pertama', 'Finish your first game together.', 'Selesaikan game pertama kalian berdua.', '🎮', 1),
  ('ten_games', 'mastery', 'Playful Duo', 'Duo Seru', 'Complete 10 rounds together.', 'Selesaikan 10 ronde bersama.', '🏅', 10),
  ('streak_3', 'streak', '3-Day Spark', 'Api 3 Hari', 'Keep a 3-day couple streak.', 'Pertahankan streak pasangan 3 hari.', '🔥', 3),
  ('streak_7', 'streak', 'Golden Week', 'Minggu Emas', 'Keep a 7-day couple streak.', 'Pertahankan streak pasangan 7 hari.', '💛', 7),
  ('all_categories', 'romantic', 'Explorer Hearts', 'Penjelajah Hati', 'Play at least 1 game from all 4 categories.', 'Mainkan minimal 1 game dari 4 kategori.', '🧭', 4),
  ('memory_master', 'competitive', 'Sharp Memories', 'Memori Tajam', 'Win a Memory Match game together.', 'Menangkan permainan Cocokkan Memori.', '🃏', 1),
  ('night_owl', 'night_owl', 'Late Night Date', 'Kencan Tengah Malam', 'Play a game together after 22:00.', 'Main bareng lewat jam 22:00 malam.', '🌙', 1)
on conflict (key) do nothing;

-- 10. Auto-link existing Vinay & Ririn accounts as Couple #1 (idempotent!)
do $$
declare
  v_couple_id uuid;
  v_vinay_id uuid;
  v_ririn_id uuid;
begin
  select id into v_vinay_id from auth.users where lower(email) = 'husband@untukririn.app' limit 1;
  select id into v_ririn_id from auth.users where lower(email) = 'wife@untukririn.app' limit 1;

  if v_vinay_id is not null or v_ririn_id is not null then
    select id into v_couple_id from public.couples where name = 'Vinay & Ririn' limit 1;
    if v_couple_id is null then
      insert into public.couples (name, anniversary_date, invite_code)
      values ('Vinay & Ririn', '2026-11-16', 'RIRIN1')
      returning id into v_couple_id;
    end if;

    if v_vinay_id is not null then
      insert into public.couple_members (couple_id, user_id, display_name, role)
      values (v_couple_id, v_vinay_id, 'Vinay', 'partner_a')
      on conflict do nothing;
    end if;

    if v_ririn_id is not null then
      insert into public.couple_members (couple_id, user_id, display_name, role)
      values (v_couple_id, v_ririn_id, 'Ririn', 'partner_b')
      on conflict do nothing;
    end if;
  end if;
end $$;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';

# API, Database & Real-Time Event Plan

**Audit Date:** 2026-12-24  
**Principle:** Additive migrations only (`0017+`). Preserve all existing `0001`–`0016` tables and data. Zero client-trusted scores or leaked secret answers.

---

## 1. Proposed Database Models (Additive Migration `0017_gaming_platform_core.sql`)

### A. Multi-Couple Identity (Backward Compatible)
- **`public.couples`**
  - `id uuid pk default gen_random_uuid()`
  - `name text not null` (e.g., `"Vinay & Ririn"`)
  - `anniversary_date date`
  - `invite_code text unique` (optional couple pairing code)
  - `created_at timestamptz default now()`
- **`public.couple_members`**
  - `couple_id uuid fk -> couples(id) on delete cascade`
  - `user_id uuid fk -> auth.users(id) on delete cascade`
  - `display_name text not null`
  - `role text check (role in ('partner_a', 'partner_b'))`
  - `avatar_url text`
  - `joined_at timestamptz default now()`
  - `primary key (couple_id, user_id)`

### B. Games & Question Catalog
- **`public.games`**
  - `slug text pk` (e.g., `'truth-or-dare'`, `'connect-four'`)
  - `category text check (category in ('romantic', 'fun', 'competitive', 'date_night'))`
  - `title_en text`, `title_id text`, `description_en text`, `description_id text`
  - `min_players int`, `max_players int`, `avg_minutes int`
  - `supports_solo bool`, `supports_local bool`, `supports_online bool`
  - `is_active bool default true`, `sort_order int`
- **`public.game_questions`**
  - `id uuid pk`, `game_slug text fk -> games(slug)`
  - `couple_id uuid null fk -> couples(id)` (`NULL` = built-in platform question; non-null = couple custom question!)
  - `pack_key text` (`'sweet'`, `'deep'`, `'fun'`, `'travel'`, `'japan'`, `'food'`, `'optin_18'`)
  - `kind text` (`'truth'`, `'dare'`, `'wyr'`, `'trivia'`, `'movie'`, `'word'`, `'nhie'`, `'this_that'`, `'likely'`, `'sentence'`)
  - `prompt_en text`, `prompt_id text`
  - `payload_json jsonb` (options A/B, clues array, movie answer, emoji hints)
  - `is_adult bool default false`
  - `created_by uuid fk -> auth.users(id)`

### C. Rooms, Sessions & Anti-Cheat Secrets
- **`public.game_rooms`**
  - `id uuid pk`
  - `code text unique not null` (6-char uppercase alphanumeric, no ambiguous `0/O/1/I`)
  - `couple_id uuid fk -> couples(id)`
  - `game_slug text fk -> games(slug)`
  - `host_user_id uuid fk -> auth.users(id)`
  - `mode text check (mode in ('online', 'local', 'solo'))`
  - `status text check (status in ('lobby', 'active', 'finished', 'expired'))`
  - `settings_json jsonb` (`{ consentMode: true, pack: 'sweet', rounds: 10 }`)
  - `expires_at timestamptz not null`
  - `created_at timestamptz default now()`
- **`public.game_sessions`**
  - `id uuid pk`, `room_id uuid fk -> game_rooms(id) on delete set null`
  - `couple_id uuid fk -> couples(id)`
  - `game_slug text fk -> games(slug)`
  - `mode text check (mode in ('online', 'local', 'solo'))`
  - `status text check (status in ('active', 'completed', 'abandoned'))`
  - `current_turn_user_id uuid null fk -> auth.users(id)`
  - `round_number int default 1`, `total_rounds int`
  - `state_json jsonb not null default '{}'::jsonb` (authoritative board/deck snapshot for refresh/reconnect)
  - `state_version int not null default 1` (optimistic concurrency lock!)
  - `started_at timestamptz default now()`, `ended_at timestamptz`
- **`public.game_session_players`**
  - `session_id uuid fk -> game_sessions(id) on delete cascade`
  - `user_id uuid fk -> auth.users(id)`
  - `score int not null default 0` (computed **server-side only!**)
  - `is_winner bool default false`
  - `is_ready bool default false`
  - `metrics_json jsonb` (reaction avg ms, matches count, moves, streak)
  - `primary key (session_id, user_id)`
- **`public.game_session_secrets`** *(Blind-commit & secret answer vault — RLS blocks reading partner's row until revealed!)*
  - `id uuid pk`
  - `session_id uuid fk -> game_sessions(id) on delete cascade`
  - `round_number int not null`
  - `user_id uuid fk -> auth.users(id)`
  - `secret_json jsonb not null`
  - `revealed boolean not null default false`
  - `unique (session_id, round_number, user_id)`

### D. Scores, Achievements & Daily Challenges
- **`public.game_scores`** *(Immutable ledger for leaderboards & analytics)*
  - `id uuid pk`, `couple_id uuid`, `session_id uuid`, `user_id uuid`, `game_slug text`, `points int`, `outcome text check (outcome in ('win', 'loss', 'draw', 'coop'))`, `recorded_at timestamptz default now()`
- **`public.achievements`** *(Catalog)*
  - `key text pk`, `category text`, `title_en text`, `title_id text`, `description_en text`, `description_id text`, `icon text`, `target_value int`
- **`public.couple_achievements`**
  - `couple_id uuid`, `achievement_key text fk -> achievements(key)`, `progress int default 0`, `unlocked_at timestamptz null`, `primary key (couple_id, achievement_key)`
- **`public.daily_challenges`**
  - `id uuid pk`, `challenge_date date unique not null`, `game_slug text null`, `prompt_en text`, `prompt_id text`, `payload_json jsonb`
- **`public.daily_challenge_logs`**
  - `id uuid pk`, `couple_id uuid`, `challenge_id uuid fk -> daily_challenges(id)`, `user_id uuid`, `response_text text`, `media_path text null`, `completed_at timestamptz default now()`, `unique (couple_id, challenge_id, user_id)`

### E. RLS & Indexing Rules
- Enable RLS on **every** table; `revoke all from anon`.
- Use helper `public.is_member_of_couple(couple_id)` (`STABLE SECURITY INVOKER`, `search_path = ''`) wrapped as `(select public.is_member_of_couple(couple_id))` to keep **0 `auth_rls_initplan` warnings**.
- Strictly owner-read RLS on `game_session_secrets`: `using (user_id = (select auth.uid()) or revealed = true)`.
- **Server-only inserts/updates** on `game_scores` and `couple_achievements` (via validated Postgres RPC or server-side service action — clients cannot directly write scores!).
- Index every FK (`couple_id`, `user_id`, `session_id`, `game_slug`, `room_id`) + `(couple_id, ended_at desc)` for fast stats charts.

---

## 2. API Endpoints & Server Actions Contract

Use **Next.js Server Actions** for internal mutations and **REST Route Handlers** where external webhooks/beacons/caching benefit:

| Endpoint / Action | Method | Auth & Validation | Responsibility |
|-------------------|--------|-------------------|----------------|
| `POST /api/rooms` | POST | Auth + Zod + RateLimit | Create room, generate unique 6-char code, optionally trigger Web Push invite |
| `POST /api/rooms/join` | POST | Auth + Zod + RateLimit | Validate code + expiry + couple membership, attach player |
| `GET /api/rooms/[code]` | GET | Auth + Room member | Fetch lobby/session snapshot for refresh & reconnect |
| `POST /api/sessions/[id]/ready` | POST | Auth + Member | Toggle ready; auto-transitions to `active` when both ready |
| `POST /api/sessions/[id]/action` | POST | Auth + Member + Turn + `state_version` | **Authoritative move engine**: validates move/secret/answer, increments `state_version`, reveals secrets when both commit, computes winner/scores & achievements atomically |
| `POST /api/sessions/[id]/rematch` | POST | Auth + Member | Creates linked fresh session swapping starter player |
| `GET /api/stats/summary?range=30d` | GET | Auth + Couple member | Returns aggregated real data for all 10 charts (zero raw secrets) |
| `POST /api/daily/complete` | POST | Auth + Couple member | Idempotently logs daily completion & recomputes couple streak |
| `GET /api/achievements` | GET | Auth + Couple member | Returns full catalog + couple progress/unlocks |
| *(Existing)* `/api/push/subscribe`, `/api/push/test` | GET/POST/DELETE | Auth + HTTPS endpoint check | Reused for room invites & daily challenge nudges |

---

## 3. Real-Time Event Contract (Supabase Realtime)

**Channel naming:** `private-room:<CODE>` (scoped per active room, never global!).

### Presence Payload
```json
{
  "userId": "uuid",
  "displayName": "Ririn",
  "ready": true,
  "onlineAt": "2026-12-24T04:00:00Z"
}
```

### Broadcast Events (All Treated as Untrusted Ephemeral Signals!)
| Event | Direction | Payload | Purpose |
|-------|-----------|---------|---------|
| `state_updated` | Host/Server trigger → Both | `{ sessionId, stateVersion }` | Tells clients to pull fresh authoritative snapshot from server (no secret leaks!) |
| `wheel_spin` | Active player → Partner | `{ spinId, targetIndex, mode }` | Synchronized wheel animation matching server-chosen `targetIndex` |
| `canvas_stroke` | Drawer → Guesser | `{ strokes: [{ x, y, c, w, type }] }` | Normalized `0..1` drawing strokes throttled to ~30Hz |
| `canvas_clear` | Drawer → Guesser | `{}` | Clears partner canvas |
| `typing` | Sender → Partner | `{ isTyping: boolean }` | Live typing indicator |
| `reaction` | Either → Both | `{ emoji, stickerId? }` | Floating emoji / custom sticker celebration |
| `chat_msg` | Either → Both | `{ id, from, text, time }` | Quick in-room chat (sanitized plain text + `[sticker:<uuid>]`) |
| `rematch_invite` | Either → Partner | `{ nextRoomCode }` | Smooth one-tap rematch jump |

**Critical Security Rule:** Broadcast messages **never** carry unrevealed secret answers, secret numbers, scores, or admin commands. All authoritative state transitions go through Postgres/Server validation.

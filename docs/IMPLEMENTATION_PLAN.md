# Detailed Implementation Roadmap — Couple Gaming Platform

**Audit Date:** 2026-12-24  
**Strategy:** Incremental, zero-downtime phases built on the existing Next.js 16 + Supabase codebase. Each phase ends with `tsc`, `eslint`, `next build`, tests, and a clean git commit.

**Total Estimated Effort (1 Senior Engineer):** ~5–7 weeks (or ~14–18 focused milestones).

---

## Phase 1: Existing Architecture Cleanup & Prerequisites (2–3 days)
**Goal:** Eliminate blockers, apply pending migrations, fix semantic color traps, and split oversized modules safely.

- **Features / Tasks:**
  - Apply pending `supabase/migrations/0016_custom_stickers.sql` on Supabase.
  - Add invariant color tokens (`--ink-fixed`, `--cream-fixed`, category colors) in `app/globals.css`.
  - Add reusable UI primitives in `components/ui/`: `card.tsx`, `badge.tsx`, `tabs.tsx`, `progress.tsx`, `switch.tsx`.
  - Localize `app/error.tsx` & `app/not-found.tsx` (ID/EN).
  - Add lightweight layout query scoping so `/play/*` doesn't fetch unrelated keepsake tables unnecessarily.
  - Install approved devDeps (`vitest`, `@playwright/test`) after user review.
- **Files Modified/Created:** `app/globals.css`, `components/ui/{card,badge,tabs,progress,switch}.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/(app)/layout.tsx`, `lib/i18n/{id,en}.ts`.
- **DB / Backend:** Run `0016_custom_stickers.sql` only (no destructive changes).
- **Testing:** Verify existing routes, light/dark parity, `tsc`, `lint`, `build`.
- **Risks:** CSS variable collisions during light/dark toggle — mitigate with visual checks across all 5 palettes.
- **Done Criteria:** All existing keepsake features work identically + zero contrast bugs + pending sticker table returns HTTP 401 anon.

---

## Phase 2: Gaming Hub UI/UX Redesign & Navigation (3–4 days)
**Goal:** Transform `/play` from a single game screen into the **Couple Gaming Lounge** shell (15-screen IA foundation) with clean lazy routes.

- **Features / Tasks:**
  - Build Gaming Hub Home (`/play`) with Daily Challenge Hero, Resume Room banner, Quick Play strip, Category Shelf, Partner Online pill.
  - Build Explore Games (`/play/explore`) with Search + Category / Mode / Duration filters.
  - Build Category pages (`/play/categories/[slug]`).
  - Build clean dynamic game cover artwork (lightweight SVG/gradient cards with category accents — zero heavy raster assets!).
  - Keep Sidebar clean (single `Play & Games 🎮` entry linking to `/play`, avoiding sidebar bloat!).
- **Files Created:** `app/(app)/play/page.tsx` (updated hub), `app/(app)/play/explore/page.tsx`, `app/(app)/play/categories/[slug]/page.tsx`, `components/game/hub/*.tsx`, `components/game/game-card.tsx`.
- **DB / Backend:** Seed `public.games` metadata catalog (24+ games) — or serve static registry until Phase 3 DB lands.
- **Testing:** Responsive checks (`320px`, `375px`, `430px`, `768px`, `1280px`, `1440px`), filter/search logic unit tests.
- **Risks:** Breaking direct links to Truth or Dare — redirect or link cleanly at `/play/truth-or-dare`.
- **Done Criteria:** All 24 games browseable with real routes, rules previews, and accurate `Coming Soon` vs `Playable` badges *only during transition* (removed once shipped!).

---

## Phase 3: Reusable Game Engine & Core DB Schema (4–5 days)
**Goal:** Build shared infrastructure so every game plugs in cleanly with zero duplicated boilerplate.

- **Features / Tasks:**
  - Additive migration `0017_gaming_platform_core.sql` (`couples`, `couple_members`, `games`, `game_questions`, `game_rooms`, `game_sessions`, `game_session_players`, `game_session_secrets`, `game_scores`, `achievements`, `couple_achievements`, `daily_challenges`, `daily_challenge_logs`).
  - Seed Couple #1 (Vinay & Ririn) automatically from existing auth users — **zero data loss**.
  - Build `components/game/engine/` (`game-registry.ts`, `game-frame.tsx`, `use-game-room.ts`, `room-lobby.tsx`, `turn-indicator.tsx`, `countdown-timer.tsx`, `game-results-modal.tsx`, `game-sound.ts`, `types.ts`).
  - Build `lib/game-rules/` pure TypeScript rule engines (easy to unit test!).
  - Build server actions / API routes for room create/join/ready/start/move/complete.
- **Files Created:** `supabase/migrations/0017_gaming_platform_core.sql`, `lib/actions/rooms.ts`, `lib/actions/sessions.ts`, `lib/game-rules/*.ts`, `components/game/engine/*.tsx`.
- **Dependencies:** None new (reuses Supabase + Zod + Framer Motion).
- **Testing:** Unit tests for state transitions, room-code generation, RLS anon + cross-couple isolation SQL checks.
- **Risks:** RLS complexity when adding `couple_id` alongside existing single-couple tables — mitigate by keeping existing tables untouched in Phase 3 and scoping strictly new gaming tables to `couple_id`.
- **Done Criteria:** Two test accounts can create room → share code → join lobby → mark ready → start → persist state → survive page refresh.

---

## Phase 4: First 8 Romantic & Fun Games (6–8 days)
**Goal:** Migrate Truth or Dare + ship the first wave of high-engagement games!

- **Frontend-First / Hybrid Batch (works immediately in Local & Online):**
  1. **Truth or Dare** (migrated onto `GameFrame` + `Consent Mode` / `Strict Party Mode` toggle!)
  2. **Would You Rather?**
  3. **Spin the Love Wheel** (reuses `SpinWheel` + customizable slices + coupon/reminder shortcut)
  4. **This or That** (5s rapid-fire streak duel)
  5. **Who Is More Likely To?**
  6. **Never Have I Ever** (5-heart elimination)
  7. **Love Quiz** (curated bilingual packs)
  8. **Memory Match** (Icons OR **live photos from `/gallery`!**)
- **Content Safety:** Curate bilingual (`ID`/`EN`), warm, age-appropriate prompt banks in `supabase/migrations/0018_game_questions_seed.sql`.
- **Testing:** Pure rule unit tests + dual-browser Playwright tests for blind reveal & rematch.
- **Risks:** Prompt quality/repetition — add non-repeating shuffle tracked per `couple_id`.
- **Done Criteria:** All 8 games fully playable end-to-end with real persistence, results modal, rematch, and mobile `100dvh` fit.

---

## Phase 5: Remaining 16+ Playable Games (10–14 days)
**Goal:** Complete the full **24-game catalog** (split into two crisp sub-waves!).

- **Wave 5A — Romantic & Creative (Frontend + Hybrid):**
  9. **Complete My Sentence** (saves quote to Diary!)
  10. **Emoji Love Story** (powered by `EmojiStickerPicker`!)
  11. **Guess the Movie** (links to Watchlist!)
  12. **Rapid Fire Questions** (60s hot-seat)
  13. **Love Compatibility Challenge** (real breakdown mini-chart)
- **Wave 5B — Backend-Authoritative Multiplayer & Daily/Date:**
  14. **How Well Do You Know Your Partner?** (server-blind answers)
  15. **Guess My Answer** (server-blind predictions)
  16. **Word Association** (server duplicate check + 7s timer)
  17. **Tic Tac Toe** (`3×3` + smart Bot + Online PvP)
  18. **Rock Paper Scissors** (+ Love Edition, server blind commit)
  19. **Connect Four** (`7×6` gravity board + Bot + Online PvP)
  20. **Reaction Speed Challenge** (random delay + false-start + PB ms)
  21. **Number Guess Battle** (server-held secret number + range slider)
  22. **Draw and Guess** (HTML5 Canvas normalized stroke sync + Gallery save)
  23. **Virtual Date Night** (4-stage guided session bridging `/dates`, `/treats`, `/diary`)
  24. **Daily Couple Challenge** (UTC rotation + couple streak engine)
- **Optional Bonus:** #25 Song Lyric Challenge, #26 Purikura Caption Battle.
- **Testing:** Server anti-cheat unit tests (out-of-turn, blind peeking, duplicate words, early tap floor, Connect 4 win detection across 4 axes).
- **Done Criteria:** Every one of the 24 games is fully playable, zero placeholders, passes mobile touch & landscape checks.

---

## Phase 6: Couple Rooms, Invitations & Polish (3–4 days)
**Goal:** Make online multiplayer effortless via shareable room codes, push invites, and robust reconnect.

- **Features / Tasks:**
  - `/play/rooms/new` & `/play/rooms/join` + deep-link `/play/room/[code]`.
  - 6-character code generator with expiry (`24h`), host controls, copy link, **optional Web Push invite** ("Ririn invited you to Connect Four! 🎮").
  - Rate limit room-join attempts (prevent code guessing).
  - Grace reconnect banner + auto snapshot resync on `online` / `visibilitychange`.
  - In-room floating emoji/sticker reactions & quick chat (reuses `EmojiStickerPicker`!).
- **Testing:** Dual-context disconnect/reconnect simulation, expired code handling, unauthorized user blocked from private room.
- **Done Criteria:** Smooth zero-confusion room invite → lobby → match → rematch flow on mobile Safari & Chrome.

---

## Phase 7: Analytics & Interactive Graphs (3–4 days)
**Goal:** Build `/play/stats` with **10 real-data interactive charts** (after user approves installing `recharts`).

- **Features / Tasks:**
  - Add `/api/stats/summary` or server action aggregating real `game_sessions`, `game_session_players`, `game_scores`, `daily_challenge_logs`, `couple_achievements`.
  - Build lazy-loaded chart components for all 10 metrics listed in `UI_UX_AUDIT.md`.
  - Add timeframe selector (`7D` / `30D` / `90D` / `All`) + illustrated empty states when 0 matches exist.
- **Dependencies:** `recharts`.
- **Testing:** Verify empty DB renders zero fake numbers; seeded test rows match exact SQL counts.
- **Done Criteria:** Responsive interactive graphs in both Light & Dark themes, zero fake stats.

---

## Phase 8: Couple Profile, Achievements & Daily Streaks (3–4 days)
**Goal:** Add long-term emotional progression and delight.

- **Features / Tasks:**
  - `/play/profile`, `/play/achievements`, `/play/daily`, `/play/settings`.
  - Server-side achievement evaluator triggered atomically on match completion (First Win, 3-Day Streak, 7-Day Streak, 30-Day Streak, Night Owl, Draw Artist, Memory Master, 10 Games Played, All 4 Categories Explored, Soulmate 90%+).
  - Couple streak engine with clear WIB/IST/UTC reset countdown.
  - "Save Match Memory to Diary" bridge creating a warm entry in existing `/diary`.
- **Testing:** Unit tests for streak rollover boundaries (midnight UTC, missed day reset, same-day idempotency) & achievement unlock uniqueness.
- **Done Criteria:** Achievements unlock exactly once server-side; profile updates cleanly.

---

## Phase 9: Testing, Optimization & Production Readiness (4–5 days)
**Goal:** Harden performance, security, accessibility, and mobile UX before launch.

- **Features / Tasks:**
  - Full Playwright suite across `320px`, `375px`, `430px`, `768px`, `1280px`, `1440px` + dual-browser multiplayer smoke tests.
  - Lighthouse / bundle audit (confirm `recharts` & individual games are code-split).
  - Distributed rate limiting (Upstash Redis / Vercel WAF) if scaling publicly.
  - Manual security checklist (`SECURITY_AUDIT.md` items: key rotation, leaked password protection).
  - Update `README.md` and deployment notes.
- **Done Criteria:** Zero console errors, zero hydration mismatches, zero horizontal overflow, 100% green CI (`tsc`, `lint`, `vitest`, `playwright`, `next build`).

---

## Effort Summary Table

| Phase | Scope | Priority | Est. Effort | Backend Req |
|-------|-------|----------|-------------|-------------|
| 1 | Cleanup, Tokens, UI Primitives, `0016` | P0 | 2–3 days | Minimal |
| 2 | Gaming Hub & 15-Screen Shell | P0 | 3–4 days | Low |
| 3 | Reusable Engine + Core DB (`0017`) | P0 | 4–5 days | **High** |
| 4 | First 8 Games (incl. Truth/Dare) | P0 | 6–8 days | Medium |
| 5A | 5 Romantic & Creative Games | P1 | 4–5 days | Low–Medium |
| 5B | 11 Multiplayer / Daily / Date Games | P1 | 6–9 days | **High** |
| 6 | Rooms, Invites, Reconnect Polish | P1 | 3–4 days | **High** |
| 7 | Interactive Graphs & Analytics (`recharts`) | P1 | 3–4 days | Medium |
| 8 | Profile, Achievements & Streaks | P2 | 3–4 days | Medium |
| 9 | E2E Testing, Perf & Hardening | P0 | 4–5 days | Medium |

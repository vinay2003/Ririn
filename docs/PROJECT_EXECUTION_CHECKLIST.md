# Master Execution Checklist — Couple Gaming Platform

**Status:** Audit & Documentation Complete — **Awaiting User Approval Before Implementation Starts.**

---

## Phase 0: Pre-Implementation Decisions (User Review Required)
- [ ] Review all 8 docs inside `docs/`.
- [ ] Confirm **product scope**: Private 2-user couple app (`Vinay & Ririn` only) vs. Multi-couple public platform (open signups + pairing codes)?
- [ ] Approve adding dependencies: `recharts` (charts), `vitest` + `@testing-library/react` (unit tests), `@playwright/test` (E2E tests).
- [ ] Approve content-safety policy: Default age-appropriate packs + Consent Mode (Skip enabled), with optional opt-in adult pack toggle.
- [ ] Run pending `supabase/migrations/0016_custom_stickers.sql` in Supabase SQL Editor.
- [ ] Complete manual security actions from `SECURITY_AUDIT.md` (rotate any exposed secret key, enable Leaked Password Protection).

## Phase 1: Architecture Cleanup & Design System
- [x] Add invariant CSS color tokens (`--ink-fixed`, `--cream-fixed`, category colors) in `app/globals.css`.
- [x] Add reusable UI primitives (`Card`, `Badge`, `Tabs`, `Progress`, `Switch`).
- [x] Localize `app/error.tsx` and `app/not-found.tsx` (ID/EN).
- [x] Fix dark-mode `DialogOverlay` backdrop & enable global `<MotionConfig reducedMotion="user">`.
- [x] Install & configure `vitest` (`npm test` passing unit tests).
- [ ] Run pending `supabase/migrations/0016_custom_stickers.sql` in Supabase SQL Editor (manual).
- [ ] Optional: Install `@playwright/test` in Phase 9 for dual-browser E2E tests.

## Phase 2: Gaming Hub UI/UX & 15-Screen Navigation
- [x] Upgrade `/play` into Gaming Hub Home (Live Partner Presence, Real Match Stats, Category Shelves, Featured Wave 1, Progress Bar).
- [x] Build `/play/explore` (Search + Category / Mode / Status / Sort filters).
- [x] Build `/play/categories/[slug]`.
- [x] Move live Truth or Dare Dish cleanly to `/play/truth-or-dare` with Hub back link.
- [x] Design 26 crisp gradient cover cards + Game Preview & Rules Dialog (zero dead buttons!).
- [x] Update Sidebar badge (`24+`).

## Phase 3: Reusable Game Engine & Database Core
- [ ] Author & apply `0017_gaming_platform_core.sql` (13 additive gaming tables + Couple #1 backfill + RLS + FK indexes).
- [ ] Build `components/game/engine/` (`game-registry`, `game-frame`, `use-game-room`, `room-lobby`, `turn-indicator`, `countdown-timer`, `game-results-modal`, `game-sound`, `types`).
- [ ] Build `lib/actions/rooms.ts` & `lib/actions/sessions.ts` with server-side validation & optimistic `state_version` locking.
- [ ] Verify anon RLS + cross-couple isolation + blind `game_session_secrets` protection.

## Phase 4: First 8 Games (Wave 1)
- [ ] 1. Truth or Dare (migrated onto `GameFrame` + Consent/Strict mode toggle)
- [ ] 2. Would You Rather?
- [ ] 3. Spin the Love Wheel
- [ ] 4. This or That
- [ ] 5. Who Is More Likely To?
- [ ] 6. Never Have I Ever
- [ ] 7. Love Quiz
- [ ] 8. Memory Match (Icons + Our Gallery Photos!)

## Phase 5: Remaining 16+ Games (Wave 2)
- [ ] 9. Complete My Sentence
- [ ] 10. Emoji Love Story (uses `EmojiStickerPicker`)
- [ ] 11. Guess the Movie (links to Watchlist)
- [ ] 12. Rapid Fire Questions
- [ ] 13. Love Compatibility Challenge
- [ ] 14. How Well Do You Know Your Partner?
- [ ] 15. Guess My Answer
- [ ] 16. Word Association
- [ ] 17. Tic Tac Toe (Bot + Local + Online)
- [ ] 18. Rock Paper Scissors (+ Love Edition)
- [ ] 19. Connect Four (Bot + Local + Online)
- [ ] 20. Reaction Speed Challenge
- [ ] 21. Number Guess Battle
- [ ] 22. Draw and Guess (Live Canvas + Save Drawing)
- [ ] 23. Virtual Date Night (4-stage guided flow)
- [ ] 24. Daily Couple Challenge (UTC rotation + streak)
- [ ] *(Optional Bonus)* 25. Song Lyric Challenge / 26. Purikura Caption Battle

## Phase 6: Rooms, Invites & Multiplayer Hardening
- [ ] Build `/play/rooms/new`, `/play/rooms/join`, `/play/room/[code]`.
- [ ] Unique 6-char expiring codes + rate limiting on join.
- [ ] Web Push invite notifications + in-room chat & sticker reactions.
- [ ] Disconnect/reconnect grace handling + refresh recovery.

## Phase 7: Graphs & Interactive Analytics (`/play/stats`)
- [ ] Install `recharts` (lazy-loaded on `/play/stats` only).
- [ ] Build `GET /api/stats/summary` returning real Postgres aggregates.
- [ ] Implement all 10 interactive charts (Line, Bar, Area, Weekday, W/L, Donut, Streak Ring, Achievement Bars, Performance, Challenge Rate) + empty states.

## Phase 8: Profile, Achievements & Daily Streaks
- [ ] Build `/play/profile`, `/play/achievements`, `/play/daily`, `/play/settings`.
- [ ] Atomic server-side achievement evaluator & streak rollover logic.
- [ ] "Save Match Memory to Diary" bridge.

## Phase 9: Final QA & Production Readiness
- [ ] Run full `vitest` unit + rules + anti-cheat suite.
- [ ] Run `playwright` dual-context multiplayer + 10-viewport responsive suite.
- [ ] Verify Light/Dark + `id`/`en` + `prefers-reduced-motion` + Watch Party mobile fullscreen.
- [ ] Confirm `tsc`, `eslint`, `next build`, `npm audit --omit=dev` all pass cleanly.
- [ ] Push final commits & verify production deployment.

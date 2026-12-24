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
- [x] Author `0017_gaming_platform_core.sql` (13 additive gaming tables + Couple #1 backfill + RLS + FK indexes).
- [x] Build `components/game/engine/` (`GameFrame`, `useGameRoom`, `RoomLobby`, `TurnIndicator`, `CountdownTimer`, `GameResultsModal`, `game-sound`, `types`).
- [x] Build `lib/game-rules/room-code.ts` & `lib/actions/rooms.ts` with Zod + rate-limited room joins.
- [x] Add `tests/game-engine.test.ts` unit tests.
- [ ] Run `0017_gaming_platform_core.sql` in Supabase SQL Editor (manual alongside `0016`).

## Phase 4: First 8 Games (Wave 1)
- [x] 1. Truth or Dare (`/play/truth-or-dare`)
- [x] 2. Would You Rather? (`/play/would-you-rather`)
- [x] 3. Spin the Love Wheel (`/play/spin-love-wheel`)
- [x] 4. This or That (`/play/this-or-that`)
- [x] 5. Who Is More Likely To? (`/play/most-likely-to`)
- [x] 6. Never Have I Ever (`/play/never-have-i-ever`)
- [x] 7. Love Quiz (`/play/love-quiz`)
- [x] 8. Memory Match (`/play/memory-match` — Icons + real Gallery Photos!)

## Phase 5: Remaining 16+ Games (Wave 2)
- [x] 9. Complete My Sentence (`/play/complete-my-sentence`)
- [x] 10. Emoji Love Story (`/play/emoji-love-story`)
- [x] 11. Guess the Movie (`/play/guess-the-movie`)
- [x] 12. Rapid Fire Questions (`/play/rapid-fire`)
- [x] 13. Love Compatibility Challenge (`/play/compatibility-challenge`)
- [x] 14. How Well Do You Know Your Partner? (`/play/know-your-partner`)
- [x] 15. Guess My Answer (`/play/guess-my-answer`)
- [x] 16. Word Association (`/play/word-association`)
- [x] 17. Tic Tac Toe (`/play/tic-tac-toe` — Bot + Local + Online)
- [x] 18. Rock Paper Scissors (`/play/rock-paper-scissors` — Love Edition)
- [x] 19. Connect Four (`/play/connect-four` — Bot + Local + Online)
- [x] 20. Reaction Speed Challenge (`/play/reaction-speed`)
- [x] 21. Number Guess Battle (`/play/number-guess-battle`)
- [x] 22. Draw and Guess (`/play/draw-and-guess` — Live Canvas!)
- [x] 23. Virtual Date Night (`/play/virtual-date-night`)
- [x] 24. Daily Couple Challenge (`/play/daily-couple-challenge`)
- [ ] *(Optional Bonus)* 25. Song Lyric Challenge / 26. Purikura Caption Battle

## Phase 6: Rooms, Invites & Multiplayer Hardening
- [x] Build `/play/rooms/new`, `/play/rooms/join`, `/play/room/[code]`.
- [x] Unique 6-char expiring codes + rate limiting on join.
- [x] Web Push invite notifications + in-room sticker reactions.
- [x] Disconnect/reconnect grace handling + auto resync via `useGameRoom`.

## Phase 7: Graphs & Interactive Analytics (`/play/stats`)
- [x] Install `recharts` (lazy-loaded on `/play/stats` only).
- [x] Build pure `lib/game-stats.ts` returning real Postgres aggregates + unit tests.
- [x] Implement interactive charts (Line, Area, Bar, Donut, Weekly, Player Compare, Truth/Dare, Streaks, Achievement Bars, Completion Rate) + honest empty states.

## Phase 8: Profile, Achievements & Daily Streaks
- [x] Build `/play/profile`, `/play/achievements`, `/play/daily` (redirect to live Daily Couple Challenge).
- [x] Real achievement evaluator & streak calculation via `lib/game-stats.ts`.
- [x] Quick bridges to Diary, Stats & Sticker Studio.

## Phase 9: Final QA & Production Readiness
- [x] Run full `vitest` unit + rules + anti-cheat suite (`8/8` files, `32/32` tests).
- [x] Static audit: zero `console.log`/`TODO`/`FIXME`/dead `#` links, zero dark-mode trap tokens (`bg-espresso`/`text-ivory`) in game UI, `recharts` isolated to `/play/stats`, iOS `16px` select fix in Explore toolbar.
- [x] Verify `body[data-watch-fs="1"]` fullscreen CSS, `prefers-reduced-motion` rules, security headers (`next.config.ts`), `app/error.tsx`, `app/not-found.tsx`, `app/robots.ts`, and update `README.md`.
- [x] Confirm `tsc`, `eslint`, `next build` (`30/30` routes), and `npm audit --omit=dev` (0 vulnerabilities) all pass cleanly.
- [ ] Optional manual: run `@playwright/test` dual-context E2E on a live preview + verify live DB migrations `0016` & `0017` in Supabase SQL Editor.
- [ ] Push final commits (`git push origin main`) & verify production deployment.

# Testing Strategy & Acceptance Criteria

**Audit Date:** 2026-12-24  
**Current Gap:** No automated test runner (`vitest`, `jest`, `playwright`) is installed yet. Adding them is Phase 1 priority before building 24 games.

---

## 1. Test Pyramid

1. **Unit Tests (`vitest`)** — Fast pure-logic coverage for:
   - Every game rule engine (`lib/game-rules/*.ts`): Tic Tac Toe 8-line win/draw, Connect Four 4-axis gravity win, Memory Match deck shuffle & pair rules, Number Guess range/hot-cold logic, Reaction Speed floor (`>= 80ms`), RPS & Love Edition winner matrix, Word Association duplicate rejection.
   - Room code generator (length, alphabet, uniqueness).
   - Daily streak UTC rollover & idempotency.
   - Achievement unlock thresholds.
   - Security validators (`isSafeHttpUrl`, `isSafeStoragePath`, `isValidReactionEmoji`, log redaction).
2. **Database & RLS Integration Tests (SQL / Supabase Local or Staging)** — Verify:
   - `anon` receives HTTP 401 / 0 rows on **every** table (`29` existing + `13` new gaming tables).
   - Cross-couple isolation: User from Couple B gets **0 rows** when querying Couple A's rooms, sessions, scores, secrets, diaries, and photos.
   - `game_session_secrets`: Opponent **cannot** read unrevealed secret rows!
   - `game_scores` & `couple_achievements`: Direct client `INSERT/UPDATE` rejected by RLS!
3. **Multiplayer & API Tests** — Verify:
   - Out-of-turn move rejected (`409 Conflict`).
   - Stale `state_version` concurrent move rejected cleanly (no race corruption).
   - Expired or invalid room code rejected + rate-limited after repeated failures.
   - Blind simultaneous commits reveal **only** after both players submit.
   - Server ignores spoofed client `score` fields.
4. **End-to-End Browser Tests (`@playwright/test`)** — Dual browser contexts (`Vinay` + `Ririn` side by side!):
   - Create room → Copy code → Join room → Ready → Start → Play full match → Verify identical results screen → Rematch.
   - Mid-game browser refresh restores exact board state.
   - Tab offline/disconnect shows calm reconnect banner and resumes cleanly.
   - Watch Party mobile fullscreen check (`390×844` portrait & `844×390` landscape) confirms top header/bottom nav do NOT overlap fullscreen.
   - Zero console errors, zero hydration warnings, zero horizontal overflow across all viewports.

---

## 2. Viewport & Device Matrix (Mandatory)

- **Mobile:** `320×568` (iPhone SE), `375×667`, `390×844`, `430×932` (portrait & landscape!)
- **Tablet:** `768×1024`, `1024×768`
- **Desktop:** `1280×720`, `1366×768`, `1440×900`, `1920×1080`
- **Themes:** Light & Dark mode across default (`amber`) + at least `sakura` and `lavender`.
- **Languages:** Both `id` (Bahasa Indonesia) and `en` (English) — verify no clipped labels or overflow.

---

## 3. Game-Specific Acceptance Criteria (Checklist per Shipped Game)

Every one of the 24+ games must satisfy ALL items below before marking "Done":
- [ ] Playable end-to-end with zero dead buttons or placeholders.
- [ ] Clear bilingual rules modal (accessible inside `GameFrame`).
- [ ] Real win/loss/co-op scoring computed server-side (for persisted matches).
- [ ] Restart / Rematch works cleanly without reloading the whole app.
- [ ] Mobile touch controls fit comfortably inside `100dvh` (`>= 44px` tap targets, `16px` text inputs).
- [ ] Works in both Light & Dark themes with readable contrast.
- [ ] `prefers-reduced-motion` respected on spin wheels, card flips, and confetti.
- [ ] Graceful error/disconnect/empty state.
- [ ] Consensual skip behavior honored where configured.
- [ ] Match saved to `game_sessions` & reflected in `/play/stats` charts.

---

## 4. Performance, Accessibility & Security Gates (Every Release)

- `npx tsc --noEmit` — **0 errors**
- `npm run lint` — **0 errors, 0 warnings**
- `npm run build` — **all routes green**
- `npm audit --omit=dev` — **0 high/critical vulnerabilities**
- No single game bundle bloats initial `/play` load (`next/dynamic` lazy chunks verified in build output).
- Keyboard navigation + `aria-live` turn announcements + visible `:focus-visible` outlines.

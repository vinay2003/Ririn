# Technical Architecture — Couple Gaming Platform

**Audit Date:** 2026-12-24  
**Core Decision:** **Keep Next.js `16.5.3` (App Router) + React `19.3.1` + TypeScript `5` + Tailwind CSS `4` + Supabase.** Do NOT migrate frameworks and do NOT introduce Socket.IO unless future scale exceeds Supabase Realtime limits.

---

## 1. High-Level System Diagram

```mermaid
flowchart TD
    Client["Next.js 16 Client (React 19, Tailwind v4, Framer Motion)"]
    Proxy["proxy.ts (Session Refresh + Security Headers)"]
    Actions["Server Actions & REST API Routes (Zod + Server-Side Rules)"]
    Realtime["Supabase Realtime (Presence + Broadcast + Postgres Changes)"]
    DB["Supabase Postgres (RLS Scoped by couple_id)"]
    Storage["Supabase Private Storage (memories, songs, stickers)"]
    Push["Web Push (VAPID via web-push)"]

    Client -->|"HTTPS Requests"| Proxy
    Proxy --> Actions
    Actions -->|"Service/User Scoped Queries"| DB
    Actions -->|"Signed Upload/View URLs"| Storage
    Actions -->|"Non-blocking Alerts"| Push
    Client <-->|"WSS Low-Latency Moves / Canvas / Presence"| Realtime
    Realtime <-->|"Committed State Changes"| DB
```

---

## 2. Real-Time Multiplayer Evaluation: Supabase Realtime vs. Socket.IO

| Criterion | **Supabase Realtime (Recommended)** | Socket.IO (Custom Node Server) |
|-----------|-------------------------------------|--------------------------------|
| Existing setup | Already installed & working (`/dates`, `/booth`, `/play`) | Requires separate always-on Node host (breaks Vercel serverless!) |
| Private couple rooms | Built-in channel per room code (`room:RV-48K2`) + Presence + Broadcast | Needs Redis adapter + custom auth middleware |
| Persistence | Postgres Changes + Server Actions in one platform | Separate DB integration |
| Latency | ~40–120ms global edge (ideal for turn-based, RPS, canvas, Watch Party) | Slightly lower only in same region |
| Ops cost & complexity | **Zero extra infra** | Extra hosting, TLS, scaling, CORS |
| When to revisit? | > 10,000 concurrent players or twitch FPS games (not applicable to 2-player couple games) | — |

**Conclusion:** Use **Supabase Realtime Broadcast + Presence** for transient events (wheel spins, typing indicators, live drawing strokes, floating sticker reactions) and **Authoritative Next.js Server Actions / Route Handlers + Postgres** for every **turn commit, secret choice, score calculation, room join, and achievement unlock**.

---

## 3. Multi-Tenant & Room Architecture (Evolution Path)

### Current Limitation
`lib/author.ts` maps a hardcoded email (`wife@untukririn.app`) to `ririn` and everyone else to `vinay`.

### Recommended Target (100% Backward-Compatible Additive Migration!)
1. Introduce `couples` & `couple_members` tables while **preserving the existing Vinay & Ririn couple as Couple #1** (zero data loss!).
2. Replace `public.is_couple_member()` with `public.is_member_of_couple(target_couple_id uuid)` (keeping a zero-arg wrapper during transition so old keepsake tables continue working cleanly!).
3. Add `game_rooms` with a unique 6-char human-friendly **room code** (e.g. `RV-48K2`, expiring after 24h idle) so invites work cleanly by code or link.
4. Keep existing keepsake routes (`/diary`, `/gallery`, `/treats`, `/dates`, `/booth`, `/japan`, `/journey`, `/location`) 100% intact for Couple #1.

---

## 4. Reusable Game Engine Design (`components/game/engine/`)

Instead of building 24 bespoke monolithic files (like the old 1,343-line `truth-or-dare-view.tsx`), every game plugs into one lightweight, shared engine:

```
components/game/engine/
├── game-registry.ts          # Metadata catalog of all 24+ games (slug, category, players, modes, icon, lazy import)
├── game-frame.tsx            # Unified 100dvh chrome (Top HUD, Consent/Rules modal, Exit confirm, Sound toggle)
├── use-game-room.ts          # Shared Supabase Realtime room hook (presence, reconnect, state sync, reactions)
├── room-lobby.tsx            # Waiting lobby with avatar pair, ready toggle, shareable room code, sticker reactions
├── turn-indicator.tsx        # Accessible aria-live turn pill + avatar ring
├── countdown-timer.tsx       # Drift-corrected authoritative timer (server end timestamp!)
├── game-results-modal.tsx    # Score breakdown, unlocked achievements, Rematch, Save to Diary, Next Game
├── game-sound.ts             # Web Audio synthesized chimes (flip, tick, win, false-start, mute persistence)
└── types.ts                  # Standard GameModuleProps, GameResultPayload, RoomSnapshot
```

### Standard Game Contract (`GameModuleProps`)
Every individual game component only implements its **board/gameplay UI** and receives:
- `sessionId`, `roomCode`, `mode` (`solo` | `local` | `online`), `settings` (`intensity`, `consentMode`, `rounds`)
- `players` (`[{ id, name, avatar, online, ready, score }]`)
- `currentPlayerId`, `isHost`
- `snapshot` (authoritative server state JSON for reconnect/refresh!)
- `submitAction(action)` (calls validated server endpoint for turns/scores/secret commits)
- `broadcastEphemeral(event, payload)` (drawing strokes, cursor, emoji/sticker float)
- `onComplete(result)` (opens unified `GameResultsModal`)

---

## 5. Server-Authoritative Anti-Cheat & Fairness Model

| Game Pattern | Threat | Mitigation |
|--------------|--------|------------|
| Blind Simultaneous (`RPS`, `Would You Rather`, `Who Is More Likely`, `Guess My Answer`) | Opponent peeks at Broadcast/network JSON before locking | Submit picks to Server Action → stored in `game_session_secrets` (RLS blocks opponent reads!). Server reveals **only once both rows exist**. |
| Secret Numbers / Trivia (`Number Guess Battle`, `How Well Do You Know Partner`, `Draw & Guess`) | Inspecting DevTools for answer | Answer never sent to guesser's browser until round closes; server returns `higher` / `lower` / `correct`. |
| Competitive Boards (`Tic Tac Toe`, `Connect Four`, `Memory Match`) | Out-of-turn moves, double-moves, fake wins | Server validates `current_turn_user_id`, cell legality, increments `state_version` (optimistic concurrency lock), computes win condition in Postgres/TS server module. |
| Speed Games (`Reaction Speed Challenge`) | Editing JS to send `1ms` | Server stamps `go_at` + enforces floor (`>= 80ms`) & flags high-ping rounds. |
| Score / Achievements | Direct POST to claim `+9999` points | **Client never sends points!** Server calculates points, streak & achievements atomically when finishing a session. |

---

## 6. Reconnection, Disconnection & Offline Resilience

1. **Active Session Snapshot:** Every committed move updates `game_sessions.state_json` + `state_version`. Refreshing the browser reloads the exact board instantly from Postgres.
2. **Presence Drop Handling:** When Supabase Presence loses a player, show a calm non-blocking banner (`"Partner reconnecting..."`) with a 60s grace pause (no instant forfeit!).
3. **Network Change / Tab Background:** On `visibilitychange → visible` or `online`, automatically call `getSessionSnapshotAction(sessionId)` to resync state and timers.
4. **Offline Mode:** Solo & Local Pass-and-Play games (`Memory Match`, `Tic Tac Toe vs Bot`, `Love Quiz` cached packs) show a clear offline indicator and queue local results without crashing.

---

## 7. Performance & Dependency Plan

### Only 2–3 Justified Dependencies (To Be Approved Before Install!)
| Package | Why Needed | Alternative |
|---------|------------|-------------|
| `recharts` | Required for responsive Line, Bar, Donut, Area & Radar analytics charts on `/play/stats` | Hand-coded SVG charts (harder to maintain tooltips/responsiveness) |
| `vitest` + `@testing-library/react` (devDep) | Unit tests for all 24 game rules, scoring engines, and anti-cheat validation | No test runner currently exists |
| `@playwright/test` (devDep) | E2E & dual-context multiplayer verification + mobile viewport checks | Manual testing only |

*Note: **Do NOT install** `zustand` until state actually outgrows React Context + `useGameRoom` hook. **Do NOT install** `socket.io` (redundant with Supabase Realtime).*

### Code Splitting & Lazy Loading
- Use `next/dynamic(..., { ssr: false })` inside `game-registry.ts` so opening `/play` **never downloads all 24 games' JS bundles** — each game loads on demand!
- Lazy-load `recharts` strictly on `/play/stats`.
- Scope `app/(app)/layout.tsx` queries so gaming pages don't fetch unrelated diary/treat/reminder payloads unnecessarily.

---

## 8. Security & Privacy Controls

- **Existing baseline preserved** (`91/100` in `SECURITY_AUDIT.md`).
- **Room privacy:** Every `game_rooms` row belongs to `couple_id` (or validated expiring invite code with server-side rate limiting against brute-force guessing `36^6` space).
- **Rate limiting:** Add distributed Upstash Redis or Vercel WAF rate limit for room join attempts, login, and rapid-fire move spam.
- **Content Safety:** Explicit separation of `family`/`sweet`/`deep`/`fun` decks from opt-in adult packs; default new rooms to `consent_mode = true` (skip allowed).
- **No Personal Data Leakage:** Leaderboards/stats are strictly scoped to the couple (zero public profiles by default).
- **Validation:** Strict Zod schemas on every API route, Server Action, and Realtime broadcast consumer (`broadcast` payloads treated as untrusted input!).

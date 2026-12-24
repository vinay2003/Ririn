# Project Audit — "Untuk Ririn" → Couple Gaming Platform

**Audit Date:** 2026-12-24  
**Repository:** `/home/vinay-sharma/Desktop/Ririn`  
**Audit Scope:** Read-only full-stack analysis (no source code modified during this audit).

---

## 1. Executive Summary

The existing codebase (**"Untuk Ririn, Istriku Tersayang 💛"**) is a **mature, production-grade Next.js 16.5.3 App Router** private digital keepsake web app designed for **exactly two fixed users** (`Vinay` and `Ririn`). It already contains **150 files / ~40,354 lines of TypeScript/TSX**, **29 Postgres table definitions across 16 migrations**, **Supabase Auth + Realtime + Storage**, **WebRTC video/screen sharing**, **10 app routes**, **custom themes & dark mode**, **bilingual i18n (Indonesian & English)**, **a working live 2-player Truth or Dare Dish**, and **a custom Emoji & Sticker Studio**.

Transforming it into a **Premium Couple Gaming Platform (24+ playable games + room codes + real analytics + achievements)** is **highly feasible on the existing Next.js + Supabase stack** — **no framework migration is needed**. However, **key architectural refactors and backend expansions** are required because the current app is hard-coded around a single 2-person couple (`husband@untukririn.app` / `wife@untukririn.app`) rather than multi-couple tenants, rooms, or a reusable game engine.

---

## 2. Architecture & Technology Stack

| Layer | Actual Implementation (Verified from Source) |
|-------|----------------------------------------------|
| Framework | **Next.js `16.5.3`** (App Router, Turbopack, `proxy.ts` middleware pattern) |
| UI Runtime | **React `19.3.1`**, **TypeScript `5`** (`strict: true`, `@/*` path alias) |
| Styling | **Tailwind CSS `4.3.3`** (`@tailwindcss/turbopack`), CSS custom properties in `app/globals.css` |
| Fonts | `Playfair Display` (serif), `Plus Jakarta Sans` (sans), `Caveat` (handwriting) via `next/font/google` |
| UI Primitives | Custom Radix wrappers in `components/ui/` (`button`, `dialog`, `input`, `label`, `skeleton`, `sonner`, `textarea` — 7 files) + `lucide-react` `1.94.0` + `sonner` `2.0.8` |
| Animations | `framer-motion` `15.0.3`, CSS keyframes (`card-deal-flip`, `heart-burst-item`, `pulse-ring`), `page-flip` `2.0.7` |
| Backend / Data | **Next.js Server Actions** (`lib/actions/*.ts`, 16 modules) + **2 API Route Handlers** (`app/api/push/subscribe`, `app/api/push/test`) |
| Database & Auth | **Supabase** (`@supabase/ssr` `0.12.7`, `@supabase/supabase-js` `2.120.1`): Auth, Postgres RLS, Realtime Presence/Broadcast, Private Storage (`memories`, `songs`) |
| Validation | **Zod `4.6.7`** across Server Actions & API routes |
| Maps / Media | `leaflet` `1.9.4` (OpenStreetMap), WebRTC (Google STUN), YouTube IFrame API, MediaRecorder, HTML5 Canvas |
| Notifications | `web-push` `4.0.0` (VAPID consent-based push) + `public/sw.js` |
| Analytics/Perf | `@vercel/speed-insights` `2.1.1` (no charting library currently installed) |
| Testing | **No automated test runner configured** (`package.json` has `dev`, `build`, `start`, `lint` only — no `test` script, Vitest, Jest, or Playwright) |

---

## 3. Folder Structure & Route Inventory

### Verified Top-Level Structure
- `app/` — Root layout, `globals.css`, PWA manifest, robots, OG/Twitter images, `error.tsx`, `not-found.tsx`, `login/`, `api/push/*`, and `(app)/` protected route group.
- `components/` — 15 subdirectories / feature modules (`app-shell.tsx`, `booth/`, `dates/`, `diary/`, `diary-book/`, `game/`, `gallery/`, `japan/`, `journey/`, `location/`, `songs/`, `stickers/`, `treats/`, `ui/`).
- `lib/` — `actions/` (16 Server Action modules), `i18n/` (`id.ts`, `en.ts`), `supabase/` (`client.ts`, `middleware.ts`, `server.ts`, `types.ts`), `emojis.ts`, `game-deck.ts`, `security.ts`, `rate-limit.ts`, `push.ts`, `couple-config.ts`, `author.ts`.
- `supabase/migrations/` — `0001` through `0016` (16 SQL migrations defining 29 tables).
- `public/` — `sw.js`, `offline.html`.
- `scripts/` — existing helper scripts.
- Existing root docs (preserved, not overwritten): `AGENTS.md`, `README.md`, `SECURITY.md`, `SECURITY_AUDIT.md`, `SETUP.md`.

### Existing App Routes (All Protected by `proxy.ts` + `app/(app)/layout.tsx`)
| Route | Purpose | `loading.tsx` |
|-------|---------|---------------|
| `/` | Interactive 3D Page-Flip Diary Book | — |
| `/diary` | Split-pane diary editor, reactions & comments | Yes |
| `/gallery` | Polaroid photo album, lightbox, reactions & comments | Yes |
| `/treats` | Multi-country delivery launcher, surprise orders, Love Coupons | Yes |
| `/dates` | **Watch Party** (Screen share, YouTube, Local MP4, 3-2-1, WebRTC call & chat), Voice Letters, Watchlist, Countdowns, Mood Check-in, Time Capsules | Yes |
| `/booth` | Purikura Couple Photo Booth (Solo, Together, Live Call Booth) | Yes |
| `/play` | **Truth or Dare Dish** (currently the ONLY game route) | Yes |
| `/japan` | Japan dream destinations & food wishlist | Yes |
| `/journey` | Lifelong timeline, `.ics` reminders, Meetup Planner & Savings Jars | Yes |
| `/location` | Live Leaflet map sharing, distance & triple clocks | Yes |
| `/login` | Phrase-based authentication | — |

---

## 4. Database Schema Inventory (29 Tables in Migrations `0001`–`0016`)

### Live & Verified Protected (from previous security checks & this session)
- Core keepsake: `diary_entries`, `photos`, `photo_reactions`, `photo_comments`, `entry_reactions`, `entry_comments`, `songs`, `comfort_notes`, `shared_locations`.
- Experience modules: `booth_sessions`, `dream_items`, `treat_orders`, `love_coupons`, `partner_preferences`, `watchlist_items`, `voice_notes`, `couple_countdowns`, `mood_checkins`, `love_pulses`, `sleep_status`, `time_capsules`, `life_moments`, `couple_reminders`.
- Latest additions (`0015` live HTTP 401): `meetup_steps`, `savings_goals`, `push_subscriptions`.
- Existing game tables (`0006`): `game_prompts` (`kind`, `level`, `text_id`, `text_en`, `author_key`), `game_history` (`kind`, `level`, `prompt_text`, `player_key`, `outcome`, `note`).

### Pending Migration
- `custom_stickers` (`0016_custom_stickers.sql`) — written and committed, **not yet applied on live Supabase** (returned `HTTP 404` on anon check). Must be executed in Supabase SQL Editor.

---

## 5. Deep Audit of Existing Game Implementation (`/play`)

| Aspect | Current State | Assessment |
|--------|---------------|------------|
| Route | Single route `/play` (`app/(app)/play/page.tsx`) | Only **1 playable game** exists (Truth or Dare). No hub, categories, or game launcher. |
| Components | `components/game/spin-wheel.tsx` (252 LOC), `components/game/truth-or-dare-view.tsx` (1,194 LOC *measured on disk before/with latest refactor*) | Rebuilt into a clean 2-player live-presence **Name Dish → Truth/Dare Dish → Locked Card → Strict Alternating Turns** flow (`commit 953bf99`). |
| Deck Data | `lib/game-deck.ts` (742 LOC, **97 built-in bilingual cards**): Sweet (17+4), Deep (13+4), Flirty (41+18) across `both`, `vinay`, `ririn`. | **Important content policy note:** Some existing `flirty` cards are explicit 18+ adult text. A public/general Couple Gaming Platform must keep default games **age-appropriate & consensual** with optional opt-in maturity settings and **Skip** controls for personal questions. |
| Realtime Sync | Supabase Realtime channel `untuk-ririn-play-room` (presence + broadcast events: `spin`, `first-picked`, `card-locked`, `round-done`, `level`, `state-request`, `state-sync`). | Works smoothly for 1 couple room, **client-authoritative** (no server-side validation, no persistent active room row in Postgres, no reconnect-from-DB). |
| Scoring / History | `game_history` table inserts client-submitted `player_key` and `outcome`. | Simple win/done counter only. **No server-side score validation**, no streak engine, no achievements, no ELO/leaderboard, no charts. |
| Room Codes / Invites | **Not implemented** (global hardcoded channel name). | Only supports the single hardcoded pair. |

---

## 6. Issues & Technical Debt Found (with Severity)

| Severity | Finding | Location | Evidence / Impact |
|----------|---------|----------|-------------------|
| **Critical** | **Hardcoded 2-user identity model** | `lib/author.ts`, `supabase/migrations/0004`, `0014`, all RLS policies | Maps `wife@untukririn.app` → `ririn`, everyone else → `vinay`. Blocks multi-couple rooms, invitations, or onboarding new couples. |
| **Critical** | **Client-authoritative game state & scores** | `components/game/truth-or-dare-view.tsx`, `lib/actions/game.ts` | Client generates spin outcome, picks card, and writes `game_history` directly (`outcome: "done"`). Any client can spoof scores or drop state on refresh if both disconnect. |
| **High** | **Monolithic feature components (1,000–2,200+ LOC)** | `watch-party-panel.tsx` (2,226 LOC), `treats-view.tsx` (1,797 LOC), `location-view.tsx` (1,401 LOC), `diary-book.tsx` (1,374 LOC), `dates-view.tsx` (1,184 LOC), `live-call-booth.tsx` (1,063 LOC) | Hard to maintain, test, code-split, or reuse across 24+ games. |
| **High** | **Heavy SSR layout fan-out on every navigation** | `app/(app)/layout.tsx` (lines 48–98) | Runs **8 sequential/parallel DB queries** + signs songs & avatars in the protected layout for all routes, even when rendering `/play`. |
| **High** | **Zero automated testing setup** | `package.json` | No Vitest/Jest/Playwright scripts — multiplayer sync, scoring, and mobile fullscreen cannot be regression-tested automatically. |
| **Medium** | **No charting/visualization library installed** | `package.json` | Cannot render interactive line/bar/donut/area analytics graphs without adding a lightweight library (e.g., `recharts`). |
| **Medium** | **In-memory rate limiter** | `lib/rate-limit.ts` | Uses process-local `Map`; ineffective across multi-instance serverless cold starts on Vercel. |
| **Medium** | **Pending DB migration (`0016`)** | `supabase/migrations/0016_custom_stickers.sql` | `custom_stickers` table returned `HTTP 404` on live check; needs manual SQL run. |
| **Medium** | **Non-localized error/404 pages** | `app/error.tsx`, `app/not-found.tsx` | Hardcoded Indonesian strings even when English cookie is selected. |
| **Medium** | **Watch Party & Live Booth WebRTC STUN-only** | `watch-party-panel.tsx`, `live-call-booth.tsx` | Google STUN works on most Wi-Fi networks, fails on strict symmetric NAT / cellular carriers without a TURN relay. |
| **Low** | **No dedicated shared `GameEngine` or `RoomProvider`** | `components/game/` | Future games would duplicate Realtime channel setup, presence checks, timers, sound chimes, and results modals if not abstracted first. |
| **Low** | **No `docs/` folder prior to this audit** | repo root | Specs were scattered across root markdown files. |
| **Low** | **Game content tension (adult deck vs. consensual skip)** | `lib/game-deck.ts` & Truth or Dare UI | Current live Truth/Dare has locked "No Skip" rule requested earlier by the owner; platform spec calls for age-appropriate defaults and optional skipping of personal questions. Needs explicit product toggle (**Strict Party Mode** vs **Gentle Consent Mode**). |

---

## 7. What Can Be Reused vs. Refactored vs. Untouched

| Action | Modules |
|--------|---------|
| **Reuse As-Is** | Next.js `16.5.3` + `proxy.ts` auth, Tailwind v4 theme system (`ThemeProvider` + 5 built-in palettes + custom themes), `LanguageProvider` (`id`/`en`), `AvatarProvider`, `StickerEmojiProvider` + `EmojiStickerPicker` + `StickerMakerDialog`, `SpinWheel`, `Dialog`/`Button`/`Input`/`Skeleton`/`Sonner`, `lib/security.ts`, `lib/push.ts`, `MusicProvider` + `MiniMusicBar`, `GlobalSearchDialog`. |
| **Refactor Before Scaling** | Extract reusable `components/game/engine/` (Lobby, PresenceBar, RoomHook, GameTimer, ResultsModal, SoundFX, RematchBar). Split `watch-party-panel.tsx` and `treats-view.tsx` into focused subcomponents. Cache/narrow `app/(app)/layout.tsx` queries. |
| **Keep Untouched** | Existing keepsake features (`/`, `/diary`, `/gallery`, `/treats`, `/dates`, `/booth`, `/japan`, `/journey`, `/location`), existing migrations `0001`–`0016` (additive only!), `SECURITY.md`, `SECURITY_AUDIT.md`, `SETUP.md`, `AGENTS.md`. |
| **Do NOT Migrate** | Stay on **Next.js App Router + Supabase**. Do NOT switch to plain React/Vite or add Socket.IO unless horizontal multi-node matchmaking demands a dedicated WebSocket server (Supabase Realtime Broadcast + Presence + Postgres Changes already handles private 2-player rooms with zero extra infra). |

---

## 8. Security & Privacy Summary (Cross-Reference)

From existing verified [SECURITY_AUDIT.md](file:///home/vinay-sharma/Desktop/Ririn/SECURITY_AUDIT.md) (Score **91/100**):
- **Strong:** `httpOnly` `SameSite=Lax` `Secure` cookies, server-validated `getUser()`, RLS enforced with `(select public.is_couple_member())` across tables, private buckets (`memories`, `songs`), `isSafeHttpUrl()`, `isSafeStoragePath()`, HSTS, CSP, COOP, `X-Robots-Tag: noindex`, redacted `logSecurityEvent()`.
- **Remaining Risks (for gaming platform expansion):**
  1. Rotate any previously exposed Supabase secret key (manual Dashboard action).
  2. Enable Leaked Password Protection & confirm public signups policy (manual Dashboard action; note: if opening the platform to *other* couples, public signups with email verification will be required alongside multi-tenant RLS!).
  3. Move rate limiting to distributed storage (Upstash Redis / Vercel WAF) before public launch.
  4. Validate all game results, room memberships, and scores **server-side** via API/Server Actions or Edge Functions.
  5. Keep personal relationship/diary data strictly scoped to `couple_id` with zero cross-couple leakage.

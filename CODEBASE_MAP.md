# Codebase Map — Ririn (`Our Little Space`)

> **Snapshot date:** 2026-12-25 (branch `main`, HEAD `38c695a`)  
> **Stack:** Next.js `16.5.3` (App Router, Turbopack, `proxy.ts`), React `19.3.1`, TypeScript `5` (`strict`), Tailwind CSS `4.3.3`, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Zod `4.6.7`, Framer Motion `15.0.3`, Leaflet `1.9.4`, StPageFlip `2.0.7`, Recharts `3.11.3`, Web Push `4.0.0`, Vitest `3.2.7`.  
> **Total measured size:** ~58,912 lines across `app/`, `components/`, `lib/`, `supabase/`, `scripts/`, `tests/`, `public/`, `types/`.

---

## 1. Request & Auth Flow

```text
Browser / PWA
  └─ proxy.ts (Next.js 16 proxy entrypoint)
       └─ lib/supabase/middleware.ts::updateSession()
            ├─ Auto-detects language cookie `ririn_lang` (ID / EN / TL)
            ├─ Refreshes Supabase Auth session via `supabase.auth.getUser()` (httpOnly, SameSite=Lax, Secure in prod)
            ├─ Unauthenticated `/api/*` → 401 JSON
            ├─ Unauthenticated page → redirect `/login?next=<safePath>`
            └─ Authenticated `/login` → redirect `<safeNext>`
  └─ app/layout.tsx (RootLayout)
       ├─ Google Fonts: Playfair Display, Plus Jakarta Sans, Caveat
       ├─ Inline `themeInitScript` (reads `ririn_theme_*` from localStorage)
       ├─ ThemeProvider (MotionConfig reducedMotion="user") → LanguageProvider → Toaster → PwaRegister → SpeedInsights
  └─ app/(app)/layout.tsx (ProtectedLayout)
       ├─ Auth check (`getUser()`), resolves `coupleKey` (`vinay-ririn` | `vin-may`), `currentPerson` (`vinay` | `ririn`), allowed languages
       ├─ Runs 8 parallel Supabase queries (`songs`, `diary_entries`, `photos`, `photo_reactions`, `photo_comments`, `treat_orders`, `life_moments`, `couple_reminders`)
       ├─ Signs songs + couple avatars (24h TTL)
       └─ Renders: AvatarProvider → MusicProvider → LocationSyncAgent → FloatingParticles → AppShell → MiniMusicBar
```

---

## 2. Directory & Route Inventory

### Routes (`app/`)
| Route | File | Purpose | Notes |
|---|---|---|---|
| `/login` | `app/login/page.tsx` | Phrase-based couple sign-in | Public, scrollable |
| `/` | `app/(app)/page.tsx` | Interactive 3D Page-Flip Diary Book (`DiaryBook`) | Fetches **all** `photos`, `comfort_notes`, 5 recent entries |
| `/diary` | `app/(app)/diary/page.tsx` | Split-pane lined-paper diary editor & engagement | Fetches **all** `diary_entries` & linked `photos` |
| `/gallery` | `app/(app)/gallery/page.tsx` | Polaroid photo scrapbook + lightbox + reactions | Fetches **all** `photos` (no pagination/thumbnails) |
| `/treats` | `app/(app)/treats/page.tsx` | Delivery launcher, mystery treat orders, Love Coupons, preferences | `treats-view.tsx` (1,800 LOC) |
| `/dates` | `app/(app)/dates/page.tsx` | Watch Party (WebRTC/YT/MP4), Voice Letters, Watchlist, Countdowns, Mood Check-in, Time Capsules | `watch-party-panel.tsx` (2,230 LOC), `dates-view.tsx` (1,184 LOC) |
| `/booth` | `app/(app)/booth/page.tsx` | Purikura Photo Booth (Solo, Together, Live Call Booth) | `live-call-booth.tsx` (1,072 LOC), `purikura-studio.tsx` (789 LOC) |
| `/play` | `app/(app)/play/page.tsx` | Couple Gaming Hub (24+ catalog) | Plus subroutes below |
| `/play/explore` | `app/(app)/play/explore/page.tsx` | Search/filter game catalog | — |
| `/play/categories/[slug]` | `app/(app)/play/categories/[slug]/page.tsx` | Category shelves (`romantic`, `fun`, `competitive`, `date_night`) | — |
| `/play/rooms/new`, `/join`, `/room/[code]` | `app/(app)/play/room*` | Private 6-char room creation & live lobby | Uses `game_rooms` (0017) |
| `/play/[slug]` | `app/(app)/play/[slug]/page.tsx` | Dynamic game launcher (`next/dynamic` for 15 games) | Plus `/play/truth-or-dare` |
| `/play/stats` | `app/(app)/play/stats/page.tsx` | Match analytics dashboard (`recharts`) | — |
| `/play/achievements`, `/profile`, `/daily` | `app/(app)/play/*` | Badges, couple profile, daily challenges | — |
| `/japan` | `app/(app)/japan/page.tsx` | Japan dream destinations & foodie wishlist | `japan-dream-view.tsx` (710 LOC) |
| `/journey` | `app/(app)/journey/page.tsx` | Lifelong timeline, `.ics` reminders, meetup planner, savings jars | `journey-view.tsx` (998 LOC), `meetup-planner-panel.tsx` (739 LOC) |
| `/location` | `app/(app)/location/page.tsx` | Live GPS map (`LeafletMap` via `next/dynamic`), distance, OSRM route, triple clock | `location-view.tsx` (1,402 LOC) |
| `/api/push/subscribe` | `app/api/push/subscribe/route.ts` | `GET`/`POST`/`DELETE` Web Push subscriptions | Auth-gated |
| `/api/push/test` | `app/api/push/test/route.ts` | `POST` self test push notification | Auth-gated |

### System / PWA Files
- `app/error.tsx` (global error boundary w/ stale Server Action auto-reload; `id`/`en`/`tl`)
- `app/not-found.tsx` (404 page; `id`/`en` only — missing `tl`)
- `app/manifest.ts` (static `theme_color: "#2b221d"`)
- `app/robots.ts` (`Disallow: /`)
- `app/icon.tsx`, `app/apple-icon.tsx`, `app/opengraph-image.tsx`, `app/twitter-image.tsx`
- `public/sw.js` (offline shell ONLY — caches `/offline.html`, handles VAPID push & notificationclick)
- `public/offline.html` (bilingual offline fallback page)
- `components/pwa-register.tsx` (registers `/sw.js` in production + stale Server Action reload)

---

## 3. Core Architecture Modules (`lib/` & `components/`)

### Auth, Security & Multi-Couple Tenancy
- `lib/author.ts` — `COUPLE_PROFILES` (`vinay-ririn` + `vin-may`), email→couple/slot resolution, storage prefixing (`""` for Couple #1, `"couples/vin-may/"` for Couple #2), allowed languages.
- `lib/couple-config.ts` — Legacy Couple #1 constants + `getDaysTogetherInfo()`.
- `lib/security.ts` — `isSafeHttpUrl()`, `isSafeStoragePath()`, `getSafeRedirectPath()`, `redactIdentifier()`, `logSecurityEvent()`.
- `lib/rate-limit.ts` — Process-local in-memory `Map` backoff limiter (5 free attempts, 15s→300s).
- `lib/supabase/{client,server,middleware,couple,types}.ts` — Supabase SSR/browser clients + `getCurrentCoupleId()`.
- `lib/push.ts` — `web-push` VAPID sender + automatic 404/410 subscription cleanup.

### Server Actions (`lib/actions/` — 19 modules)
`auth.ts`, `avatars.ts`, `backup.ts`, `booth.ts`, `comfort.ts`, `dates.ts`, `diary.ts`, `game.ts`, `japan.ts`, `journey.ts`, `location.ts`, `magic.ts`, `meetup.ts`, `photos.ts`, `rooms.ts`, `search.ts`, `songs.ts`, `stickers.ts`, `treats.ts`.  
All verify `supabase.auth.getUser()` before accessing data and validate inputs with Zod.

### UI Shell & Providers (`components/`)
- `components/app-shell.tsx` (616 LOC) — Desktop sidebar, mobile header, mobile drawer, 5-tab mobile bottom nav, Cmd+K search trigger, theme studio card, logout.
- `components/theme-context.tsx` (287 LOC) — 5 built-in palettes (`amber`, `rose`, `sakura`, `sage`, `lavender`) + custom theme creator + light/dark mode (`data-mode` & `.dark`).
- `components/mini-music-bar.tsx` (187 LOC) — Fixed floating player bar (piano synth, uploaded audio, YouTube/Spotify embeds).
- `components/magic-pulse-provider.tsx` (331 LOC) — Realtime Broadcast heart pulse & Goodnight Lamp status.
- `components/location/location-sync-agent.tsx` (189 LOC) — App-wide silent GPS watcher (runs on every route except `/location` when permission is granted).
- `components/ui/` (12 primitives) — `badge`, `button`, `card`, `dialog`, `input`, `label`, `progress`, `skeleton`, `sonner`, `switch`, `tabs`, `textarea`.

### Large / Monolithic Components (refactoring candidates)
| Component | Lines |
|---|---|
| `components/dates/watch-party-panel.tsx` | 2,230 |
| `components/treats/treats-view.tsx` | 1,800 |
| `components/location/location-view.tsx` | 1,402 |
| `components/diary-book/diary-book.tsx` | 1,393 |
| `components/game/truth-or-dare-view.tsx` | 1,196 |
| `components/dates/dates-view.tsx` | 1,184 |
| `components/booth/live-call-booth.tsx` | 1,072 |
| `lib/purikura-engine.ts` | 1,066 |
| `components/journey/journey-view.tsx` | 998 |

### Internationalization (`lib/i18n/`)
- `id.ts` (1,007 lines), `en.ts` (1,007 lines), `tl.ts` (1,007 lines) — Indonesian, English, and Filipino/Tagalog dictionaries with full parity.
- `index.ts`, `server.ts`, `context.tsx` — cookie + Vercel geo header + `Accept-Language` detection.

### Database (`supabase/migrations/` — 18 migrations)
- `0001`–`0015`: Core keepsake tables (`diary_entries`, `photos`, `comfort_notes`, `songs`, `shared_locations`, `photo_reactions`, `photo_comments`, `entry_reactions`, `entry_comments`, `game_prompts`, `game_history`, `booth_sessions`, `dream_items`, `treat_orders`, `partner_preferences`, `love_coupons`, `watchlist_items`, `voice_notes`, `couple_countdowns`, `mood_checkins`, `love_pulses`, `sleep_status`, `time_capsules`, `life_moments`, `couple_reminders`, `meetup_steps`, `savings_goals`, `push_subscriptions`) + private Storage buckets (`memories` 10MB, `songs` 25MB).
- `0016`: `custom_stickers` (verified **LIVE**).
- `0017`: Gaming platform core (`couples`, `couple_members`, `games`, `game_questions`, `game_rooms`, `game_sessions`, `game_session_players`, `game_session_secrets`, `game_scores`, `achievements`, `couple_achievements`, `daily_challenges`, `daily_challenge_logs`) + `private` schema (verified **LIVE**).
- `0018`: Multi-couple `couple_id` isolation & composite PK/UNIQUE upgrades + storage prefix RLS. *(Needs live check for security regressions noted in `AUDIT.md`!)*

### Scripts & Tests
- `scripts/`: `seed-user.ts`, `seed-vin-may.ts`, `test-rls-anon.mjs`, `verify-setup.mjs`.
- `tests/`: 9 Vitest files, **42 / 42 tests passing**.
- Baseline checks (2026-12-25): `npx tsc --noEmit` PASS, `npm run lint` PASS, `npm test` PASS (42/42).

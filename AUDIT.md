# Audit Report — Ririn (`Our Little Space`)

> **Audit date:** 2026-12-25  
> **Scope:** Full read-only verification of existing audit reports (`SECURITY_AUDIT.md`, `SECURITY.md`, `docs/PROJECT_AUDIT.md`, `docs/UI_UX_AUDIT.md`) + live source audit across security, mobile UX (360px), performance, design system, and multi-couple isolation.  
> **Baseline checks:** `npx tsc --noEmit` PASS · `npm run lint` PASS · `npm test` PASS (9 files, 42 tests) · `npm audit --omit=dev` **0 vulnerabilities** · `npm audit` **3 devDependencies vulnerabilities** (`vitest`/`@vitest/mocker`/`tinypool`).  
> **Effort legend:** `S` (< 30m), `M` (30m–2h), `L` (2h–1d), `XL` (1d+).

---

## 1. Verification of Previous Audit Claims

| Source Report | Claim | Verdict | Evidence |
|---|---|---|---|
| `SECURITY_AUDIT.md` H1 | Unvalidated external song URL scheme (`javascript:`/`data:`) | **Already fixed** | `isSafeHttpUrl()` enforced in `lib/actions/songs.ts` and `components/songs/songs-section.tsx` |
| `SECURITY_AUDIT.md` H2 | Client-supplied `storagePath` trusted on delete | **Already fixed** | `deletePhotoAction` & `deleteSongAction` fetch `storage_path` from Postgres by UUID |
| `SECURITY_AUDIT.md` H3 | Missing path traversal / folder prefix checks | **Confirmed (partial gap)** | Checks exist on most actions, but `savePhotoRecordsAction` in `lib/actions/photos.ts` sets `coupleBasePrefix = ""` for Couple #1, skipping action-level prefix check |
| `SECURITY_AUDIT.md` M1 | Missing HSTS, COOP, `object-src 'none'`, `poweredByHeader: false` | **Already fixed** | All set in `next.config.ts` |
| `SECURITY_AUDIT.md` M2 | Un-ratelimited password change & unredacted auth logs | **Already fixed** | `changePasswordAction` uses `checkLoginRateLimit`; `logSecurityEvent()` redacts secrets/emails |
| `SECURITY_AUDIT.md` M3 | Stale `photo_path` refs after Gallery delete | **Already fixed** | `deletePhotoAction` clears `photo_path` & `gallery_photo_id` on `treat_orders` and `life_moments` |
| `SECURITY_AUDIT.md` L1 | `target="_blank"` missing `noopener` | **Already fixed** | Confirmed `rel="noopener noreferrer"` in `songs-section.tsx` and `treats-view.tsx` |
| `SECURITY_AUDIT.md` L2 | `container.innerHTML = ""` DOM sink | **Already fixed** | Zero `innerHTML` occurrences in `app/` or `components/` |
| `SECURITY_AUDIT.md` L3 | `auth_rls_initplan` / per-author RLS fixed in `0013`/`0014` | **Confirmed (regressed by `0018`)** | `0018_multi_couple_isolation.sql` dropped ALL policies and replaced owner/author checks with bare `is_member_of_couple(couple_id)` |
| `SECURITY_AUDIT.md` §4 | In-memory rate limiter (`lib/rate-limit.ts`) | **Confirmed** | Still process-local `Map` + `httpOnly` cookie; resets across serverless cold starts/regions |
| `SECURITY_AUDIT.md` §4 | `npm audit --omit=dev` = 0 vulns | **Confirmed** | Prod: 0 vulns. Dev-only: 3 vulns (2 critical in `tinypool <= 2.1.1`, 1 moderate in `@vitest/mocker`) |
| `SECURITY.md` | Weak/date-based seed passwords & open signup defense | **Confirmed** | `16112026` / `01052007` documented in `.env.example`, `SETUP.md`, `scripts/seed-user.ts`, `scripts/seed-vin-may.ts` (min 6 chars). No secrets found in git history |
| `docs/PROJECT_AUDIT.md` | Zero automated testing setup | **Wrong (already fixed)** | Vitest `3.2.7` installed, 9 test files, 42 tests passing |
| `docs/PROJECT_AUDIT.md` | No charting library installed | **Wrong (already fixed)** | `recharts` `3.11.3` installed & used in `stats-dashboard-view.tsx` |
| `docs/PROJECT_AUDIT.md` | Pending migration `0016_custom_stickers.sql` | **Already fixed** | Verified live via `node scripts/verify-setup.mjs` — all `0016` & `0017` tables return HTTP 401 |
| `docs/PROJECT_AUDIT.md` | Only 1 playable game route (`/play`) | **Wrong (already fixed)** | Full hub + 15 dynamically loaded game components + room codes + stats + achievements |
| `docs/PROJECT_AUDIT.md` | Hardcoded 2-user identity model | **Confirmed (partially fixed)** | Backend/context supports `vinay-ririn` & `vin-may`, but ~30+ components still hardcode `"Vinay"`/`"Ririn"` labels or `2026-11-16` |
| `docs/PROJECT_AUDIT.md` | Heavy SSR layout fan-out in `app/(app)/layout.tsx` | **Confirmed** | 8 parallel DB queries + `signSongRows` + `getSignedAvatars` on every navigation |
| `docs/PROJECT_AUDIT.md` | Monolithic feature components (1,000–2,230 LOC) | **Confirmed** | `watch-party-panel.tsx` (2,230), `treats-view.tsx` (1,800), `location-view.tsx` (1,402), `diary-book.tsx` (1,393), etc. |
| `docs/PROJECT_AUDIT.md` | Non-localized `error.tsx` / `not-found.tsx` | **Already fixed (minor gap)** | `error.tsx` supports `id`/`en`/`tl`; `not-found.tsx` supports `id`/`en` (missing `tl`) |
| `docs/UI_UX_AUDIT.md` | Dark-mode semantic inversion trap (`bg-espresso text-ivory`) | **Confirmed** | **113 occurrences across 27 files** |
| `docs/UI_UX_AUDIT.md` | Small `components/ui` library (7 primitives) | **Wrong (already fixed)** | Now 12 primitives (`badge`, `card`, `progress`, `switch`, `tabs` added) |
| `docs/UI_UX_AUDIT.md` | Navigation crowding in `AppShell` | **Confirmed** | 10 nav links + 7 utilities in sidebar; 6–7 icons crammed in 360px mobile header |
| `docs/UI_UX_AUDIT.md` | Inconsistent tap targets & spacing | **Confirmed** | 24px swatches, 34–38px chips/nav items, inconsistent `pb-16`/`pb-28`/none bottom padding |

---

## 2. Phase 1 — Security Findings

| ID | Severity | File(s) | Issue | Fix | Effort |
|---|---|---|---|---|---|
| SEC-01 | **Critical** | `supabase/migrations/0018_multi_couple_isolation.sql` (L86–L108), `0017` (L92–L96) | `can_access_couple_storage()` authorizes storage buckets by **mutable** `couples.name` (`'Vinay & Ririn'`, `'Vin & May'`), while `"Members update own couple"` grants `UPDATE` on `couples` to any authenticated member. A member of another couple can run `UPDATE couples SET name = 'Vinay & Ririn'` and gain full read/write/delete access to Couple #1's private `memories` and `songs` buckets! | Add an immutable `storage_namespace text` column (or use `couple.id` / revoke `UPDATE` on `name`/`storage_namespace` via column-level GRANT / trigger) and update `can_access_couple_storage()` to match that immutable key. Provide new migration `0019_security_hardening.sql` for user review. | M |
| SEC-02 | **High** | `supabase/migrations/0018_multi_couple_isolation.sql` (L270–L319) | `0018` dropped all previous RLS policies and replaced them with broad `is_member_of_couple(couple_id)`, losing owner/author checks on `push_subscriptions` (`user_id = auth.uid()`), `photo_reactions`, `photo_comments`, `entry_reactions`, `entry_comments`, and `game_prompts` (`author_key = current_author_key()`). | Restore owner-scoped `INSERT`/`UPDATE`/`DELETE` policies alongside `is_member_of_couple(couple_id)` in migration `0019_security_hardening.sql`. | S |
| SEC-03 | **High** | `app/api/push/subscribe/route.ts`, `lib/push.ts` | Push `endpoint` accepts any `https://` URL without validating against known Web Push providers — server-side **SSRF** vector when `sendPushToPerson` POSTs to stored endpoints. | Validate hostname against an allowlist (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `web.push.apple.com`, `*.notify.windows.com`, `*.push.apple.com`). | S |
| SEC-04 | **High** | `components/location/leaflet-map.tsx` (L497–L505, L130–L170, L374–L390) | Overpass API `p.name` / `p.type` injected unescaped into `bindPopup(...)` HTML (**XSS**). Person marker escaping strips `<>&"` but misses single quote `'` and `avatar` URL attribute. | Add a strict `escapeHtml()` helper and validate `avatar` starts with `https://` or `/`; apply to all Leaflet popup/divIcon HTML. | S |
| SEC-05 | **High** | `supabase/migrations/0018_multi_couple_isolation.sql`, `lib/actions/magic.ts`, `lib/actions/treats.ts` | Sealed `time_capsules` (future `unlock_date`) and undelivered `is_mystery` `treat_orders` are only masked in Server Actions, NOT enforced in Postgres RLS. Direct Data API reads expose full text. | Add column-safe RLS or `SELECT` policies restricting unrevealed rows to `from_person = current_author_key()` (or a `security_invoker` masked view) in migration `0019`. | M |
| SEC-06 | **High** | `components/location/location-view.tsx`, `components/location/location-sync-agent.tsx`, `lib/actions/location.ts` | Location auto-sharing defaults to **ON (opt-out)** across all pages once browser permission is granted; `whoAmI` lets user overwrite partner's pin; no clear permanent "Stop Sharing & Remove" hero button on mobile. | Default `autoShare` to **OFF (explicit opt-in)**; bind writes strictly to the authenticated user's `person_key` in `saveSharedLocationAction` & RLS (remove ability to overwrite partner's pin); add clear one-tap "Stop sharing & remove my pin" control. | M |
| SEC-07 | **Medium** | `lib/actions/photos.ts` (L133–L142) | `savePhotoRecordsAction` skips `isSafeStoragePath` prefix check for Couple #1 (`coupleBasePrefix === ""`). | Enforce that Couple #1 paths do NOT start with `couples/` (unless `couples/vinay-ririn/`). | S |
| SEC-08 | **Medium** | `.env.example`, `SETUP.md`, `scripts/seed-user.ts`, `scripts/seed-vin-may.ts` | Example/default date-based weak passwords (`16112026`, `01052007`) committed in docs/comments; seed scripts accept 6-char passwords. | Replace examples with placeholder strings, raise seed script minimum to 12 chars + advise rotating both accounts to strong passphrases. Note manual Dashboard check for leaked-password protection & disabled public signup. | S |
| SEC-09 | **Medium** | `lib/image-compression.ts`, `components/settings-modal.tsx` | `isSupportedImageFile` accepts `image/svg+xml` via `startsWith("image/")`; avatar upload lacks max file-size check before decoding into canvas. | Explicitly reject `image/svg+xml` and check `file.size <= 10MB` + magic bytes on avatar upload. | S |
| SEC-10 | **Medium** | `lib/actions/magic.ts`, `lib/actions/treats.ts`, `lib/actions/rooms.ts` | Push notifications hardcode `"Vinay"` / `"Ririn"` even for Couple #2 (`Vin & May`). | Use `getCoupleProfileFromEmail(user.email)` for sender display names. | S |
| SEC-11 | **Low** | `package.json` (`vitest`) | `npm audit` flags 2 critical (`tinypool <= 2.1.1`) & 1 moderate (`@vitest/mocker`) in **devDependencies** only (not shipped in prod build). | Propose upgrading `vitest` carefully (major bump `5.x`) or note as dev-only risk in final report. | S |
| SEC-12 | **Low** | `public/sw.js` | Service worker safely caches **only** `/offline.html` (no private diary data, API responses, or signed URLs cached). | Verified safe — keep strict no-cache policy, add inline assertion comment. | — |
| SEC-13 | **Low** | `app/(app)/layout.tsx` / `lib/rate-limit.ts` | In-memory rate limiter doesn't persist across serverless instances. | Document Upstash Redis / Vercel WAF manual step for production hardening. | — |

---

## 3. Phase 2 — Mobile P0 Bugs (360px+)

| ID | Severity | File(s) | Issue | Fix | Effort |
|---|---|---|---|---|---|
| MOB-01 | **P0** | `app/globals.css` (L232), `components/app-shell.tsx` | `body { padding-bottom: env(safe-area-inset-bottom); }` makes `document` taller than `100dvh` on notched devices while `AppShell` is `h-[100dvh]`, causing the bottom nav to scroll/jitter! | Remove `padding-bottom` from `body` (keep safe-area padding inside `AppShell`'s bottom nav and `/login`). Verify `/login` remains vertically scrollable. | S |
| MOB-02 | **P0** | `components/location/location-view.tsx` | Left `<aside>` is `shrink-0` with no max-height on mobile, pushing the map `<section>` completely off-screen below `100dvh`. Manual search is always expanded. Duplicate `LocateFixed` Recenter button (one in panel + one floating on map). | On `< lg`, put **map + compact partner distance pill first** (top ~45–52% height), scrollable controls drawer/panel underneath, manual city/coords search collapsed inside a toggle, and keep only **one** floating Recenter button. | M |
| MOB-03 | **P0** | `components/app-shell.tsx`, `components/mini-music-bar.tsx`, `diary-view.tsx`, `gallery-view.tsx`, `japan-dream-view.tsx`, `photo-booth-view.tsx`, `dates-view.tsx`, `treats-view.tsx`, `journey-view.tsx` | Inconsistent bottom padding (`none`, `pb-16`, `pb-28`). `MiniMusicBar` is tall (`rounded-3xl`, auto-expanded embed `h-44`) and overlaps page content. | Define one shared bottom clearance CSS token/class (`--bottom-bar-offset` adjusting when MiniMusicBar is active), compact `MiniMusicBar` to a slim single-row pill (collapse embed by default on mobile), and normalize bottom padding across every view. | M |
| MOB-04 | **P0** | `components/ui/sonner.tsx` | Toasts render at `bottom-center` with no offset (covering mobile bottom nav & MiniMusicBar) and hardcoded `#2c2420`/`#faf6f0`/`#d49b35`. | Add `mobileOffset` / `offset` above bottom nav (+ MiniMusicBar) and style with semantic tokens (`var(--popover)`, `var(--popover-foreground)`, `var(--border)`). | S |
| MOB-05 | **P0** | `components/ui/dialog.tsx` | Uses `top-1/2 -translate-y-1/2 max-h-[90vh]` — clips behind mobile virtual keyboard (`dvh` / `visualViewport` shrinks). | Switch to `max-h-[min(88dvh,calc(100dvh-2rem))]` with safe top/bottom alignment/scrolling on mobile so inputs & submit buttons stay visible when the keyboard opens. | S |
| MOB-06 | **P0** | `components/diary/diary-view.tsx` | Pressing Android hardware/gesture Back in mobile `editor` mode navigates away from `/diary` instead of returning to the `list` pane. | Push a history state (`{ diaryPane: "editor" }`) when opening editor/create on mobile and handle `popstate` to return to `list` cleanly (also keep the UI Back button calling `history.back()` when pushed). | S |

---

## 4. Phase 3 — Performance Findings

| ID | Severity | File(s) | Issue | Fix | Effort |
|---|---|---|---|---|---|
| PERF-01 | **P1** | `app/(app)/page.tsx`, `app/(app)/gallery/page.tsx`, `app/(app)/diary/page.tsx`, `lib/actions/photos.ts`, `components/gallery/gallery-view.tsx` | Home, Gallery, and Diary load **all** photos/entries with no `.limit()` or pagination, and serve full-resolution 1600px JPEGs in grids without thumbnails. | Paginate Gallery (`24`/page + "Load more" action) and Diary (`30`/page + "Load more"), limit Home Book query (milestones + latest 12), use Supabase Storage transform thumbnails where available with graceful fallback, and ensure `loading="lazy"` + `decoding="async"`. | L |
| PERF-02 | **P1** | `app/(app)/layout.tsx`, `lib/supabase/auth-cache.ts` (new) | Layout runs **8 DB queries** + signs songs & avatars on **every** route navigation, and `getUser()` is repeated across layout, pages, and actions. | Wrap `getUser()` in `React.cache()`; narrow layout queries (remove `photo_reactions`/`photo_comments`/`treat_orders`/`life_moments`/`couple_reminders` from initial SSR shell or fetch lazily only when Calendar drawer opens, keeping only lightweight counts + songs + avatars!). | M |
| PERF-03 | **P1** | `components/location/location-view.tsx` | `fetchShortestRoadRoute()` (OSRM HTTP API) fires every **4s** because `routePair` creates a new object ref on every poll even if coordinates didn't move! | Key OSRM lookup by rounded coordinate pair string (`lat.toFixed(4),lng.toFixed(4)|...`) and only re-fetch when either partner moves > 50m (with simple cache ref). Increase poll interval to 10s (or Realtime Postgres Changes) and pause when hidden. | S |
| PERF-04 | **P1** | `components/dates/watch-party-panel.tsx`, `components/dates/dates-view.tsx`, `components/japan/triple-clock.tsx`, `components/location/location-view.tsx` | Background timers (`setInterval`) — `location-view` clock tick & `triple-clock` run even while tab is hidden. | Gate `clockNow` and `triple-clock` ticks with `document.hidden` / `visibilitychange`. | S |
| PERF-05 | **P1** | `app/(app)/page.tsx`, `app/(app)/booth/page.tsx`, `app/(app)/location/page.tsx` | Heavy client bundles (`DiaryBook` + `page-flip`, `PhotoBoothView`, `LocationView`) are statically imported instead of lazy-loaded. | Wrap heavy views (or `DiaryBook` / `PhotoBoothView` heavy tabs like `LiveCallBooth` / `PurikuraStudio`) in `next/dynamic` with warm skeletons. | M |
| PERF-06 | **P2** | `lib/` / `components/` | Verify unused files/exports (`lib/supabase/middleware.ts` appeared unreferenced only due to `proxy.ts` importing it via `@/` — actually **used**). Check `package.json` deps — all 10 runtime packages are actively imported. | Keep runtime deps clean; audit and remove dead CSS classes / unused helpers during refactor. | S |

---

## 5. Phase 4 — Design System & UI/UX Findings (P1, P2)

| ID | Severity | File(s) | Issue | Fix | Effort |
|---|---|---|---|---|---|
| UI-01 | **P1** | `app/globals.css`, **27 component files (113 occurrences)** | `bg-espresso text-ivory` flips contrast in dark mode; `:focus-visible` hardcoded `#c88f2e`; Leaflet controls/popups hardcoded light colors. | Replace semantic-inverting `bg-espresso text-ivory` usages with explicit `bg-ink-fixed text-cream-fixed` or `bg-primary text-primary-foreground`; bind `:focus-visible` to `var(--ring)` and Leaflet controls/popups to `--paper`, `--foreground`, `--border`. | L |
| UI-02 | **P1** | `app/layout.tsx`, `app/manifest.ts`, `components/theme-context.tsx` | Browser `<meta name="theme-color">` is static `#F3ECE2` (doesn't update in dark mode or palette changes); manifest has `#2b221d`. | Dynamically update `<meta name="theme-color">` in `themeInitScript` & `applyThemeToDocument()` to match active `--background` token. | S |
| UI-03 | **P1** | `components/app-shell.tsx` | Mobile header crowds 6–7 buttons at 360px; `"More"` bottom nav button shows **no active state** when on `/gallery`, `/booth`, `/play`, `/japan`, `/journey`, `/location`; nav items/swatches/header buttons are below 44px (`h-6`, `h-9`, `min-h-[38px]`). | Unclutter mobile header (keep Menu, Title, Search, Pulse — move Dark/Music/Lang into drawer or compact overflow); highlight `"More"` when on any drawer route; add quick-access pills inside `"More"` / top drawer for **GPS**, **Gallery**, and **Play**; enforce **44px minimum tap targets** on interactive controls. | M |
| UI-04 | **P1** | Shared layout / pages | No unified `PageFrame` wrapper or consistent type scale/radius/shadow rhythm across routes. | Create `components/ui/page-frame.tsx` (single padding, max-width, bottom clearance, header scale) and apply consistently across feature pages. | M |
| UI-05 | **P1** | `components/app-shell.tsx` | No offline indicator banner when connectivity drops. | Add a subtle non-blocking `OfflineBanner` component (`online`/`offline` listeners) using semantic tokens. | S |
| UI-06 | **P1** | `components/diary-book/diary-book.tsx`, `app/globals.css` | `.book-page-surface` hides scrollbars with zero scroll hint; `swipeDistance: 28` causes accidental flips when scrolling; hardcoded `#dfcfba` sheet borders in dark mode. | Add subtle bottom fade + bouncing chevron scroll hint when a page overflows vertically, increase `swipeDistance` to `60`+ (and disable flip when dragging vertically inside scrollable pages), and use `border-border` instead of `#dfcfba`. | S |
| UI-07 | **P2** | `components/meaningful-calendar.tsx`, `diary-book.tsx`, `location-sync-agent.tsx`, `photo-reactions-bar.tsx`, `entry-engagement.tsx`, `diary-view.tsx`, `app/not-found.tsx` | Hardcoded `"Vinay"`/`"Ririn"` and `"2026-11-16"` leak into Couple #2 (`Vin & May`) UI; `not-found.tsx` missing `tl`. | Use `useCoupleProfile()` for partner names and anniversary date everywhere; add `tl` copy to `not-found.tsx`. | S |
| UI-08 | **P2** | All routes | Some panels lack friendly error/empty/skeleton polish. | Add/standardize warm skeletons & empty states during Phase 4 pass. | M |

---

## 6. Execution Plan (Awaiting Approval)

Once approved, I will create a new branch (e.g., `polish/native-pwa-upgrade`) and execute in order with small commits + `tsc`, `lint`, `test`, and `build` after each phase:

1. **Phase 1 — Security:** Draft `supabase/migrations/0019_security_hardening.sql` for your review (fixes SEC-01, SEC-02, SEC-05, location pin ownership), fix SSRF (SEC-03), Leaflet XSS (SEC-04), opt-in location privacy + Stop Sharing (SEC-06), Couple #1 storage prefix check (SEC-07), seed/doc password cleanup (SEC-08), upload SVG/size validation (SEC-09), dynamic push names (SEC-10).
2. **Phase 2 — Mobile P0 Bugs:** Fix `body` safe-area scroll/nav lock (MOB-01), redesign `/location` mobile-first layout (MOB-02), normalize bottom clearance & compact `MiniMusicBar` (MOB-03), fix Sonner offset/theme (MOB-04), keyboard-safe `Dialog` (MOB-05), Android back button in `/diary` (MOB-06).
3. **Phase 3 — Performance:** Paginate Gallery/Diary + Home limit + thumbnail strategy (PERF-01), `React.cache` auth + trim `app/(app)/layout.tsx` queries (PERF-02), stop OSRM 4s polling spam & tune location polling (PERF-03), pause idle ticks when hidden (PERF-04), `next/dynamic` for heavy views (PERF-05), dead-code check (PERF-06).
4. **Phase 4 — Design System & UI:** Fix all 113 `bg-espresso`/`text-ivory` inversions & Leaflet dark/theme tokens (UI-01), dynamic `theme-color` (UI-02), uncluttered 360px header + active `"More"` + quick GPS/Gallery/Play + 44px targets (UI-03), shared `PageFrame` (UI-04), `OfflineBanner` (UI-05), Book scroll hint & anti-accidental-flip (UI-06), multi-couple name/date fixes & `tl` 404 (UI-07), skeletons/empty states (UI-08).
5. **Phase 5 — Delight (Proposal Only First):** Present 8 ranked ideas with effort/value for you to pick from, then implement chosen items with subtle `prefers-reduced-motion`-safe Framer Motion transitions.
6. **Final Report:** Real before/after measurements (build bundle sizes, query counts, Lighthouse if runnable), items that could not be tested locally, and manual Supabase/Vercel steps.

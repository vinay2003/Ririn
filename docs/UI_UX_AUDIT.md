# UI/UX Audit & Design System Proposal

**Audit Date:** 2026-12-24  
**Scope:** Existing UI audit + target Couple Gaming Platform visual language & 15-screen architecture.

---

## 1. Existing Visual Identity & Strengths

- **Current Aesthetic:** Warm **Diarly × Physical Paper Journal** (`#f3ece2` desk ivory, `#2b221d` espresso ink, `#c88f2e` amber gold, `Playfair Display` headings, `Plus Jakarta Sans` UI, `Caveat` handwritten accents).
- **Strong Foundations:**
  - **5 Built-in Theme Palettes** (`amber`, `rose`, `sakura`, `sage`, `lavender`) + **User Custom Theme Creator** (`ThemeCreatorModal`) + **Candlelit Dark Mode** (`data-mode="dark"`).
  - **Bilingual Switcher** (`ID | EN`) with Indonesia/India flags.
  - **Consistent Mobile Shell** (`AppShell`): `100dvh` locked viewport, collapsible drawer, thumb-friendly 5-item mobile bottom navigation bar, safe-area inset helpers (`.pt-safe`, `.pb-safe`, `.pl-safe`, `.pr-safe`).
  - **Global Search (`⌘K`)** and **Custom Emoji & Sticker Studio**.
  - **Watch Party True Mobile Fullscreen** (`body[data-watch-fs="1"]` + `visualViewport` tracking + floating PIP cameras).

---

## 2. Existing UI/UX Problems Found

| # | Issue | Location | Severity | User Impact |
|---|-------|----------|----------|-------------|
| 1 | **Dark-mode semantic color inversion trap** | `app/globals.css`, multiple components | High | `--color-espresso` maps to `--foreground` (light cream in dark mode!) and `--color-ivory` maps to `--paper` (dark brown). Components using `bg-espresso text-ivory` accidentally flip contrast unless overridden with explicit hex (`#2c2420` / `#faf6f0`). |
| 2 | **Navigation crowding** | `components/app-shell.tsx` | High | Sidebar already holds **10 nav links** across 2 groups + Search + Stickers + Pulse + Calendar + Music + Theme Studio + Language + Settings/Logout. Adding a 24-game platform directly inside this list would overwhelm mobile & desktop users. |
| 3 | **Single-game `/play` lacks discovery** | `app/(app)/play/page.tsx` | High | Clicking `Truth or Dare` goes straight to one game with zero category browser, daily challenge card, room lobby, or player stats. |
| 4 | **No visual data storytelling** | Across app | Medium | Zero interactive graphs or progress visuals — scores are plain `🤍 3 · 💛 4` numbers. |
| 5 | **Small `components/ui` library** | `components/ui/` (7 primitives) | Medium | Missing reusable `Card`, `Badge`, `Tabs`, `Progress`, `Sheet`/`Drawer`, `Tooltip`, `Switch`, `Avatar`, `Select` — causing duplicated ad-hoc Tailwind pill/card styling across pages. |
| 6 | **Oversized page components** | `treats-view.tsx`, `watch-party-panel.tsx`, `location-view.tsx` | Medium | Visual inconsistency in spacing, border-radius (`rounded-2xl` vs `rounded-3xl` vs `rounded-[1.75rem]`), and button heights (`h-8` vs `h-9` vs `h-10` vs `min-h-[44px]`). |
| 7 | **Error/404 pages ignore selected language & dark mode nuance** | `app/error.tsx`, `app/not-found.tsx` | Low | Always render Indonesian copy. |
| 8 | **No dedicated game thumbnails / cover art** | `components/game/` | Medium | Lack of cohesive card identity for browsing 24+ games. |
| 9 | **Inconsistent focus/ARIA labels on icon buttons** | Various views | Low | Some dynamically styled buttons lack clear `aria-pressed` / `aria-live` announcements for screen readers (especially turn changes & timer ticks). |

---

## 3. Proposed Visual Direction: "Warm Romantic Gaming Lounge"

Keep the beloved warm luxury identity of the existing app (so existing diary/memories users still feel at home!) and layer a **clean, refined gaming-lounge shell** for `/play/*` (without childish neon clichés or cluttered RGB chaos):

### Color Token Additions (Preserving Light & Dark Parity)
- Fix the semantic naming trap by introducing **explicit invariant tokens**:
  - `--ink-fixed: #2c2420` (always dark) & `--cream-fixed: #faf6f0` (always light)
  - `--surface-elevated`: subtle translucent glass card (`backdrop-blur-md`) for lobby overlays & score cards
  - `--category-romantic`: soft rose-gold (`#c26d7a` light / `#df8e9a` dark)
  - `--category-fun`: warm amber (`#c88f2e` light / `#dfaa4e` dark)
  - `--category-competitive`: deep indigo-plum (`#635699` light / `#9d8fd9` dark)
  - `--category-date`: calm sage (`#4d7d60` light / `#7eb894` dark)
  - `--status-online`: `#10b981` | `--status-waiting`: `#d97706` | `--status-locked`: `#e11d48`

### Typography Hierarchy
- **Display / Game Titles:** `Playfair Display` (600–700) — romantic, premium editorial feel.
- **UI / Controls / Data:** `Plus Jakarta Sans` (500–700, `tabular-nums` for scores/timers/charts).
- **Playful Accents / Notes / Stamps:** `Caveat` (handwritten score stamps & game notes).

### Design Guardrails
- **Do:** Consistent `rounded-2xl` (controls/subcards) & `rounded-3xl` (stage/hero), crisp 1px borders, soft layered shadows, purposeful 60fps `transform`/`opacity` micro-interactions, `prefers-reduced-motion` support, minimum `44px` touch targets, `16px` mobile inputs to avoid iOS zoom.
- **Don't:** No harsh pure black `#000`, no heavy rainbow neon gradients, no cluttered dashboards, no looping idle animations that drain phone batteries at night, no repetitive identical icon-only cards.

---

## 4. Complete 15-Screen Architecture & User Journeys

| # | Screen | Route / Location | Primary Goal & Key Modules | Navigation Path |
|---|--------|------------------|----------------------------|-----------------|
| 1 | **Landing Page** | `/welcome` (public, optional for multi-couple) or `/login` (private mode) | Warm hero, preview of 4 categories, CTA to Sign In / Create Couple Space | → Login / Home Dashboard |
| 2 | **Home Dashboard** | `/play` (Gaming Hub Home) | **Hero**: Daily Challenge card, Resume Active Room banner, Quick Play 2-player strip, Partner Online pill, Live Streak mini-ring | → Any Game, Create/Join Room, Analytics |
| 3 | **Explore Games** | `/play/explore` | Filterable grid of all 24+ games: Search, Category chips, Mode filter (`Local` / `Online` / `Solo`), Duration (`2m` / `5m` / `15m`), Player count | → Game Detail / Launch |
| 4 | **Game Categories** | `/play/categories/[slug]` | Dedicated themed shelf for `romantic`, `fun`, `competitive`, `date-night` with curated cover cards | → Individual Game |
| 5 | **Individual Game Screen** | `/play/[gameSlug]` | Clean unified `GameFrame` shell: minimal top HUD (back, score, sound, pause, consent/rules modal), central interactive board/stage, compact bottom action bar | → Game Results / Rematch / Hub |
| 6 | **Create Couple Room** | `/play/rooms/new` | Choose game, mode (`Alternating` / `Best of 3` / `Free Play`), mood/intensity, privacy setting → generates **6-char room code** (e.g. `RV-48K2`) + copy/share link | → Waiting Lobby |
| 7 | **Join Couple Room** | `/play/rooms/join` | Enter 6-char code or open deep link (`/play/room/RV-48K2`), instant validation & friendly error states | → Waiting Lobby |
| 8 | **Waiting Lobby** | `/play/room/[code]` | Both avatars (`Vinay` / `Ririn`), real-time presence dots, ready toggles, game rules preview, quick chat/sticker reactions, **Host Start** button (auto-enabled when both ready!) | → Multiplayer Gameplay |
| 9 | **Multiplayer Gameplay** | `/play/room/[code]/live` | Live synced game board, turn indicator ring, optional timer, floating emoji/sticker reactions, compact corner chat drawer, disconnect/reconnect toast | → Game Results |
| 10 | **Game Results** | Overlay / `/play/results/[sessionId]` | Winner/co-op celebration, points earned, unlocked achievements, score delta, **`Rematch`**, **`Pick Next Game`**, **`Save Memory to Diary`**, **`Back to Hub`** | → Rematch / Explore / History |
| 11 | **Couple Profile** | `/play/profile` | Couple names, avatar pair, anniversary badge, total games, favorite category, custom sticker pack shortcut, bio | → Achievements / History / Settings |
| 12 | **Achievements** | `/play/achievements` | Categorized badge grid (`Streak`, `Mastery`, `Romantic`, `Competitive`, `Night Owl`) with locked/unlocked progress bars | → Profile / Daily Challenges |
| 13 | **Daily Challenges** | `/play/daily` | Today's featured prompt/mini-game, streak flame counter, countdown to midnight reset, completion log, partner status | → Launch Challenge / History |
| 14 | **Game History & Analytics** | `/play/stats` | Interactive charts (Section 5 below) + searchable/filterable past match log with replay/rematch links | → Results / Game |
| 15 | **Settings** | `/play/settings` (or expanded `SettingsModal`) | Theme & dark mode, sound effects, haptics, default game intensity/consent mode, language (`ID`/`EN`), push alerts, video/voice check, backup | → Global |

---

## 5. Graphs, Analytics & Visual Dashboard Plan

All charts will use **real Postgres aggregates only** (zero fake/hardcoded numbers). When no matches exist for a timeframe, show a warm illustrated empty state with a **"Play First Game"** CTA.

| # | Metric / Chart | Chart Type | Data Source | Granularity / Interactivity |
|---|----------------|------------|-------------|-----------------------------|
| 1 | **Games Played Over Time** | Line Chart | `game_sessions` (`ended_at`) | Toggle `7D` / `30D` / `90D` / `All`, hover tooltip with count |
| 2 | **Most Played Games** | Horizontal Bar Chart | `game_sessions` grouped by `game_slug` | Top 8 games, click bar → launch game |
| 3 | **Couple Activity Trends** | Stacked Area Chart | `game_sessions` + `daily_challenge_logs` | Shows solo vs. together live play over weeks |
| 4 | **Weekly Gaming Activity** | Bar / Heatmap Chart | `game_sessions` grouped by weekday | Highlights favorite couple game nights (e.g., Friday/Sunday) |
| 5 | **Win / Loss / Co-op Comparison** | Grouped Bar Chart | `game_session_players` (`is_winner`, `game_mode`) | Player A wins vs Player B wins vs Co-op draws |
| 6 | **Game Category Distribution** | Donut Chart | `game_sessions` joined `games.category` | % share across Romantic / Fun / Competitive / Date Night |
| 7 | **Daily Streak Progress** | Radial / Progress Ring | `daily_challenge_logs` | Current streak, longest streak, 7-day dot calendar |
| 8 | **Achievement Progress** | Horizontal Progress Bars | `couple_achievements` vs `achievements` | % unlocked per category |
| 9 | **Player Performance Comparison** | Dual Radar or Side-by-Side Bars | `game_scores` normalized by game | Average accuracy, speed, wins (competitive games only!) |
| 10 | **Challenge Completion Rate** | Progress Bar + Donut | `daily_challenge_logs` (`completed` / `total`) | Monthly % completion with empty state |

**Recommended Charting Library:** `recharts` (React-native SVG, responsive container, SSR-safe client wrapper, clean theming via CSS variables, ~40–60 kB gzipped lazily loaded only on `/play/stats`).

---

## 6. Mobile & Accessibility Requirements

- **Breakpoints Verified:** `320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px+`.
- **Thumb Zone:** Primary actions (`Spin`, `Lock Answer`, `Next Round`, `Rematch`) sit in the bottom 30% of mobile screens.
- **No Unwanted Body Scroll:** Playable game boards fit inside `100dvh` (`GameFrame`) without pushing buttons below the fold; long histories/rules use drawers or internal scroll panes.
- **Reduced Motion:** Wrap Framer Motion animations in `<MotionConfig reducedMotion="user">`; disable continuous confetti/wheel spin durations when `prefers-reduced-motion: reduce`.
- **Screen Readers:** `aria-live="polite"` regions announce whose turn it is, timer warnings, and round results.

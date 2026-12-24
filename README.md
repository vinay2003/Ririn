# Untuk Ririn, Istriku Tersayang 💛

A private digital keepsake, date-night lounge, and **24-game Couple Gaming Platform** built with **Next.js `16.5.3` (App Router, `proxy.ts`)**, **React `19.3.1`**, **TypeScript `5`**, **Tailwind CSS `4.3.3`**, and **Supabase** (Auth, Postgres RLS, Realtime, Private Storage).

## Key Features

- **Digital Keepsake Book (`/diary`)**: Realistic page-flip journal, notes, reactions & comments, soft piano music, and dual WIB/IST clock.
- **Couple Gallery & Purikura Booth (`/gallery`, `/booth`)**: Private photo storage with signed URLs, reactions, and Japanese Purikura long-distance photo booth.
- **Dates, Voice & Watch Party (`/dates`)**: Watch Together with live video call, mobile fullscreen (`body[data-watch-fs="1"]`), emoji/custom Sticker Studio, voice notes, watchlist, and time capsules.
- **Japan & Food, Treats, Journey & Location (`/japan`, `/treats`, `/journey`, `/location`)**: Shared bucket lists, meetup planner, savings jars, live map, and VAPID web push notifications.
- **Couple Gaming Platform (`/play`)**:
  - **24/24 playable games** across Romantic, Fun, Competitive PvP & Date Night categories (plus Truth or Dare live 2-player Dish at `/play/truth-or-dare`).
  - Private 6-character couple rooms (`/play/rooms/new`, `/play/rooms/join`, `/play/room/[code]`) with rate-limited joins and push invite nudges.
  - Real-data Recharts analytics dashboard (`/play/stats`), Couple Profile (`/play/profile`), Achievements (`/play/achievements`), and Daily Challenge (`/play/daily`).
- **Bilingual (`ID` / `EN`), Light/Dark & 4 Themes**: Mobile-first (`16px` inputs, `>= 44px` tap targets, `prefers-reduced-motion` safe).

## Scripts

```bash
npm run dev      # Start local Next.js dev server
npm test         # Run Vitest unit & rules suite
npx tsc --noEmit # Strict TypeScript check
npm run lint     # ESLint check
npm run build    # Production build (30 routes)
```

## Security & Privacy

- Hardened HTTP headers in `next.config.ts` (CSP, HSTS in production, `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`, `Referrer-Policy`, `COOP`, `Permissions-Policy`).
- Supabase Row Level Security enforced across tables and private storage buckets.
- Production dependency audit: `npm audit --omit=dev` (0 vulnerabilities).
- Never commit `.env.local` or secrets.

## Pending Live Database Migrations

Apply these additive SQL migrations in the Supabase SQL Editor if not yet run on your live project:

1. `supabase/migrations/0016_custom_stickers.sql`
2. `supabase/migrations/0017_gaming_platform_core.sql`

*(Migrations `0001`–`0015` are already documented in `supabase/migrations/`.)*

## Deployment

Deploy on Vercel with your Supabase and optional VAPID push environment variables configured (see `.env.local` locally — never commit it). Documentation and full audit reports live in `docs/`.

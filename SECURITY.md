# Security & Privacy Report — Untuk Ririn

Last audited: Phase 0 hardening (`supabase/migrations/0004_phase0_security_and_authors.sql`).

## 1. Row Level Security (RLS) Matrix

Every table in `public` has RLS enabled, and every policy restricts access strictly to `TO authenticated` **AND** `public.is_couple_member()`.

`public.is_couple_member()` is a `SECURITY INVOKER` SQL function (with `search_path = ''`, revoked from `PUBLIC` and `anon`, granted only to `authenticated`) that verifies:
- `auth.uid() IS NOT NULL`
- `lower(auth.jwt() ->> 'email') IN ('husband@untukririn.app', 'wife@untukririn.app')`

Even if public signups were ever enabled accidentally, no third-party account can read or write any table or storage object.

| Resource | RLS Enabled | Anon Access | Allowed Roles / Condition |
| :--- | :---: | :---: | :--- |
| `public.diary_entries` | Yes | Denied (0 rows) | `authenticated` + `is_couple_member()` |
| `public.photos` | Yes | Denied (0 rows) | `authenticated` + `is_couple_member()` |
| `public.songs` | Yes | Denied (0 rows) | `authenticated` + `is_couple_member()` |
| `public.comfort_notes` | Yes | Denied (0 rows) | `authenticated` + `is_couple_member()` |
| `public.shared_locations` | Yes | Denied (0 rows) | `authenticated` + `is_couple_member()` |
| `storage.objects` (`memories`) | Yes | Denied (0 objects) | `authenticated` + `is_couple_member()` |
| `storage.objects` (`songs`) | Yes | Denied (0 objects) | `authenticated` + `is_couple_member()` |

## 2. Anonymous Verification Output

Verified live via `node scripts/test-rls-anon.mjs`:

```text
PASS [diary_entries]: anon received 0 rows
PASS [photos]: anon received 0 rows
PASS [songs]: anon received 0 rows
PASS [comfort_notes]: anon received 0 rows
PASS [shared_locations]: anon received 0 rows
PASS [storage:memories]: anon listed 0 objects
PASS [storage:songs]: anon listed 0 objects
PASS [storage:memories public URL]: HTTP 400 (private)
```

## 3. Private Media & Avatars
- Both `memories` and `songs` buckets are **private (`public = false`)**.
- Avatars (`avatars/vinay.jpg`, `avatars/ririn.jpg`) were moved out of `public/` into the private `memories` bucket and are served strictly via 24-hour signed URLs (`lib/avatars.ts`, cached per request via React `cache()`).
- Duplicate `public/WhatsApp Image *.jpeg` files and unused starter SVGs were deleted.
- Uploads use server-issued one-time signed upload URLs (`createSignedUploadUrl` → `uploadToSignedUrl`), so session cookies remain **`httpOnly: true`**.

## 4. Author Tracking
- Added nullable `created_by uuid references auth.users(id) default auth.uid()` (with indexes) to `diary_entries`, `photos`, `songs`, and `comfort_notes`.
- Existing rows were backfilled to Vinay (`husband@untukririn.app`).
- Helper module: `lib/author.ts`.

## 5. Authentication & Hardening
- **Server-side login cooldown (`lib/rate-limit.ts`):** After 5 failed attempts, exponential backoff applies (`15s → 30s → 60s → 120s → 300s`), enforced via both an in-memory per-IP/username map and an `httpOnly` cooldown cookie. *(Note: On serverless platforms, memory maps are per-instance; for multi-region persistent rate limiting, back it with Redis/Upstash in a future phase.)*
- **Change Password:** Available in **Settings** (`components/settings-modal.tsx`). Re-verifies current password before updating via `supabase.auth.updateUser`, enforces a minimum length of 10 characters, and displays a strength indicator. No passwords are printed or logged anywhere.

## 6. Crawling & HTTP Security Headers
- `app/robots.ts`: disallows all crawling (`Disallow: /`).
- `next.config.ts`: sets `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), microphone=(self), camera=(self)`, and a scoped `Content-Security-Policy` allowing Supabase, Leaflet/OpenStreetMap, Nominatim, Overpass, OSRM, YouTube-nocookie, Spotify, Google Fonts, and Vercel Speed Insights.

## 7. Open Manual Items (Dashboard)
1. **Rotate the Supabase Secret key** previously shared outside the repo: `Settings → API Keys`.
2. **Create Ririn's account** (`wife@untukririn.app`) with `Auto Confirm User = ON` in `Authentication → Users` (or run `scripts/seed-user.ts` with a fresh secret key).
3. **Enable Leaked Password Protection** in Supabase `Authentication → Password Security`.
4. **Ensure public signups are disabled** in Supabase `Authentication → Providers / Sign In` (defense in depth alongside `is_couple_member()`).

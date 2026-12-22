# Security Audit & Hardening Report — Untuk Ririn

**Audit Date:** 2026-12-22  
**Overall Security Score:** **91 / 100** (up from ~82/100 pre-hardening)  
**Stack:** Next.js `16.5.3` (App Router, `proxy.ts`), React `19.3.1`, TypeScript `5`, Supabase Auth + Postgres (25 RLS tables) + Private Storage (`memories`, `songs`), Tailwind CSS `4`, Zod `4.6.7`.

---

## 1. Architecture & Trust Boundaries

- **Authentication:** Supabase Auth (`signInWithPassword`), phrase-mapped to 2 fixed internal emails (`husband@untukririn.app`, `wife@untukririn.app`). Sessions stored in **`httpOnly`, `SameSite=Lax`, `Secure` (prod)** cookies and validated server-side via `supabase.auth.getUser()` inside [proxy.ts](proxy.ts) + [lib/supabase/middleware.ts](lib/supabase/middleware.ts) on every protected request.
- **Authorization:** Couple-only Postgres Row Level Security (`public.is_couple_member()`, `SECURITY INVOKER`, `search_path=''`) enforced across **all 25 public tables** and **both private Storage buckets** (`memories`, `songs`). `anon` privileges revoked on all recent tables.
- **Sensitive Uploads:** One-time server-issued signed upload tokens (`createSignedUploadUrl`) keep `httpOnly` JWTs hidden from JS. Viewing uses expiring signed URLs (`24h` TTL).
- **Privacy Masking:** Unopened `time_capsules` and undelivered mystery `treat_orders` are **masked server-side** before leaving Server Actions.

---

## 2. Findings & Implemented Fixes

### High Severity

| # | Finding | Affected Files | Root Cause & Impact | Fix Implemented | Status |
|---|---------|----------------|---------------------|-----------------|--------|
| H1 | Unvalidated external song URL scheme (`javascript:` / `data:` XSS risk) | `lib/actions/songs.ts`, `components/songs/songs-section.tsx` | `createSongSchema` allowed arbitrary strings up to 1000 chars and rendered `<a href={song.external_url}>` directly. | Added `isSafeHttpUrl()` in [lib/security.ts](lib/security.ts) (strictly `http:` / `https:`), enforced in both Server Action and client link rendering (`rel="noopener noreferrer"`). | **Fixed & Verified** (27/27 unit tests) |
| H2 | Client-supplied `storagePath` trusted on delete (arbitrary object deletion within bucket) | `lib/actions/photos.ts`, `lib/actions/songs.ts` | `deletePhotoAction` and `deleteSongAction` deleted the `storagePath` parameter passed by the client instead of reading the trusted path from Postgres. | Both actions now fetch `storage_path` directly from Postgres by validated UUID `id`, verify `isSafeStoragePath()`, and ignore untrusted client paths. | **Fixed & Verified** |
| H3 | Missing path-traversal & folder-prefix checks on Storage path writes | `lib/actions/photos.ts`, `lib/actions/songs.ts`, `lib/actions/japan.ts`, `lib/actions/booth.ts`, `lib/actions/treats.ts`, `lib/actions/dates.ts`, `lib/actions/journey.ts` | Several actions accepted arbitrary strings without blocking `..`, `\`, control chars, or cross-folder paths. | Enforced `isSafeStoragePath(path, allowedPrefix)` across all upload/attach actions (`tracks/`, `food-japan/`, `booth-drafts/`, `treats/`, `voice-notes/`, `journey/`). | **Fixed & Verified** (27/27 unit tests) |

### Medium Severity

| # | Finding | Affected Files | Root Cause & Impact | Fix Implemented | Status |
|---|---------|----------------|---------------------|-----------------|--------|
| M1 | Missing HSTS, COOP, `object-src 'none'`, and `X-Powered-By` disclosure | `next.config.ts` | Production responses lacked `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, and sent `X-Powered-By: Next.js`. | Added `poweredByHeader: false`, `HSTS` (prod, 2y + `includeSubDomains; preload`), `COOP: same-origin`, and `object-src 'none'` to CSP. | **Fixed & Verified** (`next build`) |
| M2 | Missing rate limit on password change re-verification & unredacted auth error logs | `lib/actions/auth.ts` | `changePasswordAction` allowed unlimited current-password checks; `loginAction` logged raw auth errors without structured redaction. | Added per-user `checkLoginRateLimit` backoff on `changePasswordAction` and structured JSON `logSecurityEvent()` with automatic secret/email redaction in [lib/security.ts](lib/security.ts). | **Fixed & Verified** |
| M3 | Stale `photo_path` references after Gallery photo delete | `lib/actions/photos.ts` | Deleting a photo auto-synced from `/treats` or `/journey` cleared `gallery_photo_id` (`ON DELETE SET NULL`) but left stale `photo_path`. | `deletePhotoAction` clears both `photo_path` and `gallery_photo_id` on `treat_orders` and `life_moments` before removing storage. | **Fixed & Verified** |

### Low Severity

| # | Finding | Affected Files | Fix Implemented | Status |
|---|---------|----------------|-----------------|--------|
| L1 | `rel="noreferrer"` without explicit `noopener` on `target="_blank"` | `components/songs/songs-section.tsx` | Changed to `rel="noopener noreferrer"`. | **Fixed** |
| L2 | DOM `container.innerHTML = ""` sink in Watch Party YouTube mount | `components/dates/watch-party-panel.tsx` | Replaced with `container.replaceChildren()`. | **Fixed** |
| L3 | 9 `auth_rls_initplan` Postgres WARNings & 3 missing `updated_by` FK indexes | `supabase/migrations/0013_*.sql`, `0014_*.sql` | Resolved via `public.current_author_key()` (`STABLE SECURITY INVOKER`) and FK indexes. Live `get_advisors(performance)` confirmed **0 warnings**. | **Fixed & Verified** |

---

## 3. Automated Test & Verification Results

- **Security Unit Regression Tests (`npx tsx`):** **27 / 27 passed** (URL XSS schemes, path traversal, prefix isolation, log redaction).
- **Live Anonymous RLS Isolation Check:** **25 / 25 public tables protected** (all reject or return 0 rows to `anon`).
- **Live Private Storage Bucket Check:** `memories` = **HTTP 400**, `songs` = **HTTP 400** (unauthenticated public access blocked).
- **Dependency Audit (`npm audit --omit=dev`):** **0 vulnerabilities**.
- **Postgres Functions Check:** `is_couple_member` and `current_author_key` are both `SECURITY INVOKER` (`prosecdef = false`) with locked `search_path = ""`.
- **Supabase Security Advisor:** **0 code-level findings** (1 manual Dashboard setting below).
- **Supabase Performance Advisor:** **0 `auth_rls_initplan` warnings**, **0 `unindexed_foreign_keys` notices**.
- **Static & Build Checks:** `npx tsc --noEmit` (pass), `npm run lint` (pass), `npm run build` (pass, 20/20 routes).

---

## 4. Remaining Risks & Manual Recommendations (9 points deducted)

1. **Rotate Previously Exposed Supabase Secret Key (Manual, Critical if not done):** If the secret key pasted earlier in chat has not been rotated yet, rotate it immediately in Supabase Dashboard → Project Settings → API Keys.
2. **Enable Leaked Password Protection (Manual):** Supabase Dashboard → Authentication → Settings → enable *Leaked Password Protection* (`auth_leaked_password_protection` warning). Confirm public signups are disabled.
3. **Serverless Rate-Limit Persistence:** `lib/rate-limit.ts` uses an in-memory `Map` + `httpOnly` cookie; across multiple cold-started Vercel regions, attackers could hit fresh instances. For maximum hardness, pair with Upstash Redis or Vercel WAF/Rate Limiting.
4. **Magic-Byte Server Verification on Uploads:** Client compression guarantees image/audio format before upload, and Supabase Storage enforces bucket `allowed_mime_types`; full server-side magic-byte scanning is optional if stronger defense against spoofed MIME uploads is needed.
5. **WebRTC TURN Relay & E2E Media:** Watch Party & Live Booth use WebRTC DTLS-SRTP encryption with free Google STUN servers (no paid TURN relay). Add a private TURN server only if restrictive NATs block P2P calls.
6. **CSP `unsafe-inline`:** Next.js App Router inline hydration scripts + `themeInitScript` currently rely on `'unsafe-inline'`; moving to nonce-based CSP is a future hardening enhancement.

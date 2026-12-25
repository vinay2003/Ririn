# Setup Guide — Untuk Ririn, Istriku Tersayang 💛

## 1. Install Dependencies
```bash
npm install
```

## 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase project values:
```bash
cp .env.example .env.local
```
Required in `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

## 3. Run the Database & Storage Migration
Open **Supabase Dashboard → SQL Editor**, paste the entire contents of:
`supabase/migrations/0001_initial_schema.sql`
and click **Run**.

This creates:
- `diary_entries` (with RLS for authenticated users only)
- `photos` (with RLS for authenticated users only)
- `comfort_notes` (pre-seeded with the 3 gentle "Open When..." notes, editable later)
- Private storage bucket `memories` (with RLS policies for authenticated users only)

## 4. Seed the Private Login Account (One-Time)
Pass your Supabase Service Role key and password **temporarily in your shell** (never commit the service role key and never put it in Vercel client env vars):
```bash
SUPABASE_SERVICE_ROLE_KEY="your_service_role_key" \
SEED_USER_PASSWORD="<strong-random-passphrase-12+-chars>" \
npx tsx scripts/seed-user.ts
```
This creates (or updates) both private accounts in Supabase Auth:
- **Vinay:** Username `ririn is my wife` *(internal: `husband@untukririn.app`)*
- **Ririn:** Username `vinay is my husband` *(internal: `wife@untukririn.app`)*
- **Password:** the strong passphrase you passed above (minimum 12 characters; avoid dates or anniversaries!)

## 5. Run Locally
```bash
npm run dev
```
Open http://localhost:3000 (redirects to `/login` when signed out).

## 6. Deploy to Vercel
1. Push the repository to GitHub (`.env.local` is already ignored by `.gitignore`).
2. Import the repository into Vercel.
3. Add **only** these two environment variables in Vercel → Project Settings → Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. Deploy. On Vercel, `x-vercel-ip-country` automatically selects **Indonesian** for visitors from `ID` and **English** for everyone else, while the manual `ID | EN` toggle in the header always overrides it.
5. In **Supabase Dashboard → Authentication → URL Configuration**, add your production Vercel URL as the Site URL.

> **Note on Next.js 16:** Next.js 16 replaces `middleware.ts` with `proxy.ts`. This project uses `proxy.ts` as the entrypoint, delegating session refresh, auth redirects, and first-visit language detection to `lib/supabase/middleware.ts`.

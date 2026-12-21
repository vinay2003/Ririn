/**
 * Anonymous RLS verification test.
 * Proves that an unauthenticated request using only NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * receives ZERO rows from every table and is denied from listing private storage buckets.
 *
 * Usage: node scripts/test-rls-anon.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  process.exit(1);
}

const anon = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const TABLES = [
  "diary_entries",
  "entry_reactions",
  "entry_comments",
  "photos",
  "photo_reactions",
  "photo_comments",
  "songs",
  "comfort_notes",
  "shared_locations",
  "game_prompts",
  "game_history",
  "booth_sessions",
  "dream_items",
];

let failed = false;

for (const table of TABLES) {
  const { data, error } = await anon.from(table).select("*");
  const rowCount = Array.isArray(data) ? data.length : 0;
  if (rowCount > 0) {
    console.error(`FAIL [${table}]: anon received ${rowCount} rows!`);
    failed = true;
  } else {
    console.log(`PASS [${table}]: anon received 0 rows${error ? ` (${error.code})` : ""}`);
  }
}

for (const bucket of ["memories", "songs"]) {
  const { data, error } = await anon.storage.from(bucket).list("", { limit: 10 });
  const count = Array.isArray(data) ? data.length : 0;
  if (count > 0) {
    console.error(`FAIL [storage:${bucket}]: anon listed ${count} objects!`);
    failed = true;
  } else {
    console.log(
      `PASS [storage:${bucket}]: anon listed 0 objects${error ? ` (${error.message})` : ""}`
    );
  }
}

// Also verify public avatar paths return denied / not listed via direct public URL
const avatarRes = await fetch(
  `${url}/storage/v1/object/public/memories/avatars/vinay.jpg`,
  { method: "HEAD" }
);
if (avatarRes.status === 200) {
  console.error("FAIL [storage:memories public URL]: avatar is publicly reachable!");
  failed = true;
} else {
  console.log(`PASS [storage:memories public URL]: HTTP ${avatarRes.status} (private)`);
}

if (failed) {
  process.exit(1);
}
console.log("\nAll anonymous RLS & private-storage checks passed.");

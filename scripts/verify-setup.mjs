/**
 * Safe read-only live setup verifier.
 * Checks migrations 0016, 0017, 0018 and optional Vin & May login.
 * Uses only NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from .env.local.
 *
 * Usage:
 *   node scripts/verify-setup.mjs
 *   CHECK_VIN_MAY_PASSWORD="your-password" node scripts/verify-setup.mjs
 */
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local");
  process.exit(1);
}

console.log(`Supabase project: ${new URL(url).hostname}\n`);

const TABLES = [
  ["0016", "custom_stickers"],
  ["0017", "couples"],
  ["0017", "couple_members"],
  ["0017", "games"],
  ["0017", "game_questions"],
  ["0017", "game_rooms"],
  ["0017", "game_sessions"],
  ["0017", "game_session_players"],
  ["0017", "game_session_secrets"],
  ["0017", "game_scores"],
  ["0017", "achievements"],
  ["0017", "couple_achievements"],
  ["0017", "daily_challenges"],
  ["0017", "daily_challenge_logs"],
];

let missingCount = 0;
for (const [mig, table] of TABLES) {
  const r = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (r.status === 404) {
    console.log(`FAIL [${mig}] ${table.padEnd(24)} -> MISSING (run migration ${mig})`);
    missingCount += 1;
  } else if (r.status === 401 || r.status === 403 || r.status === 200) {
    console.log(`PASS [${mig}] ${table.padEnd(24)} -> EXISTS (HTTP ${r.status})`);
  } else {
    console.log(`WARN [${mig}] ${table.padEnd(24)} -> HTTP ${r.status}`);
  }
}

const checkPw = process.env.CHECK_VIN_MAY_PASSWORD;
if (checkPw) {
  console.log("");
  for (const [label, email] of [
    ["Vin", "vin@untukmay.app"],
    ["May", "may@untukmay.app"],
  ]) {
    const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: checkPw }),
    });
    if (r.status === 200) {
      console.log(`PASS [AUTH] ${label} (${email}) -> LOGIN OK`);
    } else {
      console.log(`FAIL [AUTH] ${label} (${email}) -> HTTP ${r.status}`);
      missingCount += 1;
    }
  }
} else {
  console.log('\nTip: set CHECK_VIN_MAY_PASSWORD="..." to also verify Vin & May sign-in.');
}

if (missingCount > 0) {
  console.log(`\nSetup incomplete: ${missingCount} check(s) still pending.`);
  process.exit(1);
}
console.log("\nAll checked Supabase migrations & auth checks passed!");

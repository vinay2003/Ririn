/**
 * One-time seed script to create both private login accounts (Vinay & Ririn) in Supabase Auth.
 *
 * Usage:
 *   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" SEED_USER_PASSWORD="<strong-12+-char-passphrase>" npx tsx scripts/seed-user.ts
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SEED_USER_PASSWORD
 * from environment variables (or .env.local). NEVER commit your service role key.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const ACCOUNTS = [
  {
    email: "husband@untukririn.app",
    username: "ririn is my wife",
    displayName: "Vinay",
  },
  {
    email: "wife@untukririn.app",
    username: "vinay is my husband",
    displayName: "Ririn",
  },
];

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const seedPassword = process.env.SEED_USER_PASSWORD;

  if (!supabaseUrl) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL in .env.local or environment.");
    process.exit(1);
  }
  if (!serviceRoleKey) {
    console.error(
      "Missing SUPABASE_SERVICE_ROLE_KEY. Set it temporarily in your shell when running this script (never commit it!)."
    );
    process.exit(1);
  }
  if (!seedPassword || seedPassword.length < 12) {
    console.error("Missing or too-short SEED_USER_PASSWORD (min 12 chars). Avoid dates or anniversaries.");
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: listData, error: listError } = await supabase.auth.admin.listUsers({
    perPage: 200,
  });
  if (listError) {
    console.error("Failed to list users:", listError.message);
    process.exit(1);
  }

  for (const acc of ACCOUNTS) {
    const existing = listData.users.find(
      (u) => u.email?.toLowerCase() === acc.email.toLowerCase()
    );

    if (existing) {
      const { error } = await supabase.auth.admin.updateUserById(existing.id, {
        password: seedPassword,
        email_confirm: true,
        user_metadata: { username: acc.username, display_name: acc.displayName },
      });
      if (error) {
        console.error(`Failed to update ${acc.displayName}:`, error.message);
        process.exit(1);
      }
      console.log(`Updated ${acc.displayName} ("${acc.email}") -> username: "${acc.username}"`);
    } else {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: acc.email,
        password: seedPassword,
        email_confirm: true,
        user_metadata: { username: acc.username, display_name: acc.displayName },
      });
      if (error) {
        console.error(`Failed to create ${acc.displayName}:`, error.message);
        process.exit(1);
      }
      console.log(`Created ${acc.displayName} ("${created.user.email}") -> username: "${acc.username}"`);
    }
  }
}

main().catch((err) => {
  console.error("Unexpected error while seeding users:", err);
  process.exit(1);
});

/**
 * One-time seed script to create the separate Vin & May couple accounts in Supabase Auth
 * and link them to Couple #2 ("Vin & May" — Table Tennis Duo 🏓).
 *
 * Usage (pass secrets temporarily in your shell — NEVER commit them!):
 *   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" \
 *   SEED_USER_PASSWORD="<strong-12+-char-passphrase>" \
 *   npx tsx scripts/seed-vin-may.ts
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const ACCOUNTS = [
  {
    email: "vin@untukmay.app",
    username: "may is my wife",
    displayName: "Vin",
    role: "partner_a" as const,
  },
  {
    email: "may@untukmay.app",
    username: "vin is my husband",
    displayName: "May",
    role: "partner_b" as const,
  },
];

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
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
    if (!(key in process.env)) process.env[key] = value;
  }
}

async function main() {
  loadEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const seedPassword = process.env.SEED_USER_PASSWORD;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)."
    );
    process.exit(1);
  }
  if (!seedPassword || seedPassword.length < 12) {
    console.error("Missing or too-short SEED_USER_PASSWORD (min 12 chars). Avoid dates or anniversaries.");
    process.exit(1);
  }

  console.log(`Target Supabase project: ${new URL(supabaseUrl).hostname}`);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: listData, error: listError } = await supabase.auth.admin.listUsers({
    perPage: 200,
  });
  if (listError) {
    console.error("Failed to list users:", listError.message);
    process.exit(1);
  }

  const userIds: Record<string, string> = {};

  for (const acc of ACCOUNTS) {
    const existing = listData.users.find(
      (u) => u.email?.toLowerCase() === acc.email.toLowerCase()
    );
    if (existing) {
      const { error } = await supabase.auth.admin.updateUserById(existing.id, {
        password: seedPassword,
        email_confirm: true,
        user_metadata: {
          username: acc.username,
          display_name: acc.displayName,
          couple: "vin-may",
          hobby: "table_tennis",
        },
      });
      if (error) {
        console.error(`Failed to update ${acc.displayName}:`, error.message);
        process.exit(1);
      }
      userIds[acc.email] = existing.id;
      console.log(`Updated ${acc.displayName} ("${acc.email}") -> username: "${acc.username}"`);
    } else {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: acc.email,
        password: seedPassword,
        email_confirm: true,
        user_metadata: {
          username: acc.username,
          display_name: acc.displayName,
          couple: "vin-may",
          hobby: "table_tennis",
        },
      });
      if (error) {
        console.error(`Failed to create ${acc.displayName}:`, error.message);
        process.exit(1);
      }
      userIds[acc.email] = created.user.id;
      console.log(`Created ${acc.displayName} ("${created.user.email}") -> username: "${acc.username}"`);
    }
  }

  // Link both users to Couple #2 ("Vin & May") if migrations 0017 & 0018 have been run
  const { data: existingCouple, error: coupleErr } = await supabase
    .from("couples")
    .select("id")
    .eq("name", "Vin & May")
    .limit(1)
    .maybeSingle();

  if (coupleErr) {
    console.warn(
      "\nNote: Auth users are ready! Run migrations 0016, 0017, and 0018 in Supabase SQL Editor,"
    );
    console.warn("then re-run this script to link Vin & May to their isolated couple workspace.");
    return;
  }

  let coupleId = existingCouple?.id;
  if (!coupleId) {
    const { data: createdCouple, error: createCoupleErr } = await supabase
      .from("couples")
      .insert({
        name: "Vin & May",
        anniversary_date: "2007-05-01",
        invite_code: "VINMAY",
      })
      .select("id")
      .single();
    if (createCoupleErr || !createdCouple) {
      console.error("Failed to create Vin & May couple row:", createCoupleErr?.message);
      process.exit(1);
    }
    coupleId = createdCouple.id;
  }

  for (const acc of ACCOUNTS) {
    const uid = userIds[acc.email];
    const { error: memErr } = await supabase
      .from("couple_members")
      .upsert(
        {
          couple_id: coupleId,
          user_id: uid,
          display_name: acc.displayName,
          role: acc.role,
        },
        { onConflict: "couple_id,user_id" }
      );
    if (memErr) {
      console.error(`Failed to link ${acc.displayName} to Vin & May:`, memErr.message);
      process.exit(1);
    }
  }

  console.log(`\nLinked Vin & May to isolated couple workspace (${coupleId}) — Table Tennis Duo 🏓`);

  // Verify sign-in immediately with the publishable key (never prints password)
  if (publishableKey) {
    const anonClient = createClient(supabaseUrl, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    for (const acc of ACCOUNTS) {
      const { error: verifyErr } = await anonClient.auth.signInWithPassword({
        email: acc.email,
        password: seedPassword,
      });
      if (verifyErr) {
        console.error(`Verify login FAILED for ${acc.displayName} (${acc.email}):`, verifyErr.message);
      } else {
        console.log(`Verify login OK for ${acc.displayName} -> username: "${acc.username}"`);
      }
    }
  }
}

main().catch((err) => {
  console.error("Unexpected error while seeding Vin & May:", err);
  process.exit(1);
});

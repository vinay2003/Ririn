"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleProfileFromEmail, resolvePersonFromEmail } from "@/lib/author";
import { sendPushToPerson } from "@/lib/push";
import { checkLoginRateLimit, recordFailedLogin } from "@/lib/rate-limit";
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from "@/lib/game-rules/room-code";

const createRoomSchema = z.object({
  gameSlug: z.string().trim().regex(/^[a-z0-9-]+$/),
  mode: z.enum(["online", "local", "solo"]).default("online"),
});

/**
 * Creates a shareable private 6-char room code.
 * Gracefully falls back with a local ephemeral code if migration 0017 is not yet applied.
 */
export async function createGameRoomAction(
  input: z.input<typeof createRoomSchema>
): Promise<{
  code?: string;
  persisted?: boolean;
  error?: string;
}> {
  const parsed = createRoomSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid room parameters" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const code = generateRoomCode(6);

  try {
    const { data: membership } = await supabase
      .from("couple_members")
      .select("couple_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (!membership?.couple_id) {
      return { code, persisted: false };
    }

    const { error } = await supabase.from("game_rooms").insert({
      code,
      couple_id: membership.couple_id,
      game_slug: parsed.data.gameSlug,
      host_user_id: user.id,
      mode: parsed.data.mode,
      status: "lobby",
    });

    if (error) return { code, persisted: false };
    return { code, persisted: true };
  } catch {
    return { code, persisted: false };
  }
}

export async function joinGameRoomAction(
  rawCode: string
): Promise<{
  code?: string;
  gameSlug?: string;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const rlKey = `room-join:${user.id}`;
  const rl = checkLoginRateLimit(rlKey);
  if (!rl.allowed) {
    return { error: `Too many attempts. Wait ${rl.retryAfterSec}s.` };
  }

  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(code)) {
    recordFailedLogin(rlKey);
    return { error: "Please enter a valid 6-character room code." };
  }

  try {
    const { data: room, error } = await supabase
      .from("game_rooms")
      .select("code, game_slug, status, expires_at")
      .eq("code", code)
      .maybeSingle();

    if (error || !room) {
      recordFailedLogin(rlKey);
      return { error: "Room not found or you don't have access." };
    }
    if (Date.parse(room.expires_at) < Date.now() || room.status === "expired") {
      return { error: "This room code has expired." };
    }
    return { code: room.code, gameSlug: room.game_slug };
  } catch {
    return { error: "Rooms require DB migration 0017." };
  }
}

const logRoundSchema = z.object({
  gameSlug: z.string().trim().min(1).max(60),
  kind: z.enum(["truth", "dare"]).default("truth"),
  level: z.enum(["sweet", "deep", "flirty"]).default("sweet"),
  summary: z.string().trim().min(1).max(380),
  winnerKey: z.enum(["vinay", "ririn"]).optional(),
  note: z.string().trim().max(280).default(""),
});

/**
 * Logs a completed match/round cleanly into `game_history` so real stats update immediately
 * across both existing & Wave 1 games (even prior to applying migration 0017).
 */
export async function logGameSessionSummaryAction(
  input: z.input<typeof logRoundSchema>
): Promise<{ ok?: boolean; error?: string }> {
  const parsed = logRoundSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid result payload" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const actor = resolvePersonFromEmail(user.email);
  const { error } = await supabase.from("game_history").insert({
    kind: parsed.data.kind,
    level: parsed.data.level,
    prompt_text: `[${parsed.data.gameSlug}] ${parsed.data.summary}`.slice(0, 400),
    player_key: parsed.data.winnerKey ?? actor,
    outcome: "done",
    note: parsed.data.note,
    created_by: user.id,
  });

  if (error) return { error: error.message };
  revalidatePath("/play");
  revalidatePath("/play/stats");
  revalidatePath("/play/profile");
  revalidatePath("/play/achievements");
  return { ok: true };
}

export async function sendRoomInvitePushAction(
  code: string,
  gameTitle: string
): Promise<{ sent: number; configured: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { sent: 0, configured: false, error: "Unauthorized" };

  const cleanCode = normalizeRoomCode(code);
  if (!isValidRoomCode(cleanCode)) {
    return { sent: 0, configured: false, error: "Invalid room code" };
  }

  const fromPerson = resolvePersonFromEmail(user.email);
  const toPerson: "vinay" | "ririn" = fromPerson === "vinay" ? "ririn" : "vinay";
  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = fromPerson === "ririn" ? profile.wifeName : profile.husbandName;

  const res = await sendPushToPerson(toPerson, {
    title: `${fromName} invited you to play! 🎮`,
    body: `${gameTitle.slice(0, 60)} · Room code: ${cleanCode}`,
    url: `/play/room/${cleanCode}`,
    tag: `room-invite-${cleanCode}`,
  });
  return res;
}

const gameNudgeSchema = z.object({
  gameTitle: z.string().trim().min(1).max(60),
  gamePath: z
    .string()
    .trim()
    .refine((p) => p.startsWith("/play") && !p.startsWith("//"), {
      message: "Invalid game path",
    }),
});

export async function sendGameOnlineNudgeAction(
  gameTitle: string,
  gamePath: string
): Promise<{ sent: number; configured: boolean; error?: string }> {
  const parsed = gameNudgeSchema.safeParse({ gameTitle, gamePath });
  if (!parsed.success) {
    return { sent: 0, configured: false, error: "Invalid game nudge" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { sent: 0, configured: false, error: "Unauthorized" };

  const rlKey = `game-nudge:${user.id}`;
  const rl = checkLoginRateLimit(rlKey);
  if (!rl.allowed) {
    return {
      sent: 0,
      configured: true,
      error: `Please wait ${rl.retryAfterSec}s before pinging again.`,
    };
  }
  recordFailedLogin(rlKey);

  const fromPerson = resolvePersonFromEmail(user.email);
  const toPerson: "vinay" | "ririn" = fromPerson === "vinay" ? "ririn" : "vinay";
  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = fromPerson === "ririn" ? profile.wifeName : profile.husbandName;

  return sendPushToPerson(toPerson, {
    title: `${fromName} is waiting in Games! 🎮`,
    body: `Come online to play ${parsed.data.gameTitle} together 💛`,
    url: parsed.data.gamePath,
    tag: "game-online-nudge",
  });
}

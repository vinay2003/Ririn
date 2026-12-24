const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generates an unambiguous 6-character couple room code (no 0/O/1/I).
 */
export function generateRoomCode(length = 6): string {
  const safeLen = Math.max(6, Math.min(12, length));
  let code = "";
  const buf = new Uint8Array(safeLen);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(buf);
    for (let i = 0; i < safeLen; i += 1) {
      code += ROOM_CODE_ALPHABET[buf[i] % ROOM_CODE_ALPHABET.length];
    }
    return code;
  }
  for (let i = 0; i < safeLen; i += 1) {
    code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function isValidRoomCode(raw: string): boolean {
  return /^[A-Z0-9]{6}$/.test(normalizeRoomCode(raw));
}

export type ScoreOutcome = "win" | "loss" | "draw" | "coop";

/**
 * Pure scoring calculator shared across games & server validators.
 */
export function computeMatchPoints(params: {
  outcome: ScoreOutcome;
  roundsPlayed: number;
  streakBonus?: number;
}): number {
  const rounds = Math.max(1, Math.min(50, Math.floor(params.roundsPlayed)));
  const bonus = Math.max(0, Math.min(100, Math.floor(params.streakBonus ?? 0)));
  if (params.outcome === "win") return Math.min(1000, 25 + rounds * 5 + bonus);
  if (params.outcome === "coop") return Math.min(1000, 15 + rounds * 5 + bonus);
  if (params.outcome === "draw") return Math.min(1000, 15 + rounds * 3 + bonus);
  return Math.min(1000, 5 + rounds * 2);
}

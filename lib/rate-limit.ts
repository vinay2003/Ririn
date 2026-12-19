import "server-only";

interface AttemptRecord {
  count: number;
  blockedUntil: number;
  lastAttempt: number;
}

const MAX_FREE_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 min decay
const BASE_BACKOFF_MS = 15 * 1000; // 15s -> 30s -> 60s -> 120s -> 300s max
const MAX_BACKOFF_MS = 5 * 60 * 1000;

const attempts = new Map<string, AttemptRecord>();

function pruneOldEntries(now: number) {
  if (attempts.size < 200) return;
  for (const [key, rec] of attempts.entries()) {
    if (now - rec.lastAttempt > WINDOW_MS && rec.blockedUntil < now) {
      attempts.delete(key);
    }
  }
}

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  pruneOldEntries(now);
  const rec = attempts.get(key);
  if (!rec) return { allowed: true, retryAfterSec: 0 };

  if (now - rec.lastAttempt > WINDOW_MS && rec.blockedUntil < now) {
    attempts.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }

  if (rec.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((rec.blockedUntil - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedLogin(key: string): {
  retryAfterSec: number;
} {
  const now = Date.now();
  const prev = attempts.get(key);
  const count =
    prev && now - prev.lastAttempt <= WINDOW_MS ? prev.count + 1 : 1;

  let blockedUntil = 0;
  if (count >= MAX_FREE_ATTEMPTS) {
    const exponent = Math.min(count - MAX_FREE_ATTEMPTS, 5);
    const delayMs = Math.min(BASE_BACKOFF_MS * 2 ** exponent, MAX_BACKOFF_MS);
    blockedUntil = now + delayMs;
  }

  attempts.set(key, { count, blockedUntil, lastAttempt: now });
  return {
    retryAfterSec:
      blockedUntil > now ? Math.max(1, Math.ceil((blockedUntil - now) / 1000)) : 0,
  };
}

export function clearLoginAttempts(key: string): void {
  attempts.delete(key);
}

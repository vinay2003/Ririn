/**
 * Shared security validation & safe redacted logging helpers.
 * Safe to import from both Server Actions and Client Components.
 */

const SAFE_URL_PROTOCOLS = new Set(["https:", "http:"]);

/**
 * Validates that a user-provided external URL strictly uses http: or https:.
 * Rejects javascript:, data:, vbscript:, file:, and malformed strings.
 */
export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Validates a Supabase Storage object path against traversal attacks,
 * control characters, leading slashes, and unexpected bucket folders.
 */
export function isSafeStoragePath(
  path: string | null | undefined,
  allowedPrefix?: string
): boolean {
  if (!path || typeof path !== "string") return false;
  if (path.length < 3 || path.length > 500) return false;
  if (path.startsWith("/") || path.includes("\\")) return false;
  if (path.includes("..") || path.includes("//")) return false;
  // Reject ASCII control characters
  for (let i = 0; i < path.length; i += 1) {
    const code = path.charCodeAt(i);
    if (code < 32 || code === 127) return false;
  }
  if (!/^[a-zA-Z0-9._\-/]+$/.test(path)) return false;
  if (allowedPrefix && !path.startsWith(allowedPrefix)) return false;
  return true;
}

/**
 * Validates an internal post-login redirect target to prevent open redirects.
 * Only permits same-origin relative paths (rejecting //, \\, control chars, /login, and /api/*).
 */
export function getSafeRedirectPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code < 32 || code === 127) return "/";
  }
  if (trimmed === "/login" || trimmed.startsWith("/login?") || trimmed.startsWith("/login/")) {
    return "/";
  }
  if (trimmed === "/api" || trimmed.startsWith("/api/")) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

/**
 * Redacts sensitive substrings so logs never expose raw emails, tokens, or passwords.
 */
export function redactIdentifier(value: string | null | undefined): string {
  if (!value) return "unknown";
  const parts = value.split("@");
  if (parts.length === 2) {
    const name = parts[0];
    return `${name.slice(0, 2)}***@${parts[1]}`;
  }
  return value.length > 8 ? `${value.slice(0, 4)}***` : "***";
}

export function logSecurityEvent(
  event:
    | "auth.login_failed"
    | "auth.rate_limited"
    | "auth.login_ok"
    | "auth.password_changed"
    | "auth.password_change_failed"
    | "auth.logout"
    | "storage.invalid_path"
    | "url.invalid_scheme",
  meta: Record<string, string | number | boolean | undefined> = {}
): void {
  const safeMeta: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (v === undefined) continue;
    const lower = k.toLowerCase();
    if (
      lower.includes("password") ||
      lower.includes("token") ||
      lower.includes("secret") ||
      lower.includes("cookie")
    ) {
      safeMeta[k] = "[REDACTED]";
    } else if (lower.includes("email")) {
      safeMeta[k] = redactIdentifier(String(v));
    } else {
      safeMeta[k] = v;
    }
  }
  console.info(
    JSON.stringify({
      ts: new Date().toISOString(),
      scope: "security",
      event,
      ...safeMeta,
    })
  );
}

/**
 * Shared security validation & safe redacted logging helpers.
 * Safe to import from both Server Actions and Client Components.
 */

const SAFE_URL_PROTOCOLS = new Set(["https:", "http:"]);

const ALLOWED_PUSH_HOST_EXACT = new Set([
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "updates-autopush.stage.mozaws.net",
  "updates-autopush.dev.mozaws.net",
  "web.push.apple.com",
  "jmt17.google.com",
]);

const ALLOWED_PUSH_HOST_SUFFIXES = [
  ".push.apple.com",
  ".notify.windows.com",
  ".push.services.mozilla.com",
];

/**
 * Validates that a Web Push subscription endpoint uses HTTPS and belongs to
 * an established browser push service (prevents SSRF when sending pushes).
 */
export function isAllowedPushEndpoint(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (parsed.port && parsed.port !== "443") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_PUSH_HOST_EXACT.has(host)) return true;
    return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

/**
 * Escapes untrusted strings before interpolating into HTML sinks (e.g. Leaflet popups).
 */
export function escapeHtml(raw: string | null | undefined): string {
  if (!raw) return "";
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Validates a storage path is safe AND belongs to the active couple's namespace.
 * Couple #1 ('vinay-ririn') may access legacy root paths (not starting with 'couples/')
 * or 'couples/vinay-ririn/...'. Other couples are strictly confined to their prefix.
 */
export function isSafeCoupleStoragePath(
  path: string | null | undefined,
  couplePrefix: string
): boolean {
  if (!isSafeStoragePath(path)) return false;
  const p = path!;
  const cleanPrefix = couplePrefix.replace(/^\/+|\/+$/g, "");
  if (!cleanPrefix) {
    return !p.startsWith("couples/") || p.startsWith("couples/vinay-ririn/");
  }
  return p.startsWith(`${cleanPrefix}/`);
}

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

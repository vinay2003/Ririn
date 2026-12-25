import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  getSafeRedirectPath,
  isAllowedPushEndpoint,
  isSafeCoupleStoragePath,
  isSafeHttpUrl,
  isSafeStoragePath,
  redactIdentifier,
} from "@/lib/security";

describe("isSafeHttpUrl", () => {
  it("allows https and http URLs", () => {
    expect(isSafeHttpUrl("https://youtube.com/watch?v=abc")).toBe(true);
    expect(isSafeHttpUrl("http://example.com/song.mp3")).toBe(true);
  });

  it("blocks dangerous schemes and invalid inputs", () => {
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeHttpUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
    expect(isSafeHttpUrl(null)).toBe(false);
  });
});

describe("isSafeStoragePath", () => {
  it("accepts clean prefixed paths", () => {
    expect(isSafeStoragePath("stickers/abc-123.png", "stickers/")).toBe(true);
    expect(isSafeStoragePath("tracks/demo.mp3", "tracks/")).toBe(true);
  });

  it("rejects traversal, backslashes, leading slash, and wrong prefix", () => {
    expect(isSafeStoragePath("../secret.png")).toBe(false);
    expect(isSafeStoragePath("stickers/../tracks/a.png", "stickers/")).toBe(false);
    expect(isSafeStoragePath("/stickers/a.png", "stickers/")).toBe(false);
    expect(isSafeStoragePath("stickers\\a.png", "stickers/")).toBe(false);
    expect(isSafeStoragePath("stickers//a.png", "stickers/")).toBe(false);
    expect(isSafeStoragePath("tracks/a.mp3", "stickers/")).toBe(false);
  });
});

describe("redactIdentifier", () => {
  it("masks emails and short identifiers", () => {
    expect(redactIdentifier("wife@untukririn.app")).toBe("wi***@untukririn.app");
    expect(redactIdentifier("abcdef123456")).toBe("abcd***");
    expect(redactIdentifier(undefined)).toBe("unknown");
  });
});

describe("getSafeRedirectPath", () => {
  it("allows valid relative app routes and query strings", () => {
    expect(getSafeRedirectPath("/diary")).toBe("/diary");
    expect(getSafeRedirectPath("/play/room/ABC123")).toBe("/play/room/ABC123");
    expect(getSafeRedirectPath("/dates?tab=watch")).toBe("/dates?tab=watch");
  });

  it("blocks open redirects, login loops, and api targets", () => {
    expect(getSafeRedirectPath("https://evil.example")).toBe("/");
    expect(getSafeRedirectPath("//evil.example")).toBe("/");
    expect(getSafeRedirectPath("/\\evil.example")).toBe("/");
    expect(getSafeRedirectPath("/login")).toBe("/");
    expect(getSafeRedirectPath("/login?next=/diary")).toBe("/");
    expect(getSafeRedirectPath("/api/push/test")).toBe("/");
    expect(getSafeRedirectPath("javascript:alert(1)")).toBe("/");
    expect(getSafeRedirectPath(null)).toBe("/");
    expect(getSafeRedirectPath("")).toBe("/");
  });
});

describe("isAllowedPushEndpoint", () => {
  it("allows established HTTPS Web Push services", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc123")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/xyz")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/QAbc123")).toBe(true);
    expect(isAllowedPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=123")).toBe(true);
  });

  it("blocks SSRF targets, HTTP, non-443 ports, and credentials", () => {
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isAllowedPushEndpoint("https://evil.example/push")).toBe(false);
    expect(isAllowedPushEndpoint("https://169.254.169.254/latest/meta-data/")).toBe(false);
    expect(isAllowedPushEndpoint("https://localhost:3000/api/push")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com:8443/fcm/send/abc")).toBe(false);
    expect(isAllowedPushEndpoint("https://user:pass@fcm.googleapis.com/fcm/send/abc")).toBe(false);
  });
});

describe("escapeHtml", () => {
  it("escapes all HTML special characters including quotes", () => {
    expect(escapeHtml(`<img src=x onerror="alert('xss')">&`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;"
    );
    expect(escapeHtml(null)).toBe("");
  });
});

describe("isSafeCoupleStoragePath", () => {
  it("isolates Couple #1 from Couple #2 namespace and vice versa", () => {
    expect(isSafeCoupleStoragePath("2026/12/photo.jpg", "")).toBe(true);
    expect(isSafeCoupleStoragePath("couples/vinay-ririn/photo.jpg", "")).toBe(true);
    expect(isSafeCoupleStoragePath("couples/vin-may/photo.jpg", "")).toBe(false);
    expect(isSafeCoupleStoragePath("couples/vin-may/2026/12/photo.jpg", "couples/vin-may")).toBe(true);
    expect(isSafeCoupleStoragePath("2026/12/photo.jpg", "couples/vin-may")).toBe(false);
    expect(isSafeCoupleStoragePath("couples/vin-may/../vinay-ririn/a.jpg", "couples/vin-may")).toBe(false);
  });
});

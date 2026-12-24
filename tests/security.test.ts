import { describe, expect, it } from "vitest";
import {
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

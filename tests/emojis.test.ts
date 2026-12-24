import { describe, expect, it } from "vitest";
import {
  EMOJI_CATEGORIES,
  decodeStickerMessage,
  encodeStickerMessage,
  isValidReactionEmoji,
} from "@/lib/emojis";

describe("EMOJI_CATEGORIES", () => {
  it("provides 5 curated categories with rich emoji counts", () => {
    expect(EMOJI_CATEGORIES.length).toBe(5);
    const total = EMOJI_CATEGORIES.reduce((acc, c) => acc + c.emojis.length, 0);
    expect(total).toBeGreaterThanOrEqual(100);
  });
});

describe("isValidReactionEmoji", () => {
  it("accepts emojis and rejects scripts or ASCII text", () => {
    expect(isValidReactionEmoji("💛")).toBe(true);
    expect(isValidReactionEmoji("🍜")).toBe(true);
    expect(isValidReactionEmoji("🫂")).toBe(true);
    expect(isValidReactionEmoji("<script>")).toBe(false);
    expect(isValidReactionEmoji("hello")).toBe(false);
    expect(isValidReactionEmoji("")).toBe(false);
  });
});

describe("sticker message token codec", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";

  it("round-trips valid UUID sticker tokens", () => {
    const encoded = encodeStickerMessage(id);
    expect(encoded).toBe(`[sticker:${id}]`);
    expect(decodeStickerMessage(encoded)).toBe(id);
  });

  it("ignores plain chat text or malformed tokens", () => {
    expect(decodeStickerMessage("miss you sayang")).toBeNull();
    expect(decodeStickerMessage("[sticker:not-a-uuid]")).toBeNull();
  });
});

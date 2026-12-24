import { describe, expect, it } from "vitest";
import {
  buildMemoryDeck,
  getPairCount,
  isBoardComplete,
} from "@/lib/game-rules/memory-match";

describe("memory-match rules", () => {
  it("builds exact paired decks for each difficulty", () => {
    expect(getPairCount("easy")).toBe(6);
    expect(getPairCount("medium")).toBe(8);
    expect(getPairCount("hard")).toBe(10);

    const easy = buildMemoryDeck("easy");
    expect(easy).toHaveLength(12);
    const counts = new Map<string, number>();
    for (const tile of easy) {
      counts.set(tile.pairId, (counts.get(tile.pairId) ?? 0) + 1);
    }
    expect([...counts.values()].every((c) => c === 2)).toBe(true);
  });

  it("uses provided gallery photos when enough are available", () => {
    const photos = Array.from({ length: 6 }).map((_, i) => ({
      id: `p${i}`,
      url: `https://example.com/${i}.jpg`,
      caption: `Memory ${i}`,
    }));
    const deck = buildMemoryDeck("easy", photos);
    expect(deck.every((t) => Boolean(t.imageUrl))).toBe(true);
  });

  it("detects board completion cleanly", () => {
    const deck = buildMemoryDeck("easy");
    expect(isBoardComplete(deck)).toBe(false);
    expect(isBoardComplete(deck.map((c) => ({ ...c, matched: true })))).toBe(true);
  });
});

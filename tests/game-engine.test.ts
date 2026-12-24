import { describe, expect, it } from "vitest";
import {
  computeMatchPoints,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from "@/lib/game-rules/room-code";

describe("room code helpers", () => {
  it("generates unambiguous 6-char uppercase codes", () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(6);
      expect(isValidRoomCode(code)).toBe(true);
      expect(/[0O1I]/.test(code)).toBe(false);
    }
  });

  it("normalizes lowercase and dashed room codes", () => {
    expect(normalizeRoomCode("rv-48k2")).toBe("RV48K2");
    expect(isValidRoomCode("rv 48k2")).toBe(true);
    expect(isValidRoomCode("ab")).toBe(false);
  });
});

describe("computeMatchPoints", () => {
  it("awards fair capped points by outcome", () => {
    expect(computeMatchPoints({ outcome: "win", roundsPlayed: 5 })).toBe(50);
    expect(computeMatchPoints({ outcome: "coop", roundsPlayed: 4, streakBonus: 10 })).toBe(45);
    expect(computeMatchPoints({ outcome: "draw", roundsPlayed: 3 })).toBe(24);
    expect(computeMatchPoints({ outcome: "loss", roundsPlayed: 3 })).toBe(11);
    expect(computeMatchPoints({ outcome: "win", roundsPlayed: 999, streakBonus: 999 })).toBeLessThanOrEqual(1000);
  });
});

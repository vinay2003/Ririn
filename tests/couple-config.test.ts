import { describe, expect, it } from "vitest";
import { COUPLE_CONFIG, getDaysTogetherInfo } from "@/lib/couple-config";

describe("getDaysTogetherInfo", () => {
  it("handles anniversary day exactly", () => {
    const res = getDaysTogetherInfo(new Date(`${COUPLE_CONFIG.anniversaryIso}T12:00:00Z`));
    expect(res.days).toBe(0);
    expect(res.labelEn).toContain("Wedding Day");
  });

  it("counts days after anniversary", () => {
    const res = getDaysTogetherInfo(new Date("2026-11-26T00:00:00Z"));
    expect(res.days).toBe(10);
    expect(res.labelEn).toContain("Day 10");
  });

  it("counts down before anniversary", () => {
    const res = getDaysTogetherInfo(new Date("2026-11-11T00:00:00Z"));
    expect(res.days).toBe(5);
    expect(res.labelEn).toContain("5 days");
  });
});

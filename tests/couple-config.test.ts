import { describe, expect, it } from "vitest";
import { COUPLE_CONFIG, getDaysTogetherInfo, getMilestoneCountdown } from "@/lib/couple-config";
import {
  COUPLE_PROFILES,
  getCoupleStoragePrefix,
  getDisplayNameForSlot,
  resolveAllowedLanguage,
  resolveCoupleKeyFromEmail,
  resolvePersonFromEmail,
} from "@/lib/author";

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

describe("multi-couple isolation helpers", () => {
  it("separates Vinay & Ririn from Vin & May", () => {
    expect(resolveCoupleKeyFromEmail("husband@untukririn.app")).toBe("vinay-ririn");
    expect(resolveCoupleKeyFromEmail("wife@untukririn.app")).toBe("vinay-ririn");
    expect(resolveCoupleKeyFromEmail("vin@untukmay.app")).toBe("vin-may");
    expect(resolveCoupleKeyFromEmail("may@untukmay.app")).toBe("vin-may");
  });

  it("maps partner slots and display names accurately", () => {
    expect(resolvePersonFromEmail("vin@untukmay.app")).toBe("vinay");
    expect(resolvePersonFromEmail("may@untukmay.app")).toBe("ririn");
    expect(getDisplayNameForSlot("vinay", "vin-may")).toBe("Vin");
    expect(getDisplayNameForSlot("ririn", "vin-may")).toBe("May");
    expect(getDisplayNameForSlot("vinay", "vinay-ririn")).toBe("Vinay");
    expect(getDisplayNameForSlot("ririn", "vinay-ririn")).toBe("Ririn");
  });

  it("isolates storage prefixes and Table Tennis metadata", () => {
    expect(getCoupleStoragePrefix("husband@untukririn.app", "stickers")).toBe("stickers/");
    expect(getCoupleStoragePrefix("vin@untukmay.app", "stickers")).toBe("couples/vin-may/stickers/");
    expect(getCoupleStoragePrefix("may@untukmay.app", "tracks")).toBe("couples/vin-may/tracks/");
    expect(COUPLE_PROFILES["vin-may"].hobby).toBe("Table Tennis");
    expect(COUPLE_PROFILES["vin-may"].channelPrefix).not.toBe(
      COUPLE_PROFILES["vinay-ririn"].channelPrefix
    );
  });

  it("restricts allowed languages per couple", () => {
    expect(COUPLE_PROFILES["vinay-ririn"].allowedLanguages).toEqual(["id", "en"]);
    expect(COUPLE_PROFILES["vin-may"].allowedLanguages).toEqual(["en", "tl"]);
    expect(
      resolveAllowedLanguage(
        "tl",
        COUPLE_PROFILES["vinay-ririn"].allowedLanguages,
        COUPLE_PROFILES["vinay-ririn"].defaultLanguage
      )
    ).toBe("id");
    expect(
      resolveAllowedLanguage(
        "id",
        COUPLE_PROFILES["vin-may"].allowedLanguages,
        COUPLE_PROFILES["vin-may"].defaultLanguage
      )
    ).toBe("en");
  });
});

describe("getMilestoneCountdown", () => {
  it("computes upcoming wedding countdown accurately", () => {
    const info = getMilestoneCountdown(new Date("2026-11-06T00:00:00Z"), "2026-11-16");
    expect(info.isUpcomingWedding).toBe(true);
    expect(info.daysFromAnniversary).toBe(10);
    expect(info.daysUntilNextMonthly).toBe(10);
    expect(info.daysUntilNextYearly).toBe(10);
  });

  it("computes next monthly and yearly anniversaries after the date", () => {
    const info = getMilestoneCountdown(new Date("2026-12-01T00:00:00Z"), "2026-11-16");
    expect(info.isUpcomingWedding).toBe(false);
    expect(info.daysFromAnniversary).toBe(15);
    expect(info.nextMonthlyDateIso).toBe("2026-12-16");
    expect(info.daysUntilNextMonthly).toBe(15);
    expect(info.nextYearlyDateIso).toBe("2027-11-16");
  });
});

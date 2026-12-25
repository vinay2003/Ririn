import { describe, expect, it } from "vitest";
import {
  computeBearingDeg,
  formatDistance,
  formatRelativeAge,
  haversineDistanceKm,
  shouldAcceptGpsFix,
  zoomForAccuracy,
} from "@/lib/geo";

describe("haversineDistanceKm & formatDistance", () => {
  it("computes near-zero distance for identical points", () => {
    const p = { lat: -6.2088, lng: 106.8456 };
    expect(haversineDistanceKm(p, p)).toBeCloseTo(0, 5);
  });

  it("computes accurate Jakarta to Delhi distance", () => {
    const jakarta = { lat: -6.2088, lng: 106.8456 };
    const delhi = { lat: 28.6139, lng: 77.209 };
    const km = haversineDistanceKm(jakarta, delhi);
    expect(km).toBeGreaterThan(4900);
    expect(km).toBeLessThan(5100);
  });

  it("formats meters, short km, and long km cleanly", () => {
    expect(formatDistance(0.24)).toBe("240 m");
    expect(formatDistance(12.34)).toBe("12.3 km");
    expect(formatDistance(4987.2)).toBe("4,987 km");
  });
});

describe("computeBearingDeg & zoomForAccuracy", () => {
  it("returns due east (~90deg) and due north (~0deg)", () => {
    expect(
      computeBearingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })
    ).toBeCloseTo(90, 1);
    expect(
      computeBearingDeg({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })
    ).toBeCloseTo(0, 1);
  });

  it("selects tighter zoom for sharper GPS accuracy", () => {
    expect(zoomForAccuracy(12)).toBe(17);
    expect(zoomForAccuracy(80)).toBe(16);
    expect(zoomForAccuracy(400)).toBe(14);
    expect(zoomForAccuracy(1500)).toBe(12);
    expect(zoomForAccuracy(5000)).toBe(10);
  });
});

describe("shouldAcceptGpsFix", () => {
  const sharp = { lat: -6.2, lng: 106.8, accuracy: 15, timestampMs: 10_000 };

  it("always accepts first fix", () => {
    expect(shouldAcceptGpsFix(null, sharp)).toBe(true);
  });

  it("rejects stale fixes and noisy cell spikes when locked on sharp GPS", () => {
    expect(
      shouldAcceptGpsFix(sharp, { ...sharp, timestampMs: 5_000 })
    ).toBe(false);
    expect(
      shouldAcceptGpsFix(sharp, {
        lat: -6.21,
        lng: 106.81,
        accuracy: 600,
        timestampMs: 12_000,
      })
    ).toBe(false);
  });

  it("rejects sub-3m stationary jitter without better accuracy", () => {
    expect(
      shouldAcceptGpsFix(sharp, {
        lat: -6.20001,
        lng: 106.8,
        accuracy: 16,
        timestampMs: 12_000,
      })
    ).toBe(false);
  });

  it("accepts meaningful refresh after >20s", () => {
    expect(
      shouldAcceptGpsFix(sharp, {
        lat: -6.2001,
        lng: 106.8001,
        accuracy: 40,
        timestampMs: 35_000,
      })
    ).toBe(true);
  });
});

describe("formatRelativeAge", () => {
  const now = 1_000_000;
  it("formats ages in en, id, and tl", () => {
    expect(formatRelativeAge(now - 2_000, "en", now)).toBe("Just now");
    expect(formatRelativeAge(now - 2_000, "id", now)).toBe("Baru saja");
    expect(formatRelativeAge(now - 2_000, "tl", now)).toBe("Ngayon lang");
    expect(formatRelativeAge(now - 120_000, "en", now)).toBe("2m ago");
    expect(formatRelativeAge(now - 7_200_000, "id", now)).toBe("2 jam lalu");
  });
});

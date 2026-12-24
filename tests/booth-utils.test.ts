import { describe, expect, it } from "vitest";
import { dataUrlToBlob, sanitizeDownloadFilename } from "@/lib/booth-utils";

describe("booth download helpers", () => {
  it("decodes a base64 PNG data URL into a Blob without using fetch", async () => {
    const sampleDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const blob = dataUrlToBlob(sampleDataUrl);
    expect(blob.type).toBe("image/png");
    expect(blob.size).toBeGreaterThan(0);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x89);
    expect(bytes[1]).toBe(0x50);
  });

  it("decodes a non-base64 UTF-8 data URL", async () => {
    const blob = dataUrlToBlob("data:text/plain;charset=utf-8,hello%20world");
    expect(blob.type).toBe("text/plain");
    expect(await blob.text()).toBe("hello world");
  });

  it("throws on malformed data URLs", () => {
    expect(() => dataUrlToBlob("not-a-data-url")).toThrow("Invalid data URL");
  });

  it("sanitizes download filenames and enforces extensions", () => {
    expect(
      sanitizeDownloadFilename("Purikura Vinay & Ririn!! (portrait_square).PNG", "png")
    ).toBe("purikura-vinay-ririn-portrait-square.png");
    expect(sanitizeDownloadFilename("   ", "jpg")).toBe("untuk-ririn-booth.jpg");
  });
});

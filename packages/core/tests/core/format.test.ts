import { describe, expect, it } from "vitest";

import { formatDate, formatFileSize } from "../../src/core/format.js";

describe("formatFileSize", () => {
  it("formats units", () => {
    expect(formatFileSize()).toBe("-");
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(1023)).toBe("1023 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(5 * 1024 * 1024, { decimals: 0 })).toBe("5 MB");
  });

  it("auto decimals keeps 3 significant digits like Windows", () => {
    expect(formatFileSize(512, { decimals: "auto" })).toBe("512 B");
    expect(formatFileSize(48 * 1024, { decimals: "auto" })).toBe("48.0 KB");
    expect(formatFileSize(512 * 1024, { decimals: "auto" })).toBe("512 KB");
    expect(formatFileSize(1090519, { decimals: "auto" })).toBe("1.04 MB");
  });
});

describe("formatDate", () => {
  it("formats with Intl and falls back", () => {
    expect(formatDate()).toBe("-");
    expect(
      formatDate(Date.UTC(2024, 0, 15), {
        locale: "en-US",
        format: { dateStyle: "short", timeZone: "UTC" },
      })
    ).toBe("1/15/24");
  });
});

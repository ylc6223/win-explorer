import type { FileItem } from "@win-explorer/core";
import { describe, expect, it } from "vitest";
import { getNextSortDescriptor } from "./DetailsView";
import { formatItemModifiedAt, formatItemSize } from "./formatters";

describe("formatters", () => {
  it("leaves folder size empty and formats file size with units", () => {
    const folder: FileItem = { path: "/docs", name: "docs", kind: "directory", size: 4096 };
    expect(formatItemSize(folder)).toBe("");
    expect(formatItemSize({ path: "/a.txt", name: "a.txt", kind: "file", size: 512 })).toBe(
      "512 B"
    );
    expect(formatItemSize({ path: "/b.txt", name: "b.txt", kind: "file", size: 2048 })).toBe(
      "2.0 KB"
    );
    expect(formatItemSize({ path: "/c.txt", name: "c.txt", kind: "file" })).toBe("");
  });

  it("formats modifiedAt when present and returns empty string when absent", () => {
    const ts = Date.UTC(2026, 3, 15, 10, 30);
    const formatted = formatItemModifiedAt({
      path: "/a.txt",
      name: "a.txt",
      kind: "file",
      modifiedAt: ts,
    });
    expect(formatted).toMatch(/\d{4}\/\d{1,2}\/\d{1,2}\s+\d{2}:\d{2}/);
    expect(formatItemModifiedAt({ path: "/a.txt", name: "a.txt", kind: "file" })).toBe("");
  });
});

describe("getNextSortDescriptor", () => {
  it("uses Windows default sort directions when switching to a new column", () => {
    expect(getNextSortDescriptor({ column: "name", direction: "ascending" }, "modifiedAt")).toEqual(
      {
        column: "modifiedAt",
        direction: "descending",
      }
    );
    expect(getNextSortDescriptor({ column: "name", direction: "ascending" }, "size")).toEqual({
      column: "size",
      direction: "descending",
    });
    expect(getNextSortDescriptor({ column: "size", direction: "descending" }, "kind")).toEqual({
      column: "kind",
      direction: "ascending",
    });
    expect(getNextSortDescriptor({ column: "size", direction: "descending" }, "name")).toEqual({
      column: "name",
      direction: "ascending",
    });
  });

  it("toggles direction when clicking the active column", () => {
    expect(getNextSortDescriptor({ column: "name", direction: "ascending" }, "name")).toEqual({
      column: "name",
      direction: "descending",
    });
    expect(
      getNextSortDescriptor({ column: "modifiedAt", direction: "descending" }, "modifiedAt")
    ).toEqual({
      column: "modifiedAt",
      direction: "ascending",
    });
  });
});

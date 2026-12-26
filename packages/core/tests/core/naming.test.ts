import { describe, expect, it } from "vitest";

import { normalizeName, splitExtension, uniqueName, validateName } from "../../src/core/naming.js";

describe("splitExtension", () => {
  it("handles dotfiles and multi-dot names", () => {
    expect(splitExtension("a.txt")).toEqual({ stem: "a", ext: ".txt" });
    expect(splitExtension("a.tar.gz")).toEqual({ stem: "a.tar", ext: ".gz" });
    expect(splitExtension(".env")).toEqual({ stem: ".env", ext: "" });
    expect(splitExtension("README")).toEqual({ stem: "README", ext: "" });
  });
});

describe("uniqueName", () => {
  it("appends (n) before the extension", () => {
    expect(uniqueName("a.txt", [])).toBe("a.txt");
    expect(uniqueName("a.txt", ["/x/a.txt"])).toBe("a (1).txt");
    expect(uniqueName("a.txt", ["a.txt", "a (1).txt"])).toBe("a (2).txt");
    expect(uniqueName("a (1).txt", ["a (1).txt"])).toBe("a (2).txt");
    expect(uniqueName("dir", ["dir"])).toBe("dir (1)");
  });
});

describe("validateName (posix)", () => {
  it("returns error codes instead of messages", () => {
    expect(validateName("ok.txt")).toBeNull();
    expect(validateName("")).toBe("empty");
    expect(validateName("a/b")).toBe("invalid_char");
    expect(validateName("..")).toBe("reserved");
    expect(validateName(" a")).toBe("edge_whitespace");
    expect(validateName("a:b")).toBeNull();
    expect(validateName("notes.")).toBeNull();
  });
});

describe("validateName (windows)", () => {
  const win = { rules: "windows" } as const;

  it("rejects Windows illegal characters, device names and trailing dots", () => {
    expect(validateName("工作汇报.docx", win)).toBeNull();
    expect(validateName("", win)).toBe("empty");
    expect(validateName("   ", win)).toBe("empty");
    for (const bad of [
      "a:b.txt",
      "a?b.txt",
      "a*b.txt",
      "a<b.txt",
      "a|b",
      'a"b',
      "a\\b",
      "a\u0001b",
    ]) {
      expect(validateName(bad, win)).toBe("invalid_char");
    }
    expect(validateName("CON", win)).toBe("reserved");
    expect(validateName("nul.txt", win)).toBe("reserved");
    expect(validateName("console.txt", win)).toBeNull();
    expect(validateName("notes.", win)).toBe("trailing_dot");
  });

  it("trims edge whitespace before validating, like Windows", () => {
    expect(validateName(" a", win)).toBeNull();
    expect(validateName("a ", win)).toBeNull();
    expect(normalizeName("  报告.docx ", win)).toBe("报告.docx");
    expect(normalizeName(" a")).toBe(" a");
  });
});

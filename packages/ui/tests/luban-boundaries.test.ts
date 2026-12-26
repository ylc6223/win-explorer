import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lubanDir = join(pkgRoot, "src/components/luban");

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      results.push(fullPath);
    }
  }
  return results;
}

const EXPECTED_LUBAN_TOKENS = [
  // 01 Primitives (17)
  "--luban-neutral-0",
  "--luban-neutral-50",
  "--luban-neutral-100",
  "--luban-neutral-200",
  "--luban-neutral-250",
  "--luban-neutral-400",
  "--luban-neutral-600",
  "--luban-neutral-900",
  "--luban-neutral-1000",
  "--luban-slate-500",
  "--luban-slate-08",
  "--luban-blue-500",
  "--luban-blue-600",
  "--luban-red-500",
  "--luban-yellow-500",
  "--luban-green-500",
  "--luban-purple-500",
  // 02 Semantic (12)
  "--luban-surface-window",
  "--luban-surface-panel",
  "--luban-surface-content",
  "--luban-text-primary",
  "--luban-text-secondary",
  "--luban-text-hint",
  "--luban-text-inverse",
  "--luban-text-strong",
  "--luban-border-divider",
  "--luban-icon-disabled",
  "--luban-accent-default",
  "--luban-state-hover",
  // 03 Explorer Colors (9)
  "--luban-drive-selected",
  "--luban-drive-title",
  "--luban-drive-progress",
  "--luban-drive-track",
  "--luban-tag-urgent",
  "--luban-tag-pending",
  "--luban-tag-active",
  "--luban-tag-reference",
  "--luban-tag-archive",
  // 04 Dimensions (19)
  "--luban-space-4",
  "--luban-space-6",
  "--luban-space-8",
  "--luban-space-12",
  "--luban-space-16",
  "--luban-space-24",
  "--luban-space-32",
  "--luban-radius-6",
  "--luban-radius-8",
  "--luban-radius-16",
  "--luban-radius-40",
  "--luban-size-16",
  "--luban-size-20",
  "--luban-size-24",
  "--luban-size-32",
  "--luban-size-44",
  "--luban-size-48",
  "--luban-size-76",
  "--luban-size-260",
];

describe("LUBAN 风格封装层边界与样式隔离", () => {
  it("components/luban/ 不依赖 Win11 封装层或任何文件管理器业务包", () => {
    const files = collectSourceFiles(lubanDir);
    expect(files.length).toBeGreaterThan(0);

    const forbidden = [
      /components\/win11/,
      /@win-explorer\/core/,
      /@win-explorer\/file-explorer/,
      /@win-explorer\/luban-explorer/,
    ];

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const pattern of forbidden) {
        expect(content, `${file} 不应匹配 ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it("luban.css 完整包含全部 57 个 --luban-* 变量且不含 :root 与 --we-", () => {
    const css = readFileSync(join(pkgRoot, "src/styles/luban/theme.css"), "utf8");
    expect(EXPECTED_LUBAN_TOKENS).toHaveLength(57);
    for (const token of EXPECTED_LUBAN_TOKENS) {
      expect(css, `luban.css 缺少变量 ${token}`).toContain(`${token}:`);
    }
    expect(css).not.toContain(":root");
    expect(css).not.toContain("--we-");
  });
});

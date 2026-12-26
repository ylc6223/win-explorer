import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = join(pkgRoot, "src");
const uiLubanRoot = resolve(pkgRoot, "../ui/src/components/luban");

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

describe("luban-explorer 依赖边界", () => {
  it("只消费 @win-explorer/core 与 @win-explorer/ui/luban，不混入 Win11 或底层原语与图标", () => {
    const files = collectSourceFiles(srcRoot);
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /@win-explorer\/file-explorer/,
      /packages\/file-explorer/,
      /from\s+["']@win-explorer\/ui["']/,
      /@win-explorer\/ui\/shadcn/,
      /@win-explorer\/ui\/styles\.css/,
      /components\/win11/,
      /from\s+["']radix-ui["']/,
      /@fluentui\/react-icons/,
      /\bFileIcon\b/,
      /--we-/,
    ];

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(content, `${file} 不应匹配 ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it("packages/ui/src/components/luban 不混入 @fluentui/react-icons 或 Win11 图标", () => {
    const files = collectSourceFiles(uiLubanRoot);
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [/@fluentui\/react-icons/, /icons\/svg/, /\bFileIcon\b/, /--we-/];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(content, `${file} 不应匹配 ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it("explorer.css 复用 @win-explorer/ui/luban-tokens-theme.css 且不包含 :root 或 --we-", () => {
    const css = readFileSync(join(srcRoot, "styles/explorer.css"), "utf8");
    expect(css).toContain('@import "@win-explorer/ui/luban-tokens-theme.css";');
    expect(css).not.toContain(":root");
    expect(css).not.toContain("--we-");
  });
});

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const tokensThemeCss = readFileSync(
  fileURLToPath(new URL("../../src/styles/tokens-theme.css", import.meta.url)),
  "utf8"
);

function getDarkVariantSelector(css: string): string {
  const match = css.match(/@custom-variant\s+dark\s*\(([^;]+)\);/);
  if (!match?.[1]) {
    throw new Error("tokens-theme.css 中未找到 @custom-variant dark 声明");
  }
  return match[1];
}

describe("主题隔离：dark 变体作用域", () => {
  it("只由组件根节点的 data-theme 控制，不受宿主页面 .dark 类影响", () => {
    const selector = getDarkVariantSelector(tokensThemeCss);

    expect(selector).toContain('[data-theme="win11-dark"]');
    // shadcn 默认模板会写 `.dark *`，加回来会让宿主深色模式串入浅色实例
    expect(selector).not.toMatch(/\.dark\b/);
  });
});

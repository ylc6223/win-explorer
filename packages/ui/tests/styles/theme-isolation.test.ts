import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const tokensThemeCss = readFileSync(
  fileURLToPath(new URL("../../src/styles/win11/tokens-theme.css", import.meta.url)),
  "utf8"
);

const themeCss = readFileSync(
  fileURLToPath(new URL("../../src/styles/win11/theme.css", import.meta.url)),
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

describe("主题隔离：.we-root 样式层级", () => {
  it("将 .we-root 基础背景与主题变量放在 @layer base 内，避免覆盖浮层的 we:bg-* 工具类", () => {
    const layerBaseStart = themeCss.indexOf("@layer base {");
    const rootRuleStart = themeCss.indexOf(".we-root {");
    const darkRuleStart = themeCss.indexOf('.we-root[data-theme="win11-dark"] {');

    expect(layerBaseStart).toBeGreaterThan(-1);
    expect(rootRuleStart).toBeGreaterThan(layerBaseStart);
    expect(darkRuleStart).toBeGreaterThan(rootRuleStart);
  });
});

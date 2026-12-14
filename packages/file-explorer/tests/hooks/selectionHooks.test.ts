import { describe, expect, it } from "vitest";
import { getNextNavigationIndex } from "../../src/hooks/useExplorerKeyboard";
import { computeMarqueeSelection, rectsIntersect } from "../../src/hooks/useMarqueeSelection";

describe("useMarqueeSelection 纯函数计算", () => {
  it("rectsIntersect 准确判断两个矩形是否相交", () => {
    const box = { left: 10, top: 10, right: 100, bottom: 100 };
    expect(rectsIntersect(box, { left: 50, top: 50, right: 120, bottom: 120 })).toBe(true);
    expect(rectsIntersect(box, { left: 100, top: 10, right: 150, bottom: 50 })).toBe(false);
    expect(rectsIntersect(box, { left: 0, top: 0, right: 9, bottom: 9 })).toBe(false);
  });

  it("computeMarqueeSelection 支持替换、Shift 追加与 Ctrl 取反三种模式", () => {
    const initial = new Set(["/a", "/b"]);
    const hits = ["/b", "/c"];

    expect([...computeMarqueeSelection(initial, hits, "replace")]).toEqual(["/b", "/c"]);
    expect([...computeMarqueeSelection(initial, hits, "add")].sort()).toEqual(["/a", "/b", "/c"]);
    expect([...computeMarqueeSelection(initial, hits, "toggle")].sort()).toEqual(["/a", "/c"]);
  });
});

describe("useExplorerKeyboard 索引导航计算", () => {
  it("详细信息视图（单列）正确计算上下、Home、End 与无焦点首尾落点", () => {
    expect(getNextNavigationIndex(-1, "ArrowDown", 4, 1)).toBe(0);
    expect(getNextNavigationIndex(-1, "ArrowUp", 4, 1)).toBe(3);
    expect(getNextNavigationIndex(1, "ArrowDown", 4, 1)).toBe(2);
    expect(getNextNavigationIndex(3, "ArrowDown", 4, 1)).toBe(3);
    expect(getNextNavigationIndex(0, "ArrowUp", 4, 1)).toBe(0);
    expect(getNextNavigationIndex(2, "Home", 4, 1)).toBe(0);
    expect(getNextNavigationIndex(1, "End", 4, 1)).toBe(3);
    expect(getNextNavigationIndex(0, "ArrowDown", 0, 1)).toBe(-1);
  });

  it("大图标视图（多列网格）正确处理左右与跨行上下跳转（含非满行末行）", () => {
    // 5 个元素按 3 列排列：[0, 1, 2] / [3, 4]
    expect(getNextNavigationIndex(0, "ArrowRight", 5, 3)).toBe(1);
    expect(getNextNavigationIndex(2, "ArrowLeft", 5, 3)).toBe(1);
    expect(getNextNavigationIndex(0, "ArrowDown", 5, 3)).toBe(3);
    // 第 1 行第 3 列（index 2）向下，末行缺第 3 列时落到末项 index 4
    expect(getNextNavigationIndex(2, "ArrowDown", 5, 3)).toBe(4);
    // 已在末行时按向下保持原地
    expect(getNextNavigationIndex(3, "ArrowDown", 5, 3)).toBe(3);
    expect(getNextNavigationIndex(4, "ArrowUp", 5, 3)).toBe(1);
    // 已在首行时按向上保持原地
    expect(getNextNavigationIndex(1, "ArrowUp", 5, 3)).toBe(1);
  });
});

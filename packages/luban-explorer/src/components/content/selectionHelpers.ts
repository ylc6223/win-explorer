import type { FileItem, FinderStoreApi } from "@win-explorer/core";
import { cn } from "@win-explorer/ui/luban";
import type { MouseEvent } from "react";

/**
 * 按给定的显示顺序执行 Shift 连选（用于标签筛选、分栏视图等屏幕列表与 core 当前目录不一致的场景）。
 * 若锚点或目标不在列表中，则退回单选或切换选中。
 */
export function selectRangeInItems(
  storeApi: FinderStoreApi,
  orderedItems: readonly FileItem[],
  targetPath: string,
  options?: { additive?: boolean }
): void {
  const store = storeApi.getState();
  const additive = options?.additive ?? false;
  const anchor = store.anchorPath;
  const anchorIdx = anchor ? orderedItems.findIndex((item) => item.path === anchor) : -1;
  const targetIdx = orderedItems.findIndex((item) => item.path === targetPath);

  if (anchorIdx >= 0 && targetIdx >= 0) {
    const start = Math.min(anchorIdx, targetIdx);
    const end = Math.max(anchorIdx, targetIdx);
    const next = additive ? new Set(store.selectedPaths) : new Set<string>();
    for (let i = start; i <= end; i++) {
      const entry = orderedItems[i];
      if (entry) next.add(entry.path);
    }
    store.setSelection(next, { anchorPath: anchor, focusedPath: targetPath });
    return;
  }

  if (additive) {
    store.toggleSelection(targetPath);
    return;
  }
  store.selectSingle(targetPath);
}

/**
 * 统一处理文件列表项的鼠标点选（单击单选、Ctrl/Cmd 切换、Shift 连选、Ctrl+Shift 追加连选）。
 * 传入 `orderedItems` 时，Shift 连选严格按屏幕显示顺序计算，避免扩展筛选模式下选错条目。
 */
export function handleItemSelectionClick(
  storeApi: FinderStoreApi,
  path: string,
  event: Pick<MouseEvent, "ctrlKey" | "metaKey" | "shiftKey">,
  orderedItems?: readonly FileItem[]
): void {
  const store = storeApi.getState();
  const mod = event.ctrlKey || event.metaKey;
  if (event.shiftKey) {
    if (orderedItems) {
      selectRangeInItems(storeApi, orderedItems, path, { additive: mod });
    } else {
      store.selectRange(path, { additive: mod });
    }
    return;
  }
  if (mod) {
    store.toggleSelection(path);
    return;
  }
  store.selectSingle(path);
}

export interface LubanItemSelectionStyleOptions {
  selected: boolean;
  focused: boolean;
  isActive: boolean;
  /** 是否显示键盘焦点环（仅键盘导航模式为 true） */
  showFocusRing: boolean;
}

/**
 * 计算 LUBAN 视图条目的交互状态类名：
 * 未选中悬停、激活选中胶囊态、失焦选中态、键盘焦点环。
 * 调用方自带 `le:border`（或 `le:border-0 le:border-y`）与 `le:border-solid`，边框颜色统一由此函数按选中状态互斥返回，避免与 `le:border-transparent` 同优先级冲突。
 */
export function getLubanItemSelectionClassName({
  selected,
  focused,
  isActive,
  showFocusRing,
}: LubanItemSelectionStyleOptions): string {
  const showKeyboardRing = focused && isActive && showFocusRing;

  if (!selected) {
    return cn(
      "le:border-transparent le:hover:bg-luban-hover",
      showKeyboardRing && "le:ring-1 le:ring-inset le:ring-luban-accent"
    );
  }

  if (!isActive) {
    return cn(
      "le:border-luban-divider le:bg-luban-hover",
      showKeyboardRing && "le:ring-1 le:ring-inset le:ring-luban-accent"
    );
  }

  return cn(
    "le:border-luban-border-selected le:bg-luban-drive-selected le:hover:bg-luban-active",
    showKeyboardRing && "le:ring-1 le:ring-inset le:ring-luban-accent"
  );
}

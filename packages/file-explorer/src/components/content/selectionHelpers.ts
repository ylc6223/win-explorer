import type { FinderStoreApi } from "@win-explorer/core";
import { cn } from "@win-explorer/ui";
import type { MouseEvent } from "react";

/**
 * 统一处理文件列表项的鼠标点选（单击单选、Ctrl/Cmd 切换、Shift 连选、Ctrl+Shift 追加连选）。
 */
export function handleItemSelectionClick(
  storeApi: FinderStoreApi,
  path: string,
  event: Pick<MouseEvent, "ctrlKey" | "metaKey" | "shiftKey">
): void {
  const store = storeApi.getState();
  const mod = event.ctrlKey || event.metaKey;
  if (event.shiftKey) {
    store.selectRange(path, { additive: mod });
    return;
  }
  if (mod) {
    store.toggleSelection(path);
    return;
  }
  store.selectSingle(path);
}

export interface ItemSelectionStyleOptions {
  selected: boolean;
  focused: boolean;
  isActive: boolean;
  /** 是否显示 1px 键盘焦点黑框（仅键盘导航模式为 true，纯鼠标操作时隐藏） */
  showFocusRing: boolean;
}

/**
 * 统一计算详细信息行与大图标单元格的 5 种视觉态类名：
 * 未选中悬停、激活选中、选中后悬停、失焦选中、键盘导航焦点框。
 * 调用方自带 `we:border we:border-transparent`，状态切换不会引发布局抖动。
 */
export function getItemSelectionClassName({
  selected,
  focused,
  isActive,
  showFocusRing,
}: ItemSelectionStyleOptions): string {
  const showKeyboardBorder = focused && isActive && showFocusRing;

  if (!selected) {
    return cn(
      "we:hover:bg-(--we-explorer-item-hover-bg)",
      showKeyboardBorder && "we:border-(--we-explorer-item-focus-border)"
    );
  }

  if (!isActive) {
    return "we:bg-(--we-explorer-item-inactive-bg) we:border-(--we-explorer-item-inactive-border)";
  }

  return cn(
    "we:bg-(--we-explorer-item-selected-bg) we:hover:bg-(--we-explorer-item-selected-hover-bg)",
    showKeyboardBorder
      ? "we:border-(--we-explorer-item-focus-border)"
      : "we:border-(--we-explorer-item-selected-border)"
  );
}

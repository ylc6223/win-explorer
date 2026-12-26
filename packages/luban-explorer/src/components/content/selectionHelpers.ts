import type { FinderStoreApi } from "@win-explorer/core";
import { cn } from "@win-explorer/ui/luban";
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

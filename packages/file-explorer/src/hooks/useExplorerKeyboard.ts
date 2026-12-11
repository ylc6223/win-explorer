import {
  DEFAULT_SHORTCUTS,
  type FileItem,
  type FinderStoreApi,
  dirname,
  isRoot,
  matchShortcut,
  mergeShortcuts,
} from "@win-explorer/core";
import { type KeyboardEvent as ReactKeyboardEvent, type RefObject, useCallback } from "react";
import type { ExplorerViewMode } from "../context";
import type { ExplorerOperationsValue } from "../context/ExplorerOperationsContext";

/** 判断事件目标是否处于可编辑输入元素内（`input`、`textarea`、`select` 或 `contenteditable`） */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const element = target as Element;
  return (
    element.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']") !==
    null
  );
}

/** M3 阶段启用选中、导航与完整编辑快捷键（F2、Delete、Ctrl/Cmd+C/X/V、Ctrl/Cmd+Shift+N） */
const M3_SHORTCUTS = mergeShortcuts({
  back: DEFAULT_SHORTCUTS.back,
  forward: DEFAULT_SHORTCUTS.forward,
  up: DEFAULT_SHORTCUTS.up,
  open: DEFAULT_SHORTCUTS.open,
  selectAll: DEFAULT_SHORTCUTS.selectAll,
  clearSelection: DEFAULT_SHORTCUTS.clearSelection,
  newFolder: DEFAULT_SHORTCUTS.newFolder,
  rename: DEFAULT_SHORTCUTS.rename,
  delete: DEFAULT_SHORTCUTS.delete,
  copy: DEFAULT_SHORTCUTS.copy,
  cut: DEFAULT_SHORTCUTS.cut,
  paste: DEFAULT_SHORTCUTS.paste,
  refresh: null,
  newFile: null,
  loadMore: null,
});

export type NavigationKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | "Home" | "End";

function isNavigationKey(key: string): key is NavigationKey {
  return (
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "ArrowLeft" ||
    key === "ArrowRight" ||
    key === "Home" ||
    key === "End"
  );
}

/**
 * 计算按方向键或 Home/End 后的目标条目索引（支持详细信息一维列表与大图标二维网格）。
 */
export function getNextNavigationIndex(
  currentIndex: number,
  key: NavigationKey,
  total: number,
  columns: number
): number {
  if (total <= 0) return -1;
  const cols = Math.max(1, columns);

  if (key === "Home") return 0;
  if (key === "End") return total - 1;

  if (currentIndex < 0 || currentIndex >= total) {
    return key === "ArrowUp" || key === "ArrowLeft" ? total - 1 : 0;
  }

  switch (key) {
    case "ArrowRight":
      return Math.min(currentIndex + 1, total - 1);
    case "ArrowLeft":
      return Math.max(currentIndex - 1, 0);
    case "ArrowDown": {
      if (cols === 1) return Math.min(currentIndex + 1, total - 1);
      if (currentIndex + cols < total) return currentIndex + cols;
      const currentRow = Math.floor(currentIndex / cols);
      const lastRow = Math.floor((total - 1) / cols);
      return currentRow < lastRow ? total - 1 : currentIndex;
    }
    case "ArrowUp": {
      if (cols === 1) return Math.max(currentIndex - 1, 0);
      return currentIndex - cols >= 0 ? currentIndex - cols : currentIndex;
    }
  }
}

/** 测量大图标视图当前实际渲染的每行列数，适配任意容器宽度与缩放 */
export function measureGridColumns(container: HTMLElement | null): number {
  if (!container) return 1;
  const list =
    container.querySelector<HTMLElement>('ul[data-slot="large-icons-list"]') ??
    container.querySelector<HTMLElement>('ul[aria-label="文件列表"]');
  if (!list) return 1;

  const items = list.querySelectorAll<HTMLElement>("li[data-path]");
  if (items.length <= 1) return 1;

  const firstRect = items[0]?.getBoundingClientRect();
  if (firstRect && firstRect.width > 0) {
    let count = 1;
    for (let i = 1; i < items.length; i++) {
      const rect = items[i]?.getBoundingClientRect();
      if (!rect) break;
      if (Math.abs(rect.top - firstRect.top) < 4) {
        count++;
      } else {
        break;
      }
    }
    return count;
  }

  // jsdom 等无真实布局环境下，支持通过 data-columns 或 clientWidth 估算回退
  const declared = Number(list.dataset.columns);
  if (Number.isInteger(declared) && declared > 0) return declared;
  return 1;
}

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  return (target as Element).closest("button, [role='checkbox'], a") !== null;
}

function scrollItemIntoView(container: HTMLElement | null, path: string): void {
  if (!container) return;
  const elements = container.querySelectorAll<HTMLElement>("[data-path]");
  for (const el of elements) {
    if (el.dataset.path === path) {
      el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      return;
    }
  }
}

export interface UseExplorerKeyboardOptions {
  /** 主内容区容器引用（用于测量大图标列数与滚动跟随） */
  containerRef: RefObject<HTMLElement | null>;
  /** 当前实例的 core store */
  storeApi: FinderStoreApi;
  /** 当前目录已排序与过滤的可见条目 */
  items: readonly FileItem[];
  /** 当前视图模式 */
  viewMode: ExplorerViewMode;
  /** 打开文件夹或文件（复用双击逻辑） */
  onActivateItem: (item: FileItem) => void;
  /** M3 文件操作调度上下文（可选，未传时仅执行导航与选择） */
  operations?: Pick<
    ExplorerOperationsValue,
    | "createFolder"
    | "startRename"
    | "requestDelete"
    | "copyItems"
    | "cutItems"
    | "pasteItems"
    | "hasOpenDialog"
  >;
}

/**
 * 按实例隔离的键盘导航与快捷键 Hook（仅绑定在组件主内容区，绝不监听全局 window）：
 * - 详细信息视图支持 ↑/↓、Home/End；大图标视图支持 ←/→/↑/↓ 二维网格移动与 Home/End；
 * - 支持 Shift 连选、Ctrl+方向键独立移动焦点 + Space 切换选中；
 * - 支持 Enter 打开、Backspace / Alt+↑ 上一级、Alt+←/→ 后退/前进、Ctrl/Cmd+A 全选、Esc 取消；
 * - 自动忽略输入框等可编辑元素，并自动滚动确保焦点项可见。
 */
export function useExplorerKeyboard({
  containerRef,
  storeApi,
  items,
  viewMode,
  onActivateItem,
  operations,
}: UseExplorerKeyboardOptions): (event: ReactKeyboardEvent<HTMLElement>) => void {
  return useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (isEditableTarget(event.target)) return;
      if (operations?.hasOpenDialog) return;

      const interactiveTarget = isInteractiveControl(event.target);
      const store = storeApi.getState();
      if (store.editingPath !== null) return;

      // 1. 空格键：切换当前焦点项选中（不劫持按钮/复选框原生空格）
      if (event.key === " " && !event.altKey && !event.ctrlKey && !event.metaKey) {
        if (interactiveTarget) return;
        event.preventDefault();
        if (items.length === 0) return;
        const targetPath =
          store.focusedPath && items.some((i) => i.path === store.focusedPath)
            ? store.focusedPath
            : items[0]?.path;
        if (!targetPath) return;
        if (event.shiftKey) {
          store.selectRange(targetPath);
        } else {
          store.toggleSelection(targetPath);
        }
        scrollItemIntoView(containerRef.current, targetPath);
        return;
      }

      // 2. 匹配导航、选中与编辑快捷键
      const shortcut = matchShortcut(event, M3_SHORTCUTS);
      if (shortcut) {
        if (shortcut === "open") {
          if (interactiveTarget) return;
          if (store.selectedPaths.size !== 1) return;
          const onlyPath = store.selectedPaths.values().next().value;
          const item = items.find((entry) => entry.path === onlyPath);
          if (!item) return;
          event.preventDefault();
          onActivateItem(item);
          return;
        }

        if (shortcut === "back") {
          event.preventDefault();
          void store.goBack();
          return;
        }

        if (shortcut === "forward") {
          event.preventDefault();
          void store.goForward();
          return;
        }

        if (shortcut === "up") {
          event.preventDefault();
          if (!isRoot(store.currentPath)) {
            void store.navigate(dirname(store.currentPath));
          }
          return;
        }

        if (shortcut === "selectAll") {
          event.preventDefault();
          store.selectAll();
          return;
        }

        if (shortcut === "clearSelection") {
          event.preventDefault();
          store.clearSelection();
          return;
        }

        if (operations) {
          if (shortcut === "newFolder") {
            event.preventDefault();
            void operations.createFolder();
            return;
          }
          if (shortcut === "rename") {
            event.preventDefault();
            operations.startRename();
            return;
          }
          if (shortcut === "delete") {
            event.preventDefault();
            void operations.requestDelete();
            return;
          }
          if (shortcut === "copy") {
            event.preventDefault();
            operations.copyItems();
            return;
          }
          if (shortcut === "cut") {
            event.preventDefault();
            operations.cutItems();
            return;
          }
          if (shortcut === "paste") {
            event.preventDefault();
            void operations.pasteItems();
            return;
          }
        }
      }

      // 3. 方向键与 Home/End 列表导航（跳过带 Alt 的组合键，避免拦截浏览器手势）
      if (event.altKey || !isNavigationKey(event.key)) return;
      if (viewMode === "details" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        return;
      }
      if (items.length === 0) return;

      event.preventDefault();

      const currentIndex =
        store.focusedPath !== null
          ? items.findIndex((item) => item.path === store.focusedPath)
          : -1;
      const columns = viewMode === "large-icons" ? measureGridColumns(containerRef.current) : 1;
      const nextIndex = getNextNavigationIndex(currentIndex, event.key, items.length, columns);
      const nextItem = items[nextIndex];
      if (!nextItem) return;

      const mod = event.ctrlKey || event.metaKey;
      if (event.shiftKey) {
        store.selectRange(nextItem.path, { additive: mod });
      } else if (mod) {
        store.setFocusedPath(nextItem.path);
      } else {
        store.selectSingle(nextItem.path);
      }

      // 若此前焦点在表头按钮等子控件上，顺带把焦点收回到主内容区容器，保证后续连续按键顺畅
      if (interactiveTarget) {
        containerRef.current?.focus({ preventScroll: true });
      }
      scrollItemIntoView(containerRef.current, nextItem.path);
    },
    [containerRef, items, onActivateItem, operations, storeApi, viewMode]
  );
}

import {
  type FileItem,
  type FinderActionName,
  type FinderStoreApi,
  matchShortcut,
  mergeShortcuts,
} from "@win-explorer/core";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useCallback,
  useMemo,
} from "react";
import type { ExplorerCommandName, ExplorerCommandTable } from "../commands/types";
import { selectRangeInItems } from "../components/content/selectionHelpers";
import type { LubanViewMode } from "../types";
import { isEditableTarget } from "../utils/dom";

/** 按键匹配到的 core 动作名 → 命令表里的命令名 */
const SHORTCUT_COMMANDS: Partial<Record<FinderActionName, ExplorerCommandName>> = {
  back: "back",
  forward: "forward",
  up: "up",
  refresh: "refresh",
  open: "open",
  selectAll: "selectAll",
  clearSelection: "clearSelection",
  newFolder: "newFolder",
  rename: "rename",
  delete: "delete",
  copy: "copy",
  cut: "cut",
  paste: "paste",
};

/** 焦点在按钮、复选框上时，这些按键留给控件自己 */
const CONTROL_OWNED_COMMANDS: ReadonlySet<ExplorerCommandName> = new Set(["open"]);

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

function isGridViewMode(mode: LubanViewMode): boolean {
  return mode === "large-icons" || mode === "medium-icons" || mode === "small-icons";
}

/** 计算按方向键或 Home/End 后的目标条目索引（支持一维列表与二维网格） */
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

/** 测量图标网格视图当前实际渲染的每行列数 */
export function measureGridColumns(container: HTMLElement | null): number {
  if (!container) return 1;
  const list = container.querySelector<HTMLElement>('ul[aria-label="文件列表"]');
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
  containerRef: RefObject<HTMLElement | null>;
  storeApi: FinderStoreApi;
  items: readonly FileItem[];
  viewMode: LubanViewMode;
  commands: ExplorerCommandTable;
  shortcuts: Parameters<typeof mergeShortcuts>[0];
  hasOpenDialog: boolean;
  /** 分栏视图下的方向键与 Home/End 委托回调 */
  columnsKeyDownRef?: RefObject<((event: ReactKeyboardEvent<HTMLElement>) => void) | null>;
}

/**
 * 按实例隔离的键盘导航与快捷键 Hook（仅绑定在主内容区容器，绝不监听全局 window）。
 * 适配大/中/小图标二维网格、列表/详细信息一维视图与分栏视图委托。
 */
export function useExplorerKeyboard({
  containerRef,
  storeApi,
  items,
  viewMode,
  commands,
  shortcuts,
  hasOpenDialog,
  columnsKeyDownRef,
}: UseExplorerKeyboardOptions): (event: ReactKeyboardEvent<HTMLElement>) => void {
  const shortcutMap = useMemo(
    () =>
      shortcuts === false
        ? mergeShortcuts(false)
        : mergeShortcuts({ refresh: ["F5"], ...shortcuts }),
    [shortcuts]
  );

  return useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (isEditableTarget(event.target)) return;
      if (hasOpenDialog) return;

      const interactiveTarget = isInteractiveControl(event.target);
      const store = storeApi.getState();
      if (store.editingPath !== null) return;

      // 1. 空格键：切换当前焦点项选中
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
          selectRangeInItems(storeApi, items, targetPath);
        } else {
          store.toggleSelection(targetPath);
        }
        scrollItemIntoView(containerRef.current, targetPath);
        return;
      }

      // 2. 快捷键分发到命令表
      const action = matchShortcut(event, shortcutMap);
      const commandName = action ? SHORTCUT_COMMANDS[action] : undefined;
      if (commandName) {
        if (interactiveTarget && CONTROL_OWNED_COMMANDS.has(commandName)) return;
        event.preventDefault();
        void commands[commandName].run({});
        return;
      }

      // 3. 方向键与 Home/End 导航
      if (event.altKey || !isNavigationKey(event.key)) return;
      if (viewMode === "columns") {
        columnsKeyDownRef?.current?.(event);
        return;
      }
      const isGrid = isGridViewMode(viewMode);
      if (!isGrid && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        return;
      }
      if (items.length === 0) return;

      event.preventDefault();

      const currentIndex =
        store.focusedPath !== null
          ? items.findIndex((item) => item.path === store.focusedPath)
          : -1;
      const columns = isGrid ? measureGridColumns(containerRef.current) : 1;
      const nextIndex = getNextNavigationIndex(currentIndex, event.key, items.length, columns);
      const nextItem = items[nextIndex];
      if (!nextItem) return;

      const mod = event.ctrlKey || event.metaKey;
      if (event.shiftKey) {
        selectRangeInItems(storeApi, items, nextItem.path, { additive: mod });
      } else if (mod) {
        store.setFocusedPath(nextItem.path);
      } else {
        store.selectSingle(nextItem.path);
      }

      if (interactiveTarget) {
        containerRef.current?.focus({ preventScroll: true });
      }
      scrollItemIntoView(containerRef.current, nextItem.path);
    },
    [
      columnsKeyDownRef,
      commands,
      containerRef,
      hasOpenDialog,
      items,
      shortcutMap,
      storeApi,
      viewMode,
    ]
  );
}

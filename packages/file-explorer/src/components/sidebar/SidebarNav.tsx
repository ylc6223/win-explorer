import { dirname, isRoot, normalizePath } from "@win-explorer/core";
import { type FocusEvent, useCallback, useEffect, useState } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { SidebarTreeNode } from "./SidebarTreeNode";

/**
 * 计算某个路径从根目录 `/` 到其父目录的所有祖先路径（按从浅到深顺序）。
 * 例如：`/Documents/Reports/2026` → `["/", "/Documents", "/Documents/Reports"]`。
 */
export function getAncestorPaths(targetPath: string): string[] {
  const normalized = normalizePath(targetPath);
  if (isRoot(normalized)) return [];
  const ancestors: string[] = [];
  let cursor = dirname(normalized);
  while (true) {
    ancestors.unshift(cursor);
    if (isRoot(cursor)) break;
    cursor = dirname(cursor);
  }
  return ancestors;
}

export interface SidebarNavProps {
  /** 自定义宽度（px）；未传时消费 CSS 令牌 --we-explorer-nav-pane-width */
  width?: number;
}

/**
 * 左侧导航窗格（真实多级目录树）：
 * - 以当前适配器根目录 `/`（此电脑）为根节点，首次挂载默认展开展示顶层文件夹
 * - 随主视图 `currentPath` 变化自动展开祖先目录并同步高亮当前节点
 */
export function SidebarNav({ width }: SidebarNavProps) {
  const storeApi = useFinderStoreApi();
  const currentPath = useFinderStore((s) => s.currentPath);
  const [isSidebarFocused, setIsSidebarFocused] = useState(false);

  // 确保根目录默认展开，且主视图进入深层路径时自动展开沿途祖先目录
  useEffect(() => {
    const state = storeApi.getState();
    const requiredPaths = ["/", ...getAncestorPaths(currentPath)];
    const missing = requiredPaths.filter((p) => !state.expandedPaths.has(p));
    if (missing.length === 0) return;
    state.setExpanded([...state.expandedPaths, ...missing]);
  }, [currentPath, storeApi]);

  const handleFocus = useCallback(() => {
    setIsSidebarFocused(true);
  }, []);

  const handleBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsSidebarFocused(false);
    }
  }, []);

  return (
    <aside
      aria-label="导航窗格"
      data-slot="sidebar-nav"
      data-focused={isSidebarFocused ? "true" : "false"}
      tabIndex={-1}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={width !== undefined ? { width: `${width}px` } : undefined}
      className="we-scroll we:flex we:w-(--we-explorer-nav-pane-width) we:shrink-0 we:flex-col we:overflow-x-hidden we:overflow-y-auto we:border-r we:border-we-border-divider we:bg-(--we-explorer-sidebar-bg) we:py-2 we:outline-none"
    >
      <div role="tree" aria-label="目录树" className="we:flex we:flex-col">
        <SidebarTreeNode
          path="/"
          label="此电脑"
          entry={{ kind: "directory", path: "/" }}
          level={0}
          isSidebarFocused={isSidebarFocused}
        />
      </div>
    </aside>
  );
}

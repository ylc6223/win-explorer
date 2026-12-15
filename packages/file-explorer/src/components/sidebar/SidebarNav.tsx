import { dirname, isRoot, normalizePath, selectDirectory } from "@win-explorer/core";
import {
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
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
  const asideRef = useRef<HTMLElement>(null);
  const storeApi = useFinderStoreApi();
  const currentPath = useFinderStore((s) => s.currentPath);
  const [isSidebarFocused, setIsSidebarFocused] = useState(false);

  // 确保根目录默认展开，且主视图进入深层路径时自动展开并加载沿途祖先目录
  // （React StrictMode 双重挂载时会中止首次请求，因此对尚未加载完成的祖先也主动补一次 loadDirectory）
  useEffect(() => {
    const state = storeApi.getState();
    const requiredPaths = ["/", ...getAncestorPaths(currentPath)];
    const missing = requiredPaths.filter((p) => !state.expandedPaths.has(p));
    if (missing.length > 0) {
      state.setExpanded([...state.expandedPaths, ...missing]);
    }
    const latest = storeApi.getState();
    for (const p of requiredPaths) {
      const dir = selectDirectory(latest, p);
      if (!dir || dir.status !== "loaded" || dir.stale) {
        void latest.loadDirectory(p);
      }
    }
  }, [currentPath, storeApi]);

  const handleFocus = useCallback(() => {
    setIsSidebarFocused(true);
  }, []);

  const handleBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsSidebarFocused(false);
    }
  }, []);

  // 侧栏键盘导航（对齐 Windows 11 资源管理器与 WAI-ARIA TreeView：↑/↓/←/→/Home/End）
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      const key = event.key;
      if (
        key !== "ArrowDown" &&
        key !== "ArrowUp" &&
        key !== "ArrowRight" &&
        key !== "ArrowLeft" &&
        key !== "Home" &&
        key !== "End"
      ) {
        return;
      }

      const nodes = Array.from(
        asideRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"][data-tree-path]') ?? []
      );
      if (nodes.length === 0) return;

      event.preventDefault();
      const state = storeApi.getState();
      const activePath = state.currentPath;
      const currentIndex = nodes.findIndex((el) => el.dataset.treePath === activePath);

      if (key === "Home") {
        const firstPath = nodes[0]?.dataset.treePath;
        if (firstPath && firstPath !== activePath) void state.navigate(firstPath);
        return;
      }

      if (key === "End") {
        const lastPath = nodes[nodes.length - 1]?.dataset.treePath;
        if (lastPath && lastPath !== activePath) void state.navigate(lastPath);
        return;
      }

      if (key === "ArrowDown") {
        const nextIndex = currentIndex < 0 ? 0 : Math.min(currentIndex + 1, nodes.length - 1);
        const nextPath = nodes[nextIndex]?.dataset.treePath;
        if (nextPath && nextPath !== activePath) void state.navigate(nextPath);
        return;
      }

      if (key === "ArrowUp") {
        const prevIndex = currentIndex < 0 ? nodes.length - 1 : Math.max(currentIndex - 1, 0);
        const prevPath = nodes[prevIndex]?.dataset.treePath;
        if (prevPath && prevPath !== activePath) void state.navigate(prevPath);
        return;
      }

      const currentNode = currentIndex >= 0 ? nodes[currentIndex] : undefined;
      const expandedAttr = currentNode?.getAttribute("aria-expanded");

      if (key === "ArrowRight") {
        if (expandedAttr === "false") {
          void state.expand(activePath);
          return;
        }
        if (expandedAttr === "true") {
          const firstChildPath = nodes[currentIndex + 1]?.dataset.treePath;
          if (firstChildPath && dirname(firstChildPath) === activePath) {
            void state.navigate(firstChildPath);
          }
        }
        return;
      }

      if (key === "ArrowLeft") {
        if (expandedAttr === "true") {
          state.collapse(activePath);
          return;
        }
        if (!isRoot(activePath)) {
          void state.navigate(dirname(activePath));
        }
      }
    },
    [storeApi]
  );

  return (
    <aside
      ref={asideRef}
      aria-label="导航窗格"
      data-slot="sidebar-nav"
      data-focused={isSidebarFocused ? "true" : "false"}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: 侧栏需要可通过 Tab 获焦以支持方向键浏览目录树
      tabIndex={0}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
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

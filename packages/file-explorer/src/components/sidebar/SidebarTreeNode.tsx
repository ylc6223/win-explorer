import { ChevronDownRegular, ChevronRightRegular } from "@fluentui/react-icons";
import { type FileItem, selectChildren, selectDirectory, sortItems } from "@win-explorer/core";
import { FileIcon, type IconEntry, WinButton, cn } from "@win-explorer/ui";
import { type MouseEvent, memo, useCallback, useEffect, useMemo, useRef } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { useExplorerActiveSelector } from "../../hooks/useExplorerActive";

const TREE_SORT = { column: "name", direction: "ascending" } as const;

export interface SidebarTreeNodeProps {
  /** 目录规范路径 */
  path: string;
  /** 节点展示文案 */
  label: string;
  /** 图标解析元数据 */
  entry: IconEntry;
  /** 对应缓存条目（根节点可省略） */
  item?: FileItem;
  /** 层级深度（根目录为 0） */
  level: number;
  /** 侧栏当前是否持有焦点（区分激活浅蓝选中态与失焦浅灰选中态） */
  isSidebarFocused: boolean;
}

/**
 * 左侧目录树单个节点（递归渲染已展开的子目录）。
 *
 * - 箭头按钮仅控制展开与懒加载，不改变主视图当前目录
 * - 点击目录行跳转到对应路径并通栏高亮显示（对齐 Windows 11 资源管理器真机基准）
 * - 每层严格按实测令牌缩进，保证常规与紧凑密度对齐
 */
export const SidebarTreeNode = memo(function SidebarTreeNode({
  path,
  label,
  entry,
  item,
  level,
  isSidebarFocused,
}: SidebarTreeNodeProps) {
  const storeApi = useFinderStoreApi();
  const rowRef = useRef<HTMLDivElement>(null);

  const isActive = useFinderStore((s) => s.currentPath === path);
  const showKeyboardFocusRing = useExplorerActiveSelector(
    (snapshot) => (isActive && isSidebarFocused ? snapshot.isKeyboardFocus : false),
    false
  );
  const isExpanded = useFinderStore((s) => s.expandedPaths.has(path));
  const directory = useFinderStore((s) => selectDirectory(s, path));
  const rawChildren = useFinderStore((s) => selectChildren(s, path));
  const showHidden = useFinderStore((s) => s.showHidden);
  const isHidden = useFinderStore((s) => s.isHidden);

  const subDirectories = useMemo(() => {
    const dirs = rawChildren.filter(
      (child) => child.kind === "directory" && (showHidden || !isHidden(child))
    );
    return sortItems(dirs, TREE_SORT, true);
  }, [rawChildren, showHidden, isHidden]);

  const isLoaded = directory !== undefined && directory.status !== "loading" && !directory.error;
  const isLoading = directory?.status === "loading";

  // 已加载完成时以实际子文件夹数量为准；未加载前按 hasChildren 判断（未声明默认允许尝试展开）
  const canExpand = isLoaded ? subDirectories.length > 0 : item?.hasChildren !== false;

  // 当前目录切换至此节点时，确保它在侧栏滚动区域内可见
  useEffect(() => {
    if (isActive) {
      rowRef.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [isActive]);

  const handleRowClick = useCallback(() => {
    const state = storeApi.getState();
    if (state.currentPath === path) return;
    void state.navigate(path);
  }, [path, storeApi]);

  const handleToggleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      const state = storeApi.getState();
      if (state.expandedPaths.has(path)) {
        state.collapse(path);
      } else {
        void state.expand(path);
      }
    },
    [path, storeApi]
  );

  // 箭头按钮宽 16px + 右间距 4px = 20px，
  // 这样第 0 层图标左缘正好精确落在 --we-explorer-nav-pane-icon-inset（常规 32px / 紧凑 24px）
  const indentStyle = useMemo(
    () => ({
      paddingInlineStart: `calc(var(--we-explorer-nav-pane-icon-inset) - 20px + ${level} * var(--we-explorer-nav-pane-level-indent))`,
    }),
    [level]
  );

  return (
    <div
      role="treeitem"
      aria-level={level + 1}
      aria-selected={isActive}
      aria-expanded={canExpand ? isExpanded : undefined}
      data-tree-path={path}
    >
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: 目录树行由外层交互管理，点击跳转目录 */}
      <div
        ref={rowRef}
        title={label}
        onClick={handleRowClick}
        style={indentStyle}
        className={cn(
          "we:relative we:flex we:h-(--we-explorer-nav-pane-row-height) we:w-full we:shrink-0 we:cursor-pointer we:items-center we:pe-2 we:text-[13px] we:transition-colors we:duration-150",
          isActive
            ? isSidebarFocused
              ? cn(
                  "we:bg-(--we-explorer-item-selected-bg) we:text-we-primary we:hover:bg-(--we-explorer-item-selected-hover-bg)",
                  showKeyboardFocusRing &&
                    "we:shadow-[inset_0_0_0_1px_var(--we-explorer-item-focus-border)]"
                )
              : "we:bg-(--we-explorer-item-inactive-bg) we:text-we-primary we:hover:bg-(--we-explorer-item-hover-bg)"
            : "we:text-we-primary we:hover:bg-(--we-explorer-item-hover-bg)"
        )}
      >
        {canExpand ? (
          <WinButton
            variant="subtle"
            size="icon-xs"
            tabIndex={-1}
            aria-label={isExpanded ? `折叠 ${label}` : `展开 ${label}`}
            data-slot="sidebar-tree-toggle"
            onClick={handleToggleClick}
            className="we:me-1 we:size-4 we:shrink-0 we:p-0 we:text-we-tertiary we:hover:bg-transparent we:hover:text-we-primary"
          >
            {isExpanded ? (
              <ChevronDownRegular className="we:size-3" />
            ) : (
              <ChevronRightRegular className="we:size-3" />
            )}
          </WinButton>
        ) : (
          <span aria-hidden="true" className="we:me-1 we:size-4 we:shrink-0" />
        )}

        <FileIcon
          entry={entry}
          size={16}
          className="we:me-(--we-explorer-nav-pane-icon-text-gap) we:shrink-0"
        />
        <span className="we:min-w-0 we:flex-1 we:truncate">{label}</span>
      </div>

      {canExpand && isExpanded && (
        // biome-ignore lint/a11y/useSemanticElements: WAI-ARIA TreeView 规范要求子树容器使用 role="group"，不能替换为表单 fieldset
        <div role="group">
          {isLoading && subDirectories.length === 0 ? (
            <div
              style={{
                paddingInlineStart: `calc(var(--we-explorer-nav-pane-icon-inset) + ${level + 1} * var(--we-explorer-nav-pane-level-indent))`,
              }}
              className="we:flex we:h-(--we-explorer-nav-pane-row-height) we:items-center we:pe-2 we:text-[12px] we:text-we-tertiary"
            >
              正在加载...
            </div>
          ) : (
            subDirectories.map((child) => (
              <SidebarTreeNode
                key={child.path}
                path={child.path}
                label={child.name}
                entry={{ kind: "directory", name: child.name, path: child.path }}
                item={child}
                level={level + 1}
                isSidebarFocused={isSidebarFocused}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
});

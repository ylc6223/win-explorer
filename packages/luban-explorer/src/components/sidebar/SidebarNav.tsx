import { normalizePath } from "@win-explorer/core";
import { useCallback, useMemo } from "react";
import { useExplorerTags, useFinderStore, useFinderStoreApi } from "../../context";
import type { LubanDriveInfo } from "../../types";
import { DriveCard } from "./DriveCard";
import { SidebarSection } from "./SidebarSection";
import { TagList } from "./TagList";
import { useExplorerDrives } from "./useExplorerDrives";

export interface SidebarNavProps {
  /** 动态侧栏宽度（px）；undefined 时使用默认 `--luban-size-260` */
  width?: number;
}

/**
 * 基于最长路径前缀匹配当前所在磁盘 ID，避免根路径 "/" 与 "/disk-z" 同时高亮。
 */
export function matchActiveDriveId(
  currentPath: string,
  drives: readonly LubanDriveInfo[]
): string | null {
  const normalizedCurrent = normalizePath(currentPath);
  let matchedId: string | null = null;
  let longestPrefix = -1;

  for (const drive of drives) {
    const root = normalizePath(drive.rootPath);
    const isMatch =
      root === "/"
        ? normalizedCurrent.startsWith("/")
        : normalizedCurrent === root || normalizedCurrent.startsWith(`${root}/`);
    if (isMatch && root.length > longestPrefix) {
      longestPrefix = root.length;
      matchedId = drive.id;
    }
  }

  return matchedId;
}

/**
 * LUBAN 左侧边栏：按扩展适配器能力展示“磁盘空间”卡片与“标签”分组。
 * 未提供对应扩展能力时自动隐藏分组，不报异常。
 */
export function SidebarNav({ width }: SidebarNavProps) {
  const storeApi = useFinderStoreApi();
  const currentPath = useFinderStore((s) => s.currentPath);
  const { hasDrives, drives } = useExplorerDrives();
  const { hasTags, tags, activeTagId, setActiveTagId, toggleActiveTag } = useExplorerTags();

  const hasDrivesSection = hasDrives;
  const hasTagsSection = hasTags;

  const activeDriveId = useMemo(() => {
    if (activeTagId !== null) return null;
    return matchActiveDriveId(currentPath, drives);
  }, [activeTagId, currentPath, drives]);

  const handleSelectDrive = useCallback(
    (drive: LubanDriveInfo) => {
      setActiveTagId(null);
      const state = storeApi.getState();
      if (state.search.query) {
        state.clearSearch();
      }
      void state.navigate(drive.rootPath);
    },
    [setActiveTagId, storeApi]
  );

  return (
    <aside
      data-slot="sidebar-nav"
      aria-label="侧边导航"
      style={{ width: width ? `${width}px` : "var(--luban-size-260)" }}
      className="le-scroll le:flex le:h-full le:shrink-0 le:flex-col le:gap-6 le:overflow-y-auto le:bg-luban-panel le:px-2 le:py-6"
    >
      {hasDrivesSection && (
        <SidebarSection title="磁盘空间">
          {drives.length === 0 ? (
            <div className="le-text-body le:px-2.5 le:py-2 le:text-luban-hint">暂无可用磁盘</div>
          ) : (
            drives.map((drive) => (
              <DriveCard
                key={drive.id}
                drive={drive}
                selected={activeDriveId === drive.id}
                onClick={() => handleSelectDrive(drive)}
              />
            ))
          )}
        </SidebarSection>
      )}

      {hasTagsSection && (
        <SidebarSection title="标签">
          <TagList tags={tags} activeTagId={activeTagId} onSelectTag={toggleActiveTag} />
        </SidebarSection>
      )}
    </aside>
  );
}

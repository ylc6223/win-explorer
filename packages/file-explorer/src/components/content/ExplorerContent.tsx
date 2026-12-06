import { createVisibleItemsSelector, selectDirectory } from "@win-explorer/core";
import { useMemo } from "react";
import { useFinderStore, useFinderViewMode } from "../../context/FinderContext";
import { DetailsView } from "./DetailsView";

/**
 * 资源管理器默认主视图内容区：
 * 订阅当前目录条目与加载状态，按实例 viewMode 分发渲染对应视图。
 */
export function ExplorerContent() {
  const [viewMode] = useFinderViewMode();
  const selectVisibleItems = useMemo(() => createVisibleItemsSelector(), []);
  const directory = useFinderStore(selectDirectory);
  const items = useFinderStore((state) => selectVisibleItems(state, state.currentPath));

  if (directory?.error) {
    return (
      <div className="we:flex we:flex-1 we:items-center we:justify-center we:p-6">
        <p role="alert" className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
          目录加载失败：{directory.error.message}
        </p>
      </div>
    );
  }

  if (!directory || (directory.status === "loading" && items.length === 0)) {
    return (
      <div className="we:flex we:flex-1 we:items-center we:justify-center we:p-6">
        <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
          正在加载...
        </output>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="we:flex we:flex-1 we:justify-center we:pt-6">
        <output className="we:text-(length:--we-font-body-compact) we:text-we-secondary">
          此文件夹为空。
        </output>
      </div>
    );
  }

  // M1 第二批将在此接入 LargeIconsView，目前统一回退到 DetailsView。
  if (viewMode === "large-icons") {
    return <DetailsView items={items} />;
  }

  return <DetailsView items={items} />;
}

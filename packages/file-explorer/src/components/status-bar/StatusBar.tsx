import { GridRegular, TextBulletListLtrRegular } from "@fluentui/react-icons";
import { selectChildren, selectIsLoading } from "@win-explorer/core";
import { WinButton, WinDivider } from "@win-explorer/ui";
import { useFinderStore } from "../../context/FinderContext";

/**
 * 底部状态栏：
 * 左侧显示当前目录项目总数与选中计数，右侧预留详情/大图标视图快捷切换按钮。
 */
export function StatusBar() {
  const items = useFinderStore((s) => selectChildren(s, s.currentPath));
  const isLoading = useFinderStore((s) => selectIsLoading(s));
  const selectedCount = useFinderStore((s) => s.selectedPaths.size);

  return (
    <footer className="we:flex we:h-(--we-explorer-status-height) we:shrink-0 we:items-center we:justify-between we:border-t we:border-we-border-divider we:bg-we-layer-alt we:ps-(--we-explorer-status-text-inset) we:pe-(--we-explorer-status-view-button-inset) we:text-[12px] we:text-we-secondary">
      <div className="we:flex we:items-center we:gap-(--we-explorer-status-segment-gap)">
        <span>{isLoading ? "正在加载..." : `${items.length} 个项目`}</span>
        {selectedCount > 0 && (
          <>
            <WinDivider orientation="vertical" className="we:h-3" />
            <span>已选择 {selectedCount} 个项目</span>
          </>
        )}
      </div>

      {/* 右侧视图快捷切换占位（P0-5 接入真实切换状态） */}
      <div className="we:flex we:items-center">
        <WinButton
          variant="selected"
          size="icon-xs"
          className="we:size-(--we-explorer-status-view-button-size)"
          title="详细信息"
          aria-label="详细信息"
          aria-pressed
        >
          <TextBulletListLtrRegular className="we:size-3.5" />
        </WinButton>
        <WinButton
          variant="subtle"
          size="icon-xs"
          className="we:size-(--we-explorer-status-view-button-size)"
          title="大图标"
          aria-label="大图标"
          aria-pressed={false}
        >
          <GridRegular className="we:size-3.5" />
        </WinButton>
      </div>
    </footer>
  );
}

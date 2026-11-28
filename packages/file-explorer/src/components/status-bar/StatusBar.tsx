import { GridRegular, TextBulletListLtrRegular } from "@fluentui/react-icons";
import { selectChildren, selectIsLoading } from "@win-explorer/core";
import { cn } from "@win-explorer/ui";
import type { ReactNode } from "react";
import { useFinderStore } from "../../context/FinderContext";

/**
 * 底部状态栏（28px）：
 * 左侧显示当前目录项目总数与选中计数，右侧预留详情/大图标视图快捷切换按钮。
 */
export function StatusBar() {
  const items = useFinderStore((s) => selectChildren(s, s.currentPath));
  const isLoading = useFinderStore((s) => selectIsLoading(s));
  const selectedCount = useFinderStore((s) => s.selectedPaths.size);

  return (
    <footer className="we:flex we:h-[28px] we:shrink-0 we:items-center we:justify-between we:border-t we:border-we-border-divider we:bg-we-layer-alt we:px-3 we:text-[12px] we:text-we-secondary">
      <div className="we:flex we:items-center we:gap-3">
        <span>{isLoading ? "正在加载..." : `${items.length} 个项目`}</span>
        {selectedCount > 0 && (
          <>
            <span className="we:h-3 we:w-px we:bg-we-border-divider" />
            <span>已选择 {selectedCount} 个项目</span>
          </>
        )}
      </div>

      {/* 右侧视图快捷切换占位（P0-5 接入真实切换状态） */}
      <div className="we:flex we:items-center we:gap-0.5">
        <StatusViewButton title="详细信息" active>
          <TextBulletListLtrRegular className="we:size-3.5" />
        </StatusViewButton>
        <StatusViewButton title="大图标">
          <GridRegular className="we:size-3.5" />
        </StatusViewButton>
      </div>
    </footer>
  );
}

function StatusViewButton({
  title,
  active,
  children,
}: {
  title: string;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        "we-focus-ring we:flex we:h-[22px] we:w-[24px] we:cursor-pointer we:items-center we:justify-center we:rounded-we-control we:border-0 we:transition-colors we:duration-150",
        active
          ? "we:bg-we-item-selected we:text-we-accent"
          : "we:bg-transparent we:text-we-secondary hover:we:bg-we-subtle-hover"
      )}
    >
      {children}
    </button>
  );
}

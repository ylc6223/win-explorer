import { selectChildren, selectIsLoading } from "@win-explorer/core";
import { FileIcon } from "@win-explorer/ui";
import { useFinderStore } from "../../context/FinderContext";

/**
 * 主内容区 P0-4 默认占位视图（待 P0-5 替换为图标视图与详情视图）
 */
export function ContentPlaceholder() {
  const currentPath = useFinderStore((s) => s.currentPath);
  const items = useFinderStore((s) => selectChildren(s, s.currentPath));
  const isLoading = useFinderStore((s) => selectIsLoading(s));

  return (
    <div className="we:flex we:flex-1 we:flex-col we:items-center we:justify-center we:gap-2 we:p-8 we:text-center">
      <FileIcon entry={{ kind: "directory", path: "/" }} size={48} />
      <div className="we:text-[14px] we:font-medium we:text-[var(--we-text-primary)]">
        主文件视图区已就绪（P0-4 四分区框架）
      </div>
      <div className="we:text-[12px] we:text-[var(--we-text-secondary)]">
        当前路径：<code className="we:font-mono">{currentPath}</code> ·{" "}
        {isLoading ? "正在加载目录..." : `已通过 Core 引擎加载 ${items.length} 个项目`}
      </div>
      <div className="we:mt-1 we:text-[12px] we:text-[var(--we-text-tertiary)]">
        下一步 P0-5 将在此区域接入图标视图与详情视图（@tanstack/react-table）
      </div>
    </div>
  );
}

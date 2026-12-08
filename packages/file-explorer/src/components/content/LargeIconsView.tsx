import type { FileItem } from "@win-explorer/core";
import { FileIcon } from "@win-explorer/ui";
import type { CSSProperties } from "react";

const LARGE_ICONS_GRID_STYLE: CSSProperties = {
  gridTemplateColumns: "repeat(auto-fill, var(--we-explorer-large-cell-width))",
  columnGap: "calc(var(--we-explorer-large-column-pitch) - var(--we-explorer-large-cell-width))",
  rowGap: "calc(var(--we-explorer-large-row-pitch) - var(--we-explorer-large-cell-height))",
};

export interface LargeIconsViewProps {
  /** 当前目录已排序与过滤的文件条目 */
  items: FileItem[];
  /** 双击某一项（文件夹或文件）时触发 */
  onActivateItem?: (item: FileItem) => void;
}

/**
 * Windows 11 大图标网格视图。
 * 单元格尺寸与列行距使用 explorer.css 中的 --we-explorer-large-* 尺寸变量，
 * 同一行内采用顶对齐（self-start），避免长文件名换行拉高同行其他图标或导致图标错位。
 */
export function LargeIconsView({ items, onActivateItem }: LargeIconsViewProps) {
  return (
    <div className="we-scroll we:min-h-0 we:flex-1 we:overflow-auto">
      <ul
        aria-label="文件列表"
        style={LARGE_ICONS_GRID_STYLE}
        className="we:m-0 we:grid we:list-none we:px-[14px] we:py-[6px]"
      >
        {items.map((item) => (
          <li
            key={item.path}
            data-path={item.path}
            title={item.name}
            onDoubleClick={onActivateItem ? () => onActivateItem(item) : undefined}
            className="we:flex we:min-h-(--we-explorer-large-cell-height) we:w-(--we-explorer-large-cell-width) we:flex-col we:items-center we:self-start we:gap-1 we:rounded-we-control we:px-1 we:pt-1 we:pb-1.5 we:text-center we:select-none we:transition-colors we:duration-100 we:hover:bg-we-subtle-hover"
          >
            <span className="we:flex we:h-[88px] we:w-full we:shrink-0 we:items-end we:justify-center">
              <FileIcon entry={item} size={88} className="we:shrink-0" />
            </span>
            <span className="we:w-full we:break-words we:[overflow-wrap:anywhere] we:text-(length:--we-font-caption) we:leading-[1.35] we:text-we-primary">
              {item.name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

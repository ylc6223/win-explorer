import { cn } from "@win-explorer/ui/luban";
import type { LubanTagItem } from "../../types";

export interface TagListProps {
  tags: readonly LubanTagItem[];
  activeTagId: string | null;
  onSelectTag: (tagId: string) => void;
}

/**
 * 左侧“标签”分组列表：展示五色圆点、标签名与计数，支持点击筛选与再次点击取消筛选。
 */
export function TagList({ tags, activeTagId, onSelectTag }: TagListProps) {
  if (tags.length === 0) {
    return <div className="le-text-body le:px-2.5 le:py-2 le:text-luban-hint">暂无标签</div>;
  }

  return (
    <div className="le:flex le:flex-col le:gap-0.5">
      {tags.map((tag) => {
        const isActive = activeTagId === tag.id;
        return (
          <button
            key={tag.id}
            type="button"
            data-slot="tag-item"
            data-tag-id={tag.id}
            aria-pressed={isActive}
            onClick={() => onSelectTag(tag.id)}
            className={cn(
              "le-focus-ring le:flex le:h-[var(--luban-size-32)] le:w-full le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-6 le:border-0 le:px-2.5 le:text-left le:transition-colors le:duration-150",
              isActive
                ? "le:bg-luban-selected le:text-luban-accent"
                : "le:bg-transparent le:text-luban-primary le:hover:bg-luban-hover le:active:bg-luban-active"
            )}
          >
            <span
              aria-hidden="true"
              className="le:size-2.5 le:shrink-0 le:rounded-full"
              style={{ backgroundColor: tag.color }}
            />
            <span
              className={cn(
                "le:min-w-0 le:flex-1 le:truncate",
                isActive ? "le-text-current" : "le-text-body"
              )}
            >
              {tag.name}
            </span>
            <span
              className={cn(
                "le-text-caption le:shrink-0 le:tabular-nums",
                isActive ? "le:text-luban-accent" : "le:text-luban-hint"
              )}
            >
              {tag.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

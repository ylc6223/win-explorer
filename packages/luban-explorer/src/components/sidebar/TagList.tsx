import { LubanButton, LubanIcon, cn } from "@win-explorer/ui/luban";
import { useExplorerCommand } from "../../context";
import type { LubanTagItem } from "../../types";

export interface TagListProps {
  tags: readonly LubanTagItem[];
  activeTagId: string | null;
  onSelectTag: (tagId: string) => void;
}

/**
 * 左侧“标签”分组列表（对齐 Figma `Tag / 侧栏标签`：32px 高、8px 圆角、14px 文字与右侧计数）。
 */
export function TagList({ tags, activeTagId, onSelectTag }: TagListProps) {
  const manage = useExplorerCommand("manageTags");
  if (tags.length === 0 && !manage.enabled) {
    return <div className="le-text-body le:px-4 le:py-2 le:text-luban-hint">暂无标签</div>;
  }

  return (
    <div className="le:flex le:flex-col le:gap-1">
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
              "le-focus-ring le:flex le:h-[var(--luban-size-32)] le:w-full le:cursor-pointer le:items-center le:gap-2 le:rounded-luban-8 le:border-0 le:px-4 le:text-left le:transition-colors le:duration-150",
              isActive
                ? "le:bg-luban-hover le:text-luban-primary"
                : "le:bg-transparent le:text-luban-primary le:hover:bg-luban-hover le:active:bg-luban-active"
            )}
          >
            <span className="le:flex le:size-4 le:shrink-0 le:items-center le:justify-center">
              <span
                aria-hidden="true"
                className="le:size-2 le:rounded-full"
                style={{ backgroundColor: tag.color }}
              />
            </span>
            <span className="le-text-label le:min-w-0 le:flex-1 le:truncate">{tag.name}</span>
            <span
              className={cn(
                "le-text-body le:shrink-0 le:tabular-nums",
                isActive ? "le:text-luban-secondary" : "le:text-luban-hint"
              )}
            >
              {tag.count}
            </span>
          </button>
        );
      })}
      {manage.enabled && (
        <LubanButton
          variant="ghost"
          className="le:justify-start le:px-4 le:rounded-luban-8"
          onClick={() => manage.run()}
        >
          <LubanIcon name="tag-all" size={16} />
          <span className="le-text-label">所有标签</span>
        </LubanButton>
      )}
    </div>
  );
}

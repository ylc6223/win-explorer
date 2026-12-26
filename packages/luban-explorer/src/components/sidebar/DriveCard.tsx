import { LubanIcon, cn } from "@win-explorer/ui/luban";
import type { LubanDriveInfo } from "../../types";

/** 格式化字节数为简洁容量文本（如 12.5 GB） */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  const formatted =
    index === 0 ? `${Math.round(value)}` : value >= 10 ? value.toFixed(1) : value.toFixed(2);
  return `${formatted.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1")} ${units[index]}`;
}

export interface DriveCardProps {
  drive: LubanDriveInfo;
  selected?: boolean;
  onClick?: () => void;
}

/**
 * 左侧“磁盘空间”分组中的单个磁盘卡片（对齐 Figma `Drive / 磁盘空间`：76px 高、左图标右信息）。
 */
export function DriveCard({ drive, selected = false, onClick }: DriveCardProps) {
  const safeTotal = Math.max(0, drive.totalBytes);
  const safeUsed = Math.min(safeTotal, Math.max(0, drive.usedBytes));
  const freeBytes = Math.max(0, safeTotal - safeUsed);
  const percent = safeTotal > 0 ? Math.min(100, Math.max(0, (safeUsed / safeTotal) * 100)) : 0;

  return (
    <button
      type="button"
      data-slot="drive-card"
      data-drive-id={drive.id}
      data-selected={selected ? "true" : undefined}
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "le-focus-ring le:flex le:h-[var(--luban-size-76)] le:w-full le:cursor-pointer le:flex-row le:items-start le:gap-2 le:rounded-luban-8 le:border-0 le:px-4 le:py-3 le:text-left le:transition-colors le:duration-150",
        selected
          ? "le:bg-luban-drive-selected"
          : "le:bg-transparent le:hover:bg-luban-hover le:active:bg-luban-active"
      )}
    >
      <LubanIcon name="drive" size={24} className="le:shrink-0" />
      <div className="le:flex le:min-w-0 le:flex-1 le:flex-col le:gap-1">
        <span
          className={cn(
            "le-text-label le:flex le:h-6 le:items-center le:truncate",
            selected ? "le:text-luban-drive-title" : "le:text-luban-primary"
          )}
        >
          {drive.label}
        </span>

        {/* biome-ignore lint/a11y/useFocusableInteractive: 进度条嵌在可聚焦按钮卡片内，避免产生嵌套焦点停靠点 */}
        <div
          role="progressbar"
          aria-label={`${drive.label} 已用空间`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percent)}
          className="le:h-1 le:w-full le:overflow-hidden le:rounded-full le:bg-luban-drive-track"
        >
          <div
            className="le:h-full le:rounded-full le:bg-luban-drive-progress le:transition-[width] le:duration-200"
            style={{ width: `${percent}%` }}
          />
        </div>

        <span className="le-text-caption le:truncate">
          <span className="le:text-luban-primary">{formatBytes(freeBytes)}</span>
          <span className="le:text-luban-secondary"> 可用 · 共 {formatBytes(safeTotal)}</span>
        </span>
      </div>
    </button>
  );
}

import { HardDriveRegular } from "@fluentui/react-icons";
import { cn } from "@win-explorer/ui/luban";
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
 * 左侧“磁盘空间”分组中的单个磁盘卡片：展示盘符名称、容量进度条与“可用 / 共”说明。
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
        "le-focus-ring le:flex le:w-full le:cursor-pointer le:flex-col le:gap-1.5 le:rounded-luban-8 le:border-0 le:p-2.5 le:text-left le:transition-colors le:duration-150",
        selected
          ? "le:bg-luban-drive-selected"
          : "le:bg-transparent le:hover:bg-luban-hover le:active:bg-luban-active"
      )}
    >
      <div className="le:flex le:min-w-0 le:items-center le:gap-2">
        <HardDriveRegular className="le:size-4 le:shrink-0 le:text-luban-drive-title" />
        <div className="le:flex le:min-w-0 le:flex-1 le:flex-col">
          <span className="le-text-current le:truncate le:text-luban-drive-title">
            {drive.label}
          </span>
          {drive.subtitle && (
            <span className="le-text-caption le:truncate le:text-luban-hint">{drive.subtitle}</span>
          )}
        </div>
      </div>

      {/* biome-ignore lint/a11y/useFocusableInteractive: 进度条嵌在可聚焦按钮卡片内，避免产生嵌套焦点停靠点 */}
      <div
        role="progressbar"
        aria-label={`${drive.label} 已用空间`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        className="le:h-1.5 le:w-full le:overflow-hidden le:rounded-full le:bg-luban-drive-track"
      >
        <div
          className="le:h-full le:rounded-full le:bg-luban-drive-progress le:transition-[width] le:duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>

      <span className="le-text-caption le:text-luban-secondary">
        可用 {formatBytes(freeBytes)} / 共 {formatBytes(safeTotal)}
      </span>
    </button>
  );
}

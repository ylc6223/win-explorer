import { LubanButton, LubanIcon } from "@win-explorer/ui/luban";

export interface TitleBarProps {
  /** 窗口标题文本 */
  title?: string;
  /** 最小化按钮回调 */
  onMinimize?: () => void;
  /** 最大化/还原按钮回调 */
  onMaximize?: () => void;
  /** 关闭按钮回调 */
  onClose?: () => void;
}

/**
 * LUBAN 独立窗口模式标题栏（仅 `layoutMode="window"` 时显示，对齐 Figma `TitleBar / 窗口标题`）。
 */
export function TitleBar({ title = "文件管理", onMinimize, onMaximize, onClose }: TitleBarProps) {
  return (
    <div
      data-slot="title-bar"
      className="le:flex le:h-[var(--luban-size-44)] le:shrink-0 le:items-center le:justify-between le:bg-luban-window le:px-4"
    >
      <div className="le:flex le:min-w-0 le:items-center le:gap-3">
        <LubanIcon name="folder-title" size={24} className="le:shrink-0" />
        <span className="le-text-body le:truncate le:text-luban-primary">{title}</span>
      </div>

      <div className="le:flex le:shrink-0 le:items-center le:gap-[30px]">
        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="最小化"
          title="最小化"
          onClick={onMinimize}
          className="le:size-6 le:rounded-luban-6"
        >
          <LubanIcon name="win-minimize" size={16} />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="最大化"
          title="最大化"
          onClick={onMaximize}
          className="le:size-6 le:rounded-luban-6"
        >
          <LubanIcon name="win-maximize" size={16} />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="关闭"
          title="关闭"
          className="le:size-6 le:rounded-luban-6 le:hover:bg-luban-danger-bg"
          onClick={onClose}
        >
          <LubanIcon name="win-close" size={16} />
        </LubanButton>
      </div>
    </div>
  );
}

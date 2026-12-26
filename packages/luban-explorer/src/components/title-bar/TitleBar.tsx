import {
  DismissRegular,
  FolderRegular,
  SquareRegular,
  SubtractRegular,
} from "@fluentui/react-icons";
import { LubanButton } from "@win-explorer/ui/luban";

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
 * LUBAN 独立窗口模式标题栏（仅 `layoutMode="window"` 时显示）。
 */
export function TitleBar({ title = "文件管理", onMinimize, onMaximize, onClose }: TitleBarProps) {
  return (
    <div
      data-slot="title-bar"
      className="le:flex le:h-[var(--luban-size-44)] le:shrink-0 le:items-center le:justify-between le:border-b le:border-luban-divider le:bg-luban-window le:px-3"
    >
      <div className="le:flex le:min-w-0 le:items-center le:gap-2">
        <FolderRegular className="le:size-4 le:shrink-0 le:text-luban-accent" />
        <span className="le-text-label le:truncate le:text-luban-primary">{title}</span>
      </div>

      <div className="le:flex le:shrink-0 le:items-center le:gap-1">
        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="最小化"
          title="最小化"
          onClick={onMinimize}
        >
          <SubtractRegular className="le:size-4" />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="最大化"
          title="最大化"
          onClick={onMaximize}
        >
          <SquareRegular className="le:size-3.5" />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          aria-label="关闭"
          title="关闭"
          className="le:hover:bg-luban-danger-bg le:hover:text-luban-danger"
          onClick={onClose}
        >
          <DismissRegular className="le:size-4" />
        </LubanButton>
      </div>
    </div>
  );
}

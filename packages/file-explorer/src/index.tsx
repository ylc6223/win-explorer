import { CORE_VERSION } from "@win-explorer/core";
import { type ThemePreset, cn } from "@win-explorer/ui";

export interface FileExplorerProps {
  /** 主题预设 */
  theme?: ThemePreset;
  /** 自定义外层类名 */
  className?: string;
}

/**
 * 文件管理器占位入口组件（阶段 A 骨架校验用，具体功能将在阶段 B/C 逐步实现）
 */
export function FileExplorer({ theme = "win11-light", className }: FileExplorerProps) {
  return (
    <div
      data-theme={theme}
      className={cn(
        "we-root we:flex we:h-full we:w-full we:items-center we:justify-center",
        className
      )}
    >
      <div className="we:rounded-lg we:p-6">
        <strong>Win Explorer 骨架已就绪</strong>
        <div>
          核心版本：{CORE_VERSION} / 当前主题：{theme}
        </div>
      </div>
    </div>
  );
}

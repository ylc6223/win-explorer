import { cn } from "@win-explorer/ui/luban";
import type { CSSProperties, ReactNode } from "react";
import { TitleBar } from "./components/title-bar/TitleBar";
import { LubanWindowContext } from "./context/LubanWindowContext";

export interface LubanWindowProps {
  /** 窗口标题，默认为 "文件管理" */
  title?: string;
  /** 窗口最小化按钮回调 */
  onMinimize?: () => void;
  /** 窗口最大化/还原按钮回调 */
  onMaximize?: () => void;
  /** 窗口关闭按钮回调 */
  onClose?: () => void;
  /** 自定义外层类名 */
  className?: string;
  /** 自定义外层行内样式 */
  style?: CSSProperties;
  /** 窗口内容（通常放 `<LubanFileExplorer />`） */
  children: ReactNode;
}

/**
 * LUBAN 风格独立窗口外壳组件。
 * 负责渲染顶部窗口标题栏与窗口控制按钮，并通过上下文让内部的 `<LubanFileExplorer />`
 * 自动切换为浅灰窗口壳 + 左侧 16px 圆角内容区风格，且默认展开左侧边栏。
 */
export function LubanWindow({
  title = "文件管理",
  onMinimize,
  onMaximize,
  onClose,
  className,
  style,
  children,
}: LubanWindowProps) {
  return (
    <LubanWindowContext.Provider value={true}>
      <div
        data-slot="luban-window"
        data-theme="luban-light"
        style={style}
        className={cn(
          "le-root le:flex le:h-full le:w-full le:flex-col le:overflow-hidden le:bg-luban-panel le:text-luban-primary",
          className
        )}
      >
        <TitleBar title={title} onMinimize={onMinimize} onMaximize={onMaximize} onClose={onClose} />
        <div className="le:flex le:min-h-0 le:flex-1 le:flex-col le:overflow-hidden">
          {children}
        </div>
      </div>
    </LubanWindowContext.Provider>
  );
}

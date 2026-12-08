import type * as React from "react";

export interface WinWindowTabItem {
  /** 标签唯一标识 */
  id: string;
  /** 标签展示标题 */
  title: string;
  /** 左侧自定义图标（推荐 16px） */
  icon?: React.ReactNode;
  /** 是否允许关闭（未设置时，若容器提供 onTabClose 则默认可关闭） */
  closable?: boolean;
}

export interface WinWindowFrameProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  /** 窗口标题（未传入 tabs 时显示在标题栏左侧；传入 tabs 时可作为无障碍标签兜底） */
  title?: React.ReactNode;
  /** 窗口图标（未传入 tabs 时显示在标题栏左侧） */
  icon?: React.ReactNode;
  /** 顶部标签页列表；传入非空数组时启用 Windows 11 24H2 标签栏样式 */
  tabs?: readonly WinWindowTabItem[];
  /** 当前激活标签 ID（不传时默认激活首项） */
  activeTabId?: string;
  /** 切换标签回调 */
  onTabChange?: (tabId: string) => void;
  /** 点击标签关闭按钮回调 */
  onTabClose?: (tabId: string) => void;
  /** 点击新建标签“+”按钮回调 */
  onTabAdd?: () => void;
  /** 是否显示新建标签按钮（默认在提供 onTabAdd 时显示） */
  showAddTab?: boolean;
  /** 是否显示右侧窗口控制按钮（最小化 / 最大化 / 关闭），默认 true */
  showCaptionButtons?: boolean;
  /** 是否处于最大化状态（切换最大化/还原字形并收起外框圆角与投影） */
  maximized?: boolean;
  /** 点击最小化按钮回调 */
  onMinimize?: () => void;
  /** 点击最大化/还原按钮回调 */
  onMaximizeToggle?: () => void;
  /** 点击关闭窗口按钮回调 */
  onClose?: () => void;
  /** 标题栏/标签栏右侧、窗口控制按钮左侧的附加插槽 */
  titleBarExtra?: React.ReactNode;
  /** 显式主题预设（传入时成为独立主题容器；未传时继承外层 .we-root） */
  theme?: "win11-light" | "win11-dark";
  /** 显式材质预设 */
  material?: "mica" | "solid";
  /** 是否展示桌面窗口的 8px 圆角、外边框与立体投影（平铺或对比对齐时可关闭），默认 true */
  elevated?: boolean;
  /** 窗口主体内容 */
  children?: React.ReactNode;
}

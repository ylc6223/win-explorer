import { type ReactNode, createContext, useContext, useMemo } from "react";
import type { ThemePreset } from "../../index";

export interface WinPortalContextValue {
  /** 浮层挂载目标容器；为 null 或 undefined 时默认挂载到 document.body，避免受宿主 transform / overflow:hidden 裁切 */
  container: HTMLElement | null;
  /** 当前实例主题预设；传递给挂在 body 下的浮层以保持浅/深色主题隔离 */
  theme: ThemePreset;
}

const WinPortalContext = createContext<WinPortalContextValue>({
  container: null,
  theme: "win11-light",
});

export interface WinPortalProviderProps {
  /** 可选自定义 Portal 挂载容器；省略时默认挂到 document.body */
  container?: HTMLElement | null;
  /** 当前实例的主题预设（默认 win11-light） */
  theme?: ThemePreset;
  children: ReactNode;
}

/**
 * 为当前组件实例下的所有 Win11 浮层（下拉菜单、右键菜单、弹窗）提供主题与可选挂载容器上下文，
 * 使浮层在脱离局部 overflow/transform 裁切的同时仍完整继承实例的浅/深色主题。
 */
export function WinPortalProvider({
  container = null,
  theme = "win11-light",
  children,
}: WinPortalProviderProps) {
  const value = useMemo<WinPortalContextValue>(() => ({ container, theme }), [container, theme]);
  return <WinPortalContext.Provider value={value}>{children}</WinPortalContext.Provider>;
}

/** 读取当前实例的浮层挂载容器与主题预设 */
export function useWinPortalContext(): WinPortalContextValue {
  return useContext(WinPortalContext);
}

/** 读取当前实例的默认浮层挂载容器 */
export function useWinPortalContainer(): HTMLElement | null {
  return useContext(WinPortalContext).container;
}

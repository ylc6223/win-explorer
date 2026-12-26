import { type ReactNode, createContext, useContext, useMemo } from "react";

/** LUBAN 主题预设（当前提供浅色主题，预留后续深色扩展） */
export type LubanThemePreset = "luban-light";

export interface LubanPortalContextValue {
  /** 浮层挂载目标容器；为 null 时默认回退到 document.body */
  container: HTMLElement | null;
  /** 当前实例的主题预设；同步传递给浮层根节点 */
  theme: LubanThemePreset;
}

const LubanPortalContext = createContext<LubanPortalContextValue>({
  container: null,
  theme: "luban-light",
});

export interface LubanPortalProviderProps {
  /** 浮层默认挂载容器（通常传入组件最外层 `.le-root` 节点） */
  container?: HTMLElement | null;
  /** 当前实例的主题预设，默认 "luban-light" */
  theme?: LubanThemePreset;
  children: ReactNode;
}

/**
 * 为当前实例下的所有 LUBAN 浮层（菜单、弹窗、提示）提供挂载容器与主题上下文，
 * 确保浮层渲染在 `.le-root` 作用域内并正常继承 `--luban-*` 变量。
 */
export function LubanPortalProvider({
  container = null,
  theme = "luban-light",
  children,
}: LubanPortalProviderProps) {
  const value = useMemo<LubanPortalContextValue>(() => ({ container, theme }), [container, theme]);
  return <LubanPortalContext.Provider value={value}>{children}</LubanPortalContext.Provider>;
}

/** 读取当前实例的浮层挂载容器与主题预设 */
export function useLubanPortalContext(): LubanPortalContextValue {
  return useContext(LubanPortalContext);
}

/** 读取当前实例的默认浮层挂载容器 */
export function useLubanPortalContainer(): HTMLElement | null {
  return useContext(LubanPortalContext).container;
}

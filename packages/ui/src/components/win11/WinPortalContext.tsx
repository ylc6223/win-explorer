import { type ReactNode, createContext, useContext } from "react";

const WinPortalContext = createContext<HTMLElement | null>(null);

export interface WinPortalProviderProps {
  /** 浮层（菜单、弹窗等）默认挂载的目标 DOM 容器；通常指向最近的 `.we-root` 节点 */
  container: HTMLElement | null;
  children: ReactNode;
}

/**
 * 为当前组件实例下的所有 Win11 浮层（下拉菜单、右键菜单、弹窗）提供统一的 Portal 挂载容器，
 * 确保浮层始终位于 `.we-root` 作用域内，完整继承浅/深色主题与 CSS 变量。
 */
export function WinPortalProvider({ container, children }: WinPortalProviderProps) {
  return <WinPortalContext.Provider value={container}>{children}</WinPortalContext.Provider>;
}

/** 读取当前实例的默认浮层挂载容器；未包裹 Provider 时返回 `null`（回退到 Radix 默认的 `document.body`） */
export function useWinPortalContainer(): HTMLElement | null {
  return useContext(WinPortalContext);
}

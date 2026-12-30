import { createContext, useContext } from "react";

/**
 * 标记当前 `<LubanFileExplorer />` 是否被包裹在 `<LubanWindow />` 独立窗口壳内。
 * 位于窗口壳内时，文件管理器会自动采用浅灰壳 + 左侧 16px 圆角白底内容区风格，且默认展开侧边栏。
 */
export const LubanWindowContext = createContext<boolean>(false);

/** 查询当前组件是否处于 `<LubanWindow />` 内部 */
export function useIsInsideLubanWindow(): boolean {
  return useContext(LubanWindowContext);
}

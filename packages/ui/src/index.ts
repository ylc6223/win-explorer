export { useIsomorphicLayoutEffect } from "./hooks/use-isomorphic-layout-effect";
export { useIsMobile } from "./hooks/use-mobile";
export { useThemeTransitionGuard } from "./hooks/use-theme-transition-guard";
export {
  useWindowDrag,
  type UseWindowDragOptions,
  type UseWindowDragReturn,
  type WindowDragBounds,
  type WindowPosition,
} from "./hooks/use-window-drag";
export {
  type UseWindowResizeOptions,
  type WindowRect,
  type WindowResizeDirection,
  type WindowResizeHandler,
  type WindowSize,
  useWindowResize,
} from "./hooks/use-window-resize";
export * from "./icons";
export { cn } from "./lib/utils";

export type ThemePreset = "win11-light" | "win11-dark";
export type MaterialPreset = "mica" | "solid";

// Win11 UI Kit 封装组件（基于 ui/ 基础组件组合）。shadcn 基础组件从子路径 `@win-explorer/ui/shadcn` 导出
export * from "./components/win11";

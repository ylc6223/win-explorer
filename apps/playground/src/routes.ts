import type { MaterialPreset, ThemePreset } from "@win-explorer/ui";
import type { ComponentType } from "react";
import { ExplorerPage } from "./pages/ExplorerPage";
import { IconsPage } from "./pages/IconsPage";
import { MeasurePage } from "./pages/MeasurePage";
import { TokensPage } from "./pages/TokensPage";

export interface DemoPageProps {
  theme: ThemePreset;
  material: MaterialPreset;
  onThemeChange: (theme: ThemePreset) => void;
}

export interface DemoRoute {
  /** 路由路径，例如 "/explorer" */
  path: string;
  /** 示例标题 */
  title: string;
  /** 简短描述 */
  description: string;
  /** 对应的示例页面组件 */
  component: ComponentType<DemoPageProps>;
}

/**
 * Playground 示例注册表：
 * 后续新增示例页面只需在此追加一项，首页导航卡片与 Hash 路由会自动同步。
 */
export const DEMO_ROUTES: DemoRoute[] = [
  {
    path: "/explorer",
    title: "FileExplorer",
    description: "使用内置演示数据的文件管理器。",
    component: ExplorerPage,
  },
  {
    path: "/tokens",
    title: "主题令牌",
    description: "浅色/深色主题的颜色、描边与圆角令牌。",
    component: TokensPage,
  },
  {
    path: "/icons",
    title: "文件图标",
    description: "全部文件与文件夹图标及其类型映射。",
    component: IconsPage,
  },
  {
    path: "/measure",
    title: "叠图对比",
    description: "将 Web 渲染结果叠在 Windows 11 基准截图上对照。",
    component: MeasurePage,
  },
];

export function readHashPath(): string {
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw || raw === "/") return "/";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

export function navigateTo(path: string): void {
  const normalized = path === "/" ? "#/" : `#${path.startsWith("/") ? path : `/${path}`}`;
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}

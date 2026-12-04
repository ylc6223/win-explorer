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
  /** 所属阶段标签 */
  stage: string;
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
    title: "FileExplorer 四分区壳层",
    stage: "P0-4",
    description:
      "现代 Win11 23H2/24H2 四分区框架（导航地址栏、命令栏、左侧栏、主内容区、状态栏），已接入 Core 引擎。",
    component: ExplorerPage,
  },
  {
    path: "/tokens",
    title: "Win11 主题 Design Tokens",
    stage: "P0-4",
    description:
      "对照微软 WinUI 3 官方 XAML 源码的浅色/深色表面、文字、交互填充、描边与圆角令牌展板。",
    component: TokensPage,
  },
  {
    path: "/icons",
    title: "本地矢量文件图标体系",
    stage: "P0-2",
    description:
      "26 个本地离线 Fluent 彩色矢量 SVG 图标与 IconResolver 分类映射核对（48px / 20px）。",
    component: IconsPage,
  },
  {
    path: "/measure",
    title: "资源管理器叠图对比",
    stage: "阶段 3",
    description: "用 WE-Test 数据按原始像素对照基准截图，支持差异混合、密度切换与像素网格。",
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

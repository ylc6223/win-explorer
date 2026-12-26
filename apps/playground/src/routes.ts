import type { MaterialPreset, ThemePreset } from "@win-explorer/ui";
import type { ComponentType } from "react";
import { ComparePage } from "./pages/ComparePage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { IconsPage } from "./pages/IconsPage";
import { LubanComparePage } from "./pages/LubanComparePage";
import { LubanEmbedPage } from "./pages/LubanEmbedPage";
import { LubanExplorerPage } from "./pages/LubanExplorerPage";
import { LubanMultiInstancePage } from "./pages/LubanMultiInstancePage";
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
    path: "/luban-explorer",
    title: "LubanFileExplorer（独立窗口）",
    description: "LUBAN 版独立窗口模式，包含磁盘与标签侧栏、五种视图、右侧预览面板与完整文件操作。",
    component: LubanExplorerPage,
  },
  {
    path: "/luban-embed",
    title: "LubanFileExplorer（网页内嵌）",
    description: "模拟“调度系统——文件管理”内嵌框架效果，隐藏标题栏且默认收起侧边栏。",
    component: LubanEmbedPage,
  },
  {
    path: "/luban-compare",
    title: "LubanFileExplorer（Figma 视觉对比）",
    description: "对照 Figma 1× 基准截图进行左右分栏或叠图对比，支持自动化视觉体检。",
    component: LubanComparePage,
  },
  {
    path: "/luban-multi-instance",
    title: "LubanFileExplorer（双实例隔离）",
    description: "同页并排运行两个独立实例，验证选中项、视图模式、侧栏与快捷键互不影响。",
    component: LubanMultiInstancePage,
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
    path: "/compare",
    title: "真组件对比",
    description: "用真实 FileExplorer 与 Windows 11 基准截图左右分栏或叠图对照。",
    component: ComparePage,
  },
  {
    path: "/measure",
    title: "叠图对比（旧版备份）",
    description: "保留假列表用于对照的旧版叠图页。",
    component: MeasurePage,
  },
];

export function readHashPath(): string {
  const raw = window.location.hash.replace(/^#/, "").split("?")[0] ?? "";
  if (!raw || raw === "/") return "/";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

export function navigateTo(path: string): void {
  const normalized = path === "/" ? "#/" : `#${path.startsWith("/") ? path : `/${path}`}`;
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}

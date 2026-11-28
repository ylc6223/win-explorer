# Win11 风格 Web 文件管理器 & UI Kit：需求清单与技术选型定稿

> **新项目路径**：`/Users/jerry/Documents/ChatGPT/win-explorer`  
> **参考来源**：`daedalOS`（`/Users/jerry/Documents/ChatGPT/daedalOS`）、`vite-file-explorer`（`/Users/jerry/Documents/ChatGPT/vite-file-explorer`）、`Win11React`（视觉与现成图标/字体资源）。

---

## 一、项目定位与范围边界

### 1. 一句话定位
新建一个干净的 **React + TypeScript Monorepo** 项目，产出两套可复用资产：
1. **业务可用**：`<FileExplorer />` 文件管理器组件，可直接嵌入 React 业务项目。
2. **长期资产**：一套风格可切换的桌面级 Web UI Kit（V1 内置 **Win11 预设**，通过根节点 CSS 变量预留多预设能力，后续可扩展 Win10 / daedalOS 等风格）。

### 2. 边界切分

| 归类 | 内容 |
| :--- | :--- |
| **V1 必做** | 左侧目录树、顶部命令栏、可点击分段面包屑、文件列表（图标视图 + 详情视图）、Win11 右键菜单、框选/多选、键盘导航与快捷键、原地重命名、复制/剪切/粘贴、新建/删除、Mock 适配器 + 标准 REST API 接口协议、Win11 浅色/深色主题 |
| **V2 迭代（先留接口，V1 不做）** | 对接真实后端 REST / S3 对象存储（分片上传、预签名 URL）、上传下载传输进度弹窗、属性面板、文件预览器、多标签页、大目录虚拟滚动、服务端搜索 |
| **V3 远期（暂不考虑）** | 多套视觉预设（Win10 / daedalOS 主题）、浮动窗口管理器（WindowManager）、FilePicker 文件选择弹窗、多人协作实时推送 |

---

## 二、正式定稿技术选型

| 维度 | 最终选型 | 关键落地说明 |
| :--- | :--- | :--- |
| **样式与主题** | **Tailwind CSS v4 + 组件根节点 CSS 变量** | 工具类统一加 `we:` 前缀、**关闭全局 Preflight**（仅在 `.we-root` 内局部重置）、通过根节点 `data-theme` 切换皮肤；随包交付编译后的独立 `styles.css`，宿主项目无论是否使用 Tailwind 均零冲突 |
| **UI 控件底层** | **shadcn/ui (v4) 源码模式 + Radix UI + Floating UI** | 常规浮层/菜单/弹窗/下拉基于 shadcn + Radix 原语改出 Win11 视觉（自带无障碍、二级菜单、焦点陷阱）；空白处右键菜单、自定义浮层等特殊定位用 Floating UI 补齐防溢出 |
| **状态与数据缓存** | **Zustand 统一状态与目录缓存引擎** | 交互状态（选中、焦点、剪贴板、历史、树展开态）与目录缓存、防竞态 `AbortController` 请求取消、统一 CRUD 操作队列全部收敛在按实例隔离的 Zustand Store 中（精简移植自 `react-finder` 核心引擎，零 `react-aria` 耦合、零 Provider 侵入）；接入真实后端只需实现 `FileSystemAdapter` |
| **表格与虚拟滚动** | **TanStack 全家桶（`@tanstack/react-table` + `@tanstack/react-virtual`）** | 详情视图的表头排序、列宽拖拽调整、列显隐直接由 `@tanstack/react-table` 提供；大目录虚拟滚动由 `@tanstack/react-virtual` 提供，与 TanStack Query 无缝配合 |
| **拖拽（Drag & Drop）** | **`@dnd-kit/core` + 原生外部文件 Drop** | `daedalOS` 原生拖拽强耦合桌面网格与 `html-to-image`；新项目内部文件拖入目录用 `@dnd-kit/core`（通过 `DragOverlay` 实现半透明预览、多选角标与目标高亮，比截图更稳更快），外部系统文件拖入上传用原生 HTML5 Drop |
| **动画** | **原生 CSS Transitions / Keyframes + `motion/react`** | 基础悬浮/展开用纯 CSS 过渡，复杂菜单/列表/面板动效使用 `motion/react` |
| **工具函数与 Hooks** | **`clsx` + `tailwind-merge`（`we:` 前缀）+ `usehooks-ts`** | 选用 `usehooks-ts`（轻量、纯 TS、按需 Tree-shaking 友好，避免把组件库体积撑大） |
| **React 与工程构建** | **React 18 & 19 兼容 + pnpm workspace + Turborepo + tsup + Vite** | `peerDependencies` 兼容 `>=18`；`tsup` 打包 ESM + 类型声明；`@tailwindcss/cli` 输出独立 CSS；`Vite` 驱动 `playground` 本地调试 |
| **规范与测试** | **Biome + TypeScript（严格模式）+ Vitest + Playwright** | Biome 统一负责 Lint 与格式化；`core` 用 Vitest 跑单测；核心 Windows 交互用 Playwright 做 E2E 回归 |

### Monorepo 包分层与职责约定

前期概念规划包含 5 个逻辑层（数据层 / 交互层 / 视觉层 / 应用层 / 窗口层）。为避免 V1 阶段过度拆包导致联调成本上升，实际仓库收敛为 **3 个核心包 + 1 个调试应用**，逻辑分层照旧、物理包按需演进：

| 物理包 | 对应逻辑层 | 核心职责与取舍说明 |
| :--- | :--- | :--- |
| `packages/core`（`@win-explorer/core`） | 数据层 + Headless 状态/命令层 | 纯 TS + Zustand（无 React/UI 依赖），涵括 `FileSystemAdapter` 协议、内存文件系统、目录缓存、历史栈、多选、剪贴板、重命名草稿、树展开态、动作与快捷键匹配 |
| `packages/ui`（`@win-explorer/ui`） | 视觉层（UI Kit） | 风格可切换的桌面级通用控件、CSS 变量主题与图标解析器；命名为 `ui` 而非 `win11-ui` 以预留多视觉预设扩展空间（V1 内置 Win11 浅/深色） |
| `packages/file-explorer`（`@win-explorer/file-explorer`） | React 交互 Hook + 应用层 | 组合 `core` 与 `ui` 导出 `<FileExplorer />`；框选、慢速二次单击等纯 React 交互 Hook 先放在包内 `src/hooks/`，待有独立复用需求时再拆出 `packages/interactions` |
| `apps/playground` | 本地调试壳 | Vite 驱动的本地预览与交互验收环境 |
| *(V3 预留)* `packages/window-manager` | 窗口层 | 浮动窗口管理器属于 V3 远期规划，待进入 V3 时按需新增 |

---

## 三、V1 可追踪需求清单（分批实现，不必一次做完）

### 阶段 P0：骨架、资源与最小可浏览版
- [x] **P0-1 Monorepo 工程初始化**：在 `/Users/jerry/Documents/ChatGPT/win-explorer` 搭好 `pnpm workspace` + `Turborepo` + `tsup` + `Vite` + `Tailwind v4` + `Biome` 骨架，并落位 `docs/` 文档。
- [x] **P0-2 矢量图标与 IconResolver 接入**：已在 `packages/ui/src/icons/` 落地纯本地离线矢量文件/目录图标体系（本地化微软官方 Fluent 纯矢量 `.svg` + 少量缺失类型本地 `.svg` 补充，共 25 个独立 `.svg`，统一由 `<FileIcon />` 渲染并支持 `resolver` 扩展）；界面操作图标直接使用 `@fluentui/react-icons` 原生组件。
- [x] **P0-3 数据模型与适配器实现**：已在 `packages/core` 落地纯 TS + Zustand 核心引擎（`FileItem`、`FileSystemAdapter`、`FinderError`、`createFinderStore`、`MemoryAdapter`、`createWin11DemoAdapter`、`finderActions`、`matchShortcut`），并跑通 14 个测试文件 / 135 条 Vitest 单测。
- [ ] **P0-4 主题变量与基础布局**：对照微软官方 Figma [Windows UI Kit](https://www.figma.com/design/itw4YnzjhS6SOM1CWnFQfS/Windows-UI-kit-(Community))、[Microsoft Fluent System Iconography](https://www.figma.com/design/ukUHQXMq162CM20figOvV9/Microsoft-Fluent-system-iconography-(Community)) 与 Fluent 2 官方 Design Tokens，精确校准 Win11 浅色/深色 CSS 变量令牌（色阶、圆角、阴影、材质、间距），并搭出“顶部 + 左侧栏 + 主视图 + 底部状态栏”四分区基础框架。
- [ ] **P0-5 基础目录浏览**：主区域支持**图标视图**和**详情视图（基于 `@tanstack/react-table`）**渲染 Mock 目录，双击进入文件夹，点击普通文件触发 `onOpenFile` 回调。

### 阶段 P1：Windows 核心交互（对照 daedalOS / vite-file-explorer）
- [ ] **P1-1 导航栏与面包屑**：后退、前进、上一级、刷新、可点击的分段面包屑路径（点空白处切换输入框）。
- [ ] **P1-2 左侧目录树（TreeView）**：多级缩进、展开/折叠箭头、悬浮态、Win11 左侧选中指示条、懒加载子目录。
- [ ] **P1-3 顶部命令栏（CommandBar）**：新建下拉、剪切、复制、粘贴、重命名、删除、排序下拉、视图切换下拉、分割线与禁用态。
- [ ] **P1-4 Win11 右键菜单（ContextMenu）**：顶部快捷图标区（剪切/复制/重命名/删除）、分组分割线、快捷键提示、二级子菜单、视口防溢出。
- [ ] **P1-5 选择模型（Selection）**：单击单选、`Ctrl/Cmd` 加选、`Shift` 区间连选、`Ctrl+A` 全选、空白处鼠标拖拽框选。
- [ ] **P1-6 原地重命名与基础增删改**：`F2` 或慢速二次单击进入原地编辑（默认选中文件名主干不含扩展名）、新建文件夹、删除确认弹窗与轻提示（Toast）。

### 阶段 P2：高保真细节打磨与业务集成
- [ ] **P2-1 剪贴板操作**：`Ctrl+C` 复制、`Ctrl+X` 剪切（原文件半透明视觉反馈）、`Ctrl+V` 粘贴。
- [ ] **P2-2 完整键盘导航**：方向键移动焦点、`Enter` 打开、`Backspace`/`Alt+↑` 上一级、`Alt+←/→` 前进后退、`Delete` 删除、`Esc` 取消。
- [ ] **P2-3 拖拽交互与列宽调整**：基于 `@dnd-kit/core` 实现内部文件拖入文件夹移动（高亮反馈）、详情视图表头排序与列宽拖拽、预留外部文件拖入上传回调。
- [ ] **P2-4 状态栏与业务嵌入封装**：显示项目总数、选中数与大小、视图快捷切换；完善 `<FileExplorer adapter={...} initialPath="/" theme="win11-light" onOpenFile={...} />` 多实例隔离并接入业务项目验证。

---

## 四、分阶段滚动推进节奏与续接指南

- **阶段 A（已完成）**：初始化空 Monorepo 骨架 + 备份所有前期文档到 `docs/`。
- **阶段 B（文档已就绪，随时开始写 P0 代码）**：
  1. 先按 `docs/ADAPTER-SPEC.md` 实现 **P0-3**（`packages/core` 的 `FileEntry`、`FileSystemAdapter`、`MemoryMockAdapter` 与单测）。
  2. 再实现 **P0-2**（`packages/ui` 图标映射 `IconResolver`）和 **P0-4**（Win11 浅色/深色主题令牌与四分区基础布局）。
  3. 最后实现 **P0-5**（图标视图 + `@tanstack/react-table` 详情视图，接入 `apps/playground` 跑通浏览）。
- **阶段 C（后续）**：按上方 `P1-1 ~ P2-4` 清单逐项小步推进（每项做完在 Playground 肉眼验收 → 勾选打勾）。

> **下次在新窗口继续开发时**：直接打开 `/Users/jerry/Documents/ChatGPT/win-explorer`，对 AI 说 **“阅读 `docs/ROADMAP.md` 和 `docs/ADAPTER-SPEC.md`，开始实现 P0-3（或指定任务编号）”** 即可无缝续接。

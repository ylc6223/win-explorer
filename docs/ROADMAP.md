# Win11 风格 Web 文件管理器 & UI Kit：需求清单与技术选型定稿

> **仓库**：`win-explorer`（pnpm Monorepo，见根目录 `AGENTS.md`）  
> **参考来源**：`daedalOS`、`vite-file-explorer`（交互对照）、`Win11React`（视觉参考），只读副本位于 `reference/`；视觉基准为真实 Windows 11 实测数据（`docs/measurements/explorer-24h2/`），参照物分层、验收标准与后续补图方式见 [docs/specs/VISUAL-BASELINE-GUIDE.md](specs/VISUAL-BASELINE-GUIDE.md)。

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

| 维度 | 最终选型 | 关键实现说明 |
| :--- | :--- | :--- |
| **样式与主题** | **Tailwind CSS v4 + 组件根节点 CSS 变量** | 工具类统一加 `we:` 前缀、**关闭全局 Preflight**（仅在 `.we-root` 内局部重置）、通过根节点 `data-theme` 切换皮肤；随包交付编译后的独立 `styles.css`，宿主项目无论是否使用 Tailwind 都互不影响 |
| **UI 控件底层** | **shadcn/ui (v4) 源码模式 + Radix UI + Floating UI** | 常规浮层/菜单/弹窗/下拉基于 shadcn + Radix 基础组件改出 Win11 视觉（自带无障碍、二级菜单、焦点陷阱）；空白处右键菜单、自定义浮层等特殊定位用 Floating UI 补齐防溢出 |
| **状态与数据缓存** | **Zustand 统一状态与目录缓存引擎** | 交互状态（选中、焦点、剪贴板、历史、树展开态）与目录缓存、防竞态 `AbortController` 请求取消、统一 CRUD 操作队列全部放在按实例隔离的 Zustand Store 中（精简移植自 `react-finder` 核心引擎，不依赖 `react-aria`，不侵入宿主 Provider）；接入真实后端只需实现 `FileSystemAdapter` |
| **表格与虚拟滚动** | **TanStack 全家桶（`@tanstack/react-table` + `@tanstack/react-virtual`）** | 详情视图的表头排序、列宽拖拽调整、列显隐直接由 `@tanstack/react-table` 提供；大目录虚拟滚动由 `@tanstack/react-virtual` 提供，与 TanStack Query 无缝配合 |
| **拖拽（Drag & Drop）** | **`@dnd-kit/core` + 原生外部文件 Drop** | `daedalOS` 原生拖拽强耦合桌面网格与 `html-to-image`；新项目内部文件拖入目录用 `@dnd-kit/core`（通过 `DragOverlay` 实现半透明预览、多选角标与目标高亮，比截图更稳更快），外部系统文件拖入上传用原生 HTML5 Drop |
| **动画** | **原生 CSS Transitions / Keyframes + `motion/react`** | 基础悬浮/展开用纯 CSS 过渡，复杂菜单/列表/面板动效使用 `motion/react` |
| **工具函数与 Hooks** | **`clsx` + `tailwind-merge`（`we:` 前缀）+ `usehooks-ts`** | 选用 `usehooks-ts`（轻量、纯 TS、按需 Tree-shaking 友好，避免把组件库体积撑大） |
| **React 与工程构建** | **React 18 & 19 兼容 + pnpm workspace + Turborepo + tsup + Vite** | `peerDependencies` 兼容 `>=18`；`tsup` 打包 ESM + 类型声明；`@tailwindcss/cli` 输出独立 CSS；`Vite` 驱动 `playground` 本地调试 |
| **规范与测试** | **Biome + TypeScript（严格模式）+ Vitest + Playwright** | Biome 统一负责 Lint 与格式化；`core` 用 Vitest 跑单测；核心 Windows 交互用 Playwright 做 E2E 回归 |

### Monorepo 包分层与职责约定

前期概念规划包含 5 个逻辑层（数据层 / 交互层 / 视觉层 / 应用层 / 窗口层）。为避免 V1 阶段过度拆包导致联调成本上升，实际仓库精简为 **3 个核心包 + 1 个调试应用**，逻辑分层不变，物理包按需拆分：

| 物理包 | 对应逻辑层 | 核心职责与取舍说明 |
| :--- | :--- | :--- |
| `packages/core`（`@win-explorer/core`） | 数据层 + 纯状态与命令层 | 纯 TS + Zustand（无 React/UI 依赖），包含 `FileSystemAdapter` 协议、内存文件系统、目录缓存、历史栈、多选、剪贴板、重命名草稿、树展开态、动作与快捷键匹配 |
| `packages/ui`（`@win-explorer/ui`） | 视觉层（UI Kit） | 风格可切换的桌面级通用控件、CSS 变量主题与图标解析器；命名为 `ui` 而非 `win11-ui` 以预留多视觉预设扩展空间（V1 内置 Win11 浅/深色） |
| `packages/file-explorer`（`@win-explorer/file-explorer`） | React 交互 Hook + 应用层（Win11） | 组合 `core` 与 `ui` 导出 `<FileExplorer />`；框选、慢速二次单击等纯 React 交互 Hook 先放在包内 `src/hooks/`，待有独立复用需求时再拆出 `packages/interactions` |
| `packages/luban-explorer`（`@win-explorer/luban-explorer`） | LUBAN 风格文件管理器 | 与 `packages/file-explorer` 并列且互不依赖；自带 `--luban-*` 变量与控件封装（`.le-root` 作用域），仅消费 `@win-explorer/core` 与 `@win-explorer/ui` 中只读的 `components/ui/` 基础件，规范见 [LUBAN-EXPLORER-SPEC.md](specs/LUBAN-EXPLORER-SPEC.md) |
| `apps/playground` | 本地调试应用 | Vite 驱动的本地预览与交互验收环境 |
| *(V3 预留)* `packages/window-manager` | 窗口层 | 浮动窗口管理器属于 V3 远期规划，待进入 V3 时按需新增 |

---

## 三、V1 可追踪需求清单（分批实现，不必一次做完）

### 阶段 P0：骨架、资源与最小可浏览版
- [x] **P0-1 Monorepo 工程初始化**：搭好 `pnpm workspace` + `Turborepo` + `tsup` + `Vite` + `Tailwind v4` + `Biome` 骨架，并整理好 `docs/` 文档。
- [x] **P0-2 矢量图标与 IconResolver 接入**：已在 `packages/ui/src/icons/` 完成纯本地离线矢量文件/目录图标方案（本地化微软官方 Fluent 纯矢量 `.svg` + 少量缺失类型本地 `.svg` 补充，共 26 个独立 `.svg`，统一由 `<FileIcon />` 渲染并支持 `resolver` 扩展）；界面操作图标直接使用 `@fluentui/react-icons` 原生组件。
- [x] **P0-3 数据模型与适配器实现**：已在 `packages/core` 完成纯 TS + Zustand 核心引擎（`FileItem`、`FileSystemAdapter`、`FinderError`、`createFinderStore`、`MemoryAdapter`、`finderActions`、`matchShortcut`），并跑通 14 个测试文件 / 135 条 Vitest 单测（演示目录树由 `apps/playground` 消费端自行提供）。
- [x] **P0-4 主题变量与基础布局**：已对照微软官方 WinUI 3 源码 `Common_themeresources_any.xaml` 与 Fluent 2 规范在 `packages/ui/src/styles/theme.css` 完成 Win11 浅/深色完整 CSS 变量、Mica/纯色切换与极细滚动条，并在 `packages/file-explorer` 完成按实例隔离的 `FinderProvider` 与现代 Win11 23H2/24H2 四区域基础布局框架（顶部导航地址栏与命令栏 + 左侧导航栏 + 主视图区 + 底部状态栏）。
- [x] **P0-5 基础目录浏览**：主区域支持**图标视图**和**详情视图（基于 `@tanstack/react-table`）**渲染 Mock 目录，双击进入文件夹，点击普通文件触发 `onOpenFile` 回调。`→ M1（已完成）`

### 阶段 P1：Windows 核心交互（对照 daedalOS / vite-file-explorer）
- [x] **P1-1 导航栏与面包屑**：后退、前进、上一级、刷新、可点击的分段面包屑路径（点空白处切换输入框）。`→ M1 / M4（已完成）`
- [x] **P1-2 左侧目录树（TreeView）**：多级缩进、展开/折叠箭头、悬浮态、选中态、懒加载子目录。`→ M4（已完成）`
- [x] **P1-3 顶部命令栏（CommandBar）**：新建下拉、剪切、复制、粘贴、重命名、删除、排序下拉、视图切换下拉、分割线与禁用态。`→ M3（已完成）`
- [x] **P1-4 Win11 右键菜单（ContextMenu）**：顶部快捷图标区（剪切/复制/重命名/删除）、分组分割线、快捷键提示、二级子菜单、视口防溢出。`→ M3（已完成）`
- [x] **P1-5 选择模型（Selection）**：单击单选、`Ctrl/Cmd` 加选、`Shift` 区间连选、`Ctrl+A` 全选、空白处鼠标拖拽框选。`→ M2（已完成）`
- [x] **P1-6 原地重命名与基础增删改**：`F2` 或慢速二次单击进入原地编辑（默认选中文件名主干不含扩展名）、新建文件夹、删除确认弹窗与轻提示（Toast）。`→ M3（已完成）`

### 阶段 P2：高保真细节打磨与业务集成
- [x] **P2-1 剪贴板操作**：`Ctrl+C` 复制、`Ctrl+X` 剪切（原文件半透明视觉反馈）、`Ctrl+V` 粘贴。`→ M3（已完成）`
- [x] **P2-2 完整键盘导航**：方向键移动焦点、`Enter` 打开、`Backspace`/`Alt+↑` 上一级、`Alt+←/→` 前进后退、`Delete` 删除（M3 实现编辑操作）、`Esc` 取消。`→ M2（已完成）`
- [ ] **P2-3 拖拽交互与列宽调整**：基于 `@dnd-kit/core` 实现内部文件拖入文件夹移动（高亮反馈）、详情视图表头排序与列宽拖拽、预留外部文件拖入上传回调。`→ M6`
- [ ] **P2-4 状态栏与业务嵌入封装**：显示项目总数、选中数与大小、视图快捷切换；完善 `<FileExplorer adapter={...} initialPath="/" theme="win11-light" onOpenFile={...} />` 多实例隔离并接入业务项目验证。`→ M1（状态栏基础）/ M5（嵌入封装）`

---

## 四、里程碑计划（M1 ~ M6）

上方 P0 ~ P2 清单保持不变，每条末尾的 `→ Mx` 表示它归入哪个里程碑。里程碑按“做完就能实际操作”划分，标注「补充」的是原清单之外新增的任务。

### 已完成的前置工作

- P0-1 ~ P0-4：工程骨架、图标、`core` 引擎、主题变量与四区域基础布局框架。
- Windows 11 实测基准（`docs/measurements/explorer-24h2/`）：21 张基准截图与控件树、`metrics.json` 测量数据、Explorer 布局变量、Playground 真组件对比页 `#/compare`（旧版 `#/measure` 留作备份）、Playwright 自动化视觉检查脚本（`pnpm visual:audit`）与像素回归脚本。

### 总览

| 里程碑 | 状态 | 一句话目标 | 对应原任务 | 实施计划 | 验收文档 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M1 能浏览 | 已完成 | 能像在 Windows 里一样逛文件夹 | P0-5、P1-1（部分）、P2-4（部分） | [M1-browsing.md](plans/M1-browsing.md) | [M1-browsing.md](acceptance/M1-browsing.md) |
| M2 能选中 | 已完成 | 鼠标点选、框选、键盘移动的手感和 Windows 一样 | P1-5、P2-2 | [M2-selection.md](plans/M2-selection.md) | [M2-selection.md](acceptance/M2-selection.md) |
| M3 能操作 | 已完成 | 右键菜单、命令栏、改名、新建、删除、复制粘贴都能用 | P1-3、P1-4、P1-6、P2-1 | [M3-operations.md](plans/M3-operations.md) | [M3-operations.md](acceptance/M3-operations.md) |
| M4 导航完整 | 已完成 | 目录树、地址栏输入、面包屑下拉、搜索、窄屏都到位 | P1-1、P1-2 | [M4-navigation.md](plans/M4-navigation.md) | [M4-navigation.md](acceptance/M4-navigation.md) |
| M4.1 窗口交互与自适应 | 进行中 | 拖动窗口边角调整大小，完善窄屏导航、侧栏和取消框选的行为 | 补充 | [M4.1-window-resize.md](plans/M4.1-window-resize.md) | [M4.1-window-resize.md](acceptance/M4.1-window-resize.md) |
| M4.2 质量整改 | 进行中 | 修掉接管评审发现的缺陷，错误提示、文件名规则、命令各收拢成一处，理清 UI 包导出和样式体积 | 补充 | [M4.2-quality.md](plans/M4.2-quality.md) | [M4.2-quality.md](acceptance/M4.2-quality.md) |
| M5 可嵌入业务 | 未开始 | 业务方能定制和接管，不写死任何业务 | P2-4 + 补充 | 待开工创建 | 待开工创建 |
| M6 进阶功能 | 未开始 | 拖拽、上传、大目录、列宽调整等 | P2-3 + 补充 | 待开工创建 | 待开工创建 |

### LUBAN 版文件管理里程碑（P1 ~ P3）

> 与 Win11 主线（M1 ~ M6）并行推进，使用独立编号 `P1` ~ `P3`；LUBAN 风格控件放在 `packages/ui/src/components/luban/`（与 `win11/` 同级，独立导出 `@win-explorer/ui/luban`），文件管理器包 `packages/luban-explorer` 与 `packages/file-explorer` 完全对称。架构与扩展协议见 [docs/specs/LUBAN-EXPLORER-SPEC.md](specs/LUBAN-EXPLORER-SPEC.md)，产品设计稿整理说明见 [docs/specs/PRODUCT-FIGMA.md](specs/PRODUCT-FIGMA.md)。  
> **验收说明**：LUBAN 版不做 `#/compare` 叠图对比页与 `pnpm visual:audit` 像素基准图检查，改为 Playground 功能验收 + 对照 Figma 产品稿人工视觉核对 + 工程四项校验。

| 里程碑 | 状态 | 一句话目标 | 对应 Figma 分区 | 实施计划 | 验收文档 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 骨架、核心浏览与基础操作 | 进行中 | 新包独立运行，支持窗口/内嵌双模式、磁盘与标签栏、5 种视图、预览面板与基础操作 | A、B（不含分栏）、C、D、I | [P1-foundation-browsing.md](plans/P1-foundation-browsing.md) | [P1-foundation-browsing.md](acceptance/P1-foundation-browsing.md) |
| P2 分栏视图、目录操作与属性权限 | 进行中 | 补齐分栏视图、复制到/移动到弹窗、标签管理、打开方式和文件属性（常规/权限） | B（分栏）、E、F | [P2-columns-actions-properties.md](plans/P2-columns-actions-properties.md) | [P2-columns-actions-properties.md](acceptance/P2-columns-actions-properties.md) |
| P3 传输列表、压缩解压与文件共享 | 未开始 | 补齐上传/下载/压缩后台传输列表、加压/解压弹窗、文件共享与共享下载演示页 | G、H | 待开工创建 | 待开工创建 |

### M1 能浏览（已完成）

> **实施计划（日常进度唯一勾选处）**：[docs/plans/M1-browsing.md](plans/M1-browsing.md)  
> **验收文档（交付与验收标准）**：[docs/acceptance/M1-browsing.md](acceptance/M1-browsing.md)  
> **相关规范**：[docs/specs/API-DRAFT.md](specs/API-DRAFT.md)

**做完后能做什么**：在 Playground 的 WE-Test 目录里双击进入文件夹，用返回、前进和上一级按钮来回跳转，点击面包屑跳到上级目录，在详细信息和大图标视图之间切换，并妥善呈现加载中、空目录与出错重试状态；列表按虚拟滚动结构设计，并定稿对外 API 草案。

**完成标准**：在真组件对比页 `#/compare` 与 `pnpm visual:audit --scope m1` 核验 `01-details`、`compact-01-details`、`dark-01-details`、`04-large-icons`、`15-empty` 对齐；上述操作在真 Windows 与 Web 上行为一致，验收文档全部确认通过。

### M2 能选中（已完成）

> **实施计划（日常进度唯一勾选处）**：[docs/plans/M2-selection.md](plans/M2-selection.md)  
> **验收文档（交付与验收标准）**：[docs/acceptance/M2-selection.md](acceptance/M2-selection.md)  
> **相关规范**：[docs/specs/API-DRAFT.md](specs/API-DRAFT.md)、[docs/specs/INTERACTION-CHECKLIST.md](specs/INTERACTION-CHECKLIST.md)

**做完后能做什么**：单击选中、Ctrl 加选、Shift 连选、空白处框选、方向键移动、Enter 打开、Backspace 返回上一级。

- [x] 单击、Ctrl 加选、Shift 连选、Ctrl+A 全选、点击空白处取消选择
- [x] 空白处拖拽框选，框选时自动滚动
- [x] 方向键、Home/End、Enter、Backspace、Alt+←/→/↑、Esc
- [x] 悬停、选中、选中后悬停、窗口失焦后的选中四种样式
- [x] 状态栏显示“已选择 N 个项目，共 X MB”
- [x] 「补充」快捷键只在组件获得焦点时生效，不抢宿主页面快捷键
- [x] 「补充」编写交互对照清单，并用 Playwright 写成自动化测试

**完成标准**：交互对照清单“选择和键盘”部分全部通过；真组件对比页 `#/compare` 与 `pnpm visual:audit --scope m2` 核验 `02-details-select-hover`、`03-details-inactive`、`11-marquee` 对齐，验收文档全部确认通过。

### M3 能操作（已完成）

> **实施计划（日常进度唯一勾选处）**：[docs/plans/M3-operations.md](plans/M3-operations.md)  
> **验收文档（交付与验收标准）**：[docs/acceptance/M3-operations.md](acceptance/M3-operations.md)  
> **相关规范**：[docs/specs/INTERACTION-CHECKLIST.md](specs/INTERACTION-CHECKLIST.md)

**做完后能做什么**：右键弹出 Win11 风格菜单，命令栏新建文件夹/文本文档，F2 或慢速二次单击改名，删除弹出确认与容器内轻提示，剪切后文件半透明，粘贴遇到同名文件可选择处理方式。

- [x] 右键菜单：顶部快捷图标条、分组、快捷键提示、二级菜单、视口防溢出；空白处右键显示另一套菜单
- [x] 命令栏按钮可用：新建下拉、剪切、复制、粘贴、重命名、删除、排序、查看，含禁用状态
- [x] F2 或慢速第二次单击改名，默认不选中扩展名，Esc 取消、Enter 确认、非法名称提示
- [x] 新建文件夹/文本文档后自动进入改名状态
- [x] 删除确认弹窗和轻提示
- [x] Ctrl+C / X / V，剪切的文件半透明
- [x] 「补充」同名冲突处理：替换、跳过或保留两者
- [x] 「补充」按权限和适配器能力自动禁用菜单项与按钮

**完成标准**：交互对照清单“编辑操作”部分全部通过；叠图页 `08-new-menu`、`09-context-menu`、`dark-09-context-menu`、`10-rename` 对齐。

### M4 导航完整（已完成）

> **实施计划（日常进度唯一勾选处）**：[docs/plans/M4-navigation.md](plans/M4-navigation.md)  
> **验收文档（交付与验收标准）**：[docs/acceptance/M4-navigation.md](acceptance/M4-navigation.md)  
> **相关规范**：[docs/specs/INTERACTION-CHECKLIST.md](specs/INTERACTION-CHECKLIST.md)

**做完后能做什么**：左侧目录树逐级展开，地址栏直接输入路径，面包屑 `>` 弹出子目录，搜索框可用，窗口变窄时命令栏收进“...”。

- [x] 左侧目录树：多级缩进、展开箭头、懒加载、选中样式，随当前目录自动展开定位
- [x] 地址栏编辑状态：输入路径、Enter 跳转、Esc 退出
- [x] 面包屑 `>` 下拉子目录
- [x] 「补充」搜索框
- [x] 「补充」窄屏适配：命令栏溢出到“...”、搜索框变窄、侧栏可拖动调宽

**完成标准**：交互对照清单“导航与搜索”部分全部通过；真组件对比页 `#/compare` 与 `pnpm visual:audit --scope m4` 核验 `05-navpane-deep`、`dark-05-navpane-deep`、`compact-05-navpane-deep`、`06-address-edit`、`07-breadcrumb-dropdown`、`13-narrow` 对齐，验收文档全部确认通过。

### M4.2 质量整改（进行中）

> **实施计划（日常进度唯一勾选处）**：[docs/plans/M4.2-quality.md](plans/M4.2-quality.md)
> **验收文档（交付与验收标准）**：[docs/acceptance/M4.2-quality.md](acceptance/M4.2-quality.md)
> **方案来源**：[docs/research/TAKEOVER-REVIEW.md](research/TAKEOVER-REVIEW.md) 第六、七节

**做完后能做什么**：出错时只弹完整的中文提示，宿主能通过 `onError` 接管；新建和改名遵守同一套 Windows 文件名规则；命令栏、右键菜单、快捷键的同一个动作结果一致；只用 FileExplorer 的项目样式体积从 154 KB 降到约 56 KB；每次 PR 自动跑校验。

- [ ] 修复评审列出的缺陷：复制地址误报成功、二进制写入损坏、弹提示时列表整体重新渲染
- [ ] 错误只有一个出口，文案出自同一张表，宿主可用 `onError` 接管
- [ ] 文件名规则只有一套，由 core 判定
- [ ] 命令栏、右键菜单、快捷键共用一张命令表
- [ ] shadcn 组件改从 `@win-explorer/ui/shadcn` 引入，样式拆成 `styles.css` 和 `shadcn.css`
- [ ] GitHub Actions、统一测试配置、Apache-2.0 许可证（保留 shadcn/ui 的 MIT 声明）

**完成标准**：验收文档全部确认通过；改动前后 M2～M4 端到端测试结果不变，`pnpm visual:audit --scope all` 的差异与整改前基本一致。M5 的 `onError`、多语言和自定义菜单直接复用这次做好的错误出口、文案表和命令表。

### M5 可嵌入业务

**做完后能做什么**：Playground 新增“业务嵌入示例”页，同页两个互不干扰的实例，一个只读、一个带自定义右键菜单和自定义列，外部按钮可控制跳转和刷新。

- [ ] 事件回调：`onNavigate`、`onSelectionChange`、`onError`、操作完成通知
- [ ] ref 方法：`refresh()`、`navigate()`、`select()`、`clearSelection()` 等（路径与选中项由组件内部作为单一数据源管理，外部通过回调与 ref 协同，不做双向受控）
- [ ] 右键菜单和命令栏可增加、隐藏、替换项目
- [ ] 详细信息视图支持自定义列（读取 `FileItem.meta`）
- [ ] 左侧栏入口由业务方传入，去掉写死的入口
- [ ] 弹出层挂在组件内部或可指定容器，保持主题
- [ ] 多语言：文案抽成语言包，默认简体中文
- [ ] 完成 P2-4 多实例验证

**完成标准**：示例页每个定制点无需改组件源码即可使用；两个实例的选中、快捷键与主题互不影响。

### M6 进阶功能

- [ ] 拖拽文件到文件夹移动，目标高亮，多选显示数量角标
- [ ] 从系统拖入文件，通过回调交给业务方上传
- [ ] 列宽拖拽调整、列显示和隐藏
- [ ] 「补充」万级文件目录流畅滚动并分页加载
- [ ] 「补充」详细信息窗格（对应截图 `14-details-pane`）
- [ ] 「可选」多标签页（对应截图 `12-tabs`）

### 每个里程碑的标准流程（SOP）

> 遵循 `AGENTS.md` 中的唯一维护原则：日常进度只在 `docs/plans/` 勾选，验收只在 `docs/acceptance/` 确认，本文仅在里程碑开工、重大范围调整与结束归档时更新。

1. **开工建档**：在 `docs/acceptance/` 与 `docs/plans/` 建立同名配对文档（如 `M2-selection.md`），并在上方总表挂上链接与「进行中」状态。
2. **分批推进**：每批完成后通过 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`，勾选 `docs/plans/` 进度并同步涉及的 `docs/specs/` 规范。
3. **验收确认（含自动化视觉对齐边界）**：
   - 对照 `docs/acceptance/` 在 Playground 核对交互与边界状态；
   - 运行 `pnpm visual:audit --scope m<n>` 基于真组件对比页 `#/compare` 自动生成三联对比图与区域差异报告（旧版 `#/measure` 仅保留作假列表备份），由 AI 自检修复客观偏差并复测；
   - **视觉对齐验收边界**（避免陷入死抠像素色差）：
     - **必须修**：布局位置与尺寸间距错位、明显视觉错乱（如深色模式漏底色、浏览器默认丑边框、图标位置放反）、组件核心语义交互色（选中蓝、焦点蓝、禁用灰）；
     - **明确放过**：真机 Mica 云母透出虚拟机壁纸带来的轻微冷暖色偏、跨平台字体渲染差异（如 macOS 苹方 vs Windows 微软雅黑）、本地扁平矢量 SVG 与真机 3D 壳图标的画风差异，不以强刷 `0%` 像素差异为目标；
     - **不污染组件本体**：真机顶部 40px 系统标签栏仅在对比页 `#/compare` 中通过可选占位条对齐，不在 `<FileExplorer />` 本体硬塞空白。
4. **收尾归档**：全部验收通过后，将上方总表状态更新为「已完成」、勾选对应 P0~P2 原始需求项，并冻结该里程碑计划文档。

> **续接开发时**：对 AI 说“阅读 `AGENTS.md` 和 `docs/ROADMAP.md`，继续推进当前里程碑（或开启指定里程碑）”即可。

# Win Explorer 项目交接 · 第一阶段：全局版图与核心文件筛选

> 本文只讲“仓库长什么样、先看什么”，不展开代码细节。后续阶段会按第三部分的顺序逐个模块细讲。

---

## 一、包级依赖关系

### 1. 三个包各管什么

| 包 | 一句话定位 | 能依赖谁 | 明确不做什么 |
| --- | --- | --- | --- |
| `@win-explorer/core` | 纯 TypeScript 的“文件管理大脑”：目录缓存、导航历史、选区、剪贴板、增删改查操作，全部装在一个 `zustand/vanilla` store 里 | 只依赖 `zustand` | 不碰 React、不碰 DOM，能在纯 Node 里跑测试 |
| `@win-explorer/ui` | 通用的 Win11 风格 UI Kit：设计令牌（颜色/圆角/材质）、`Win*` 封装控件、文件图标、窗口拖拽 Hook | 只依赖 Radix / shadcn 生态等第三方库 | 不知道“文件管理器”是什么，**也不依赖 core**（`FileIcon` 只要求一个和 `FileItem` 结构兼容的最小对象） |
| `@win-explorer/file-explorer` | 业务组装层：把 core 的状态和 ui 的控件拼成一个完整的 `<FileExplorer />` 组件 | 依赖 core + ui + `@tanstack/react-table` + Fluent 图标 | 不自己实现文件系统，文件从哪来完全交给外部传入的 adapter |

另外两个非发布目录：

- `apps/playground`：Vite 演示站（Hash 路由），同时承担视觉对比、测量和 E2E 测试的宿主页面。
- `reference/`：只读参考仓库，代码里严禁引用。

### 2. 谁依赖谁

```mermaid
flowchart TD
    host["外部宿主应用 / apps/playground"]
    fe["@win-explorer/file-explorer<br/>业务组装层"]
    core["@win-explorer/core<br/>纯 TS 状态引擎"]
    mem["@win-explorer/core/memory<br/>内存适配器子路径"]
    ui["@win-explorer/ui<br/>Win11 UI Kit"]
    zustand["zustand/vanilla"]
    shadcn["shadcn/ui + Radix"]

    host --> fe
    host --> mem
    host -.可选.-> ui
    fe --> core
    fe --> ui
    core --> zustand
    ui --> shadcn
    mem -.同包子路径.-> core
```

关键点：依赖是**单向**的，core 和 ui 互不认识，只有 file-explorer 同时认识两者。

### 3. 外部使用方最终怎么接入

接入只需要三件事：

1. **准备 adapter**：实现 core 定义的 `FileSystemAdapter` 接口（`list`/`stat`/`rename`…），或者直接用内置的 `MemoryAdapter`（从 `@win-explorer/core/memory` 子路径导入，主入口不带它，方便摇树）。
2. **渲染组件**：`import { FileExplorer } from "@win-explorer/file-explorer"`，把 adapter 传给 `adapter` 属性，再按需传 `theme`、`material`、`onOpenFile` 等。
3. **引入一份样式**：`import "@win-explorer/file-explorer/styles.css"`。这份产物在构建最后一步被插入了 `@import "@win-explorer/ui/styles.css"`，所以 ui 的主题变量和基础控件样式会被宿主打包工具自动带上，不需要再单独引一次。

样式隔离靠两点：所有 Tailwind 工具类都带 `we:` 前缀；主题变量只挂在根容器 `.we-root`（配合 `data-theme` / `data-material`）上，不污染宿主的 `:root`。

每个 `<FileExplorer />` 实例内部会各自创建一份 core store，所以同一页面放多个实例（比如 Playground 的多标签页）状态互不干扰。

---

## 二、核心文件清单（20/80 原则，共 15 个）

已排除：shadcn 原始组件（`packages/ui/src/components/ui/`）、26 个图标 SVG、tsup/vitest 配置、Playground 的测量与对比页面。

### 核心层（`packages/core`）

| # | 文件 | 职责 |
| --- | --- | --- |
| 1 | [types.ts](../../packages/core/src/core/types.ts) | 定义全项目的“通用语言”：`FileItem`、`FileSystemAdapter` 接口、排序与能力类型，理解它就理解了 adapter 契约。 |
| 2 | [state.ts](../../packages/core/src/core/store/state.ts) | 描述 store 里存了哪些数据（目录缓存、历史记录、选区、剪贴板、搜索、正在执行的操作）以及初始值。 |
| 3 | [createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts) | store 的总装配厂：把 navigation/cache/selection/operations 等各个动作切片拼成一个 store，并提供 `start`/`destroy` 生命周期。 |
| 4 | [cache.ts](../../packages/core/src/core/store/cache.ts) + [navigation.ts](../../packages/core/src/core/store/navigation.ts) | 负责“进入某个目录”这条主线：前进后退历史、按需加载目录、缓存与过期刷新、文件监听回调。 |
| 5 | [operations.ts](../../packages/core/src/core/store/operations.ts) | 新建、重命名、删除、复制/移动粘贴等写操作的统一执行通道，包括冲突处理和操作完成后的缓存更新。 |
| 6 | [selectors.ts](../../packages/core/src/core/selectors.ts) | 从原始状态推导 UI 需要的数据：当前可见列表（排序/过滤）、面包屑、能否后退、选区摘要等。 |
| 7 | [memoryAdapter.ts](../../packages/core/src/adapters/memory/memoryAdapter.ts) | `FileSystemAdapter` 的官方参考实现（底层是 `virtualFs.ts` 内存文件树），Playground 和测试都靠它供数据。 |

### 业务层（`packages/file-explorer`）

| # | 文件 | 职责 |
| --- | --- | --- |
| 8 | [index.tsx](../../packages/file-explorer/src/index.tsx) | 对外唯一入口 `<FileExplorer />`：定义公开 Props，并按“根容器 → Portal → FinderProvider → 操作 Provider → 布局”的顺序套好所有上下文。 |
| 9 | [FinderStoreContext.tsx](../../packages/file-explorer/src/context/FinderStoreContext.tsx) | core 和 React 的连接点：每个实例创建一份独立 store，配合挂载/卸载调用 `start`/`destroy`，并提供 `useFinderStore` 订阅 Hook。 |
| 10 | [ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx) | 把 core 的“裸操作”包装成带界面反馈的业务动作：删除确认、粘贴冲突对话框、重命名校验、Toast 提示。 |
| 11 | [ExplorerLayout.tsx](../../packages/file-explorer/src/components/ExplorerLayout.tsx) | 整个界面的骨架：导航栏、命令栏、侧边栏、内容区、状态栏和各类对话框摆在哪里，以及实例的激活/焦点状态。 |
| 12 | [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx) | 最核心的“详细信息”视图：基于 TanStack Table 渲染文件列表、列宽与排序、行选中和双击打开（`LargeIconsView.tsx` 是它的图标版兄弟）。 |
| 13 | [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts) + [useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts) | 两大交互 Hook：鼠标拖拽框选（含性能优化）和键盘快捷键/方向键导航，是“像不像 Windows”的手感来源。 |

### UI 层（`packages/ui`）

| # | 文件 | 职责 |
| --- | --- | --- |
| 14 | [theme.css](../../packages/ui/src/styles/theme.css) + [tokens-theme.css](../../packages/ui/src/styles/tokens-theme.css) | 设计令牌的源头：浅色/深色语义色、圆角、Mica 材质模拟、`we:` 前缀与 `.we-root` 隔离，以及供业务包复用的 Tailwind 语义类映射。 |
| 15 | [win11/index.ts](../../packages/ui/src/components/win11/index.ts)（代表文件：[WinContextMenu.tsx](../../packages/ui/src/components/win11/WinContextMenu.tsx)） | Win11 封装层的总目录：列出所有 `Win*` 控件；挑一个右键菜单看懂“组合 shadcn 基础组件 + 套 Win11 视觉”的固定套路，其余控件同理。 |

**附：最佳“活教材”**——[ExplorerPage.tsx](../../apps/playground/src/pages/ExplorerPage.tsx)，展示了一个真实宿主如何创建 adapter、放进窗口框架、做多标签页。

---

## 三、推荐阅读顺序（约 1.5~2 小时）

思路：**先看“用起来什么样”，再从数据底座往上走，最后看界面和样式。**

| 阶段 | 时间 | 阅读内容 | 读完应能回答的问题 |
| --- | --- | --- | --- |
| ① 先跑起来 | 10 分钟 | `pnpm dev` 打开 Playground 实际操作一遍；然后读 `ExplorerPage.tsx` 和 #8 `index.tsx` | 宿主要传什么进来？组件对外暴露了哪些能力？ |
| ② 数据契约 | 15 分钟 | #1 `types.ts` → #7 `memoryAdapter.ts`（扫一眼即可） | 文件数据长什么样？接入一个真实后端需要实现哪些方法？ |
| ③ 状态引擎 | 30 分钟 | #2 `state.ts` → #3 `createFinderStore.ts` → #4 `navigation.ts`/`cache.ts` → #6 `selectors.ts` → #5 `operations.ts` | 打开一个文件夹时，数据如何从 adapter 流进缓存、再变成屏幕上的列表？一次粘贴操作经历了哪些步骤？ |
| ④ 接到 React | 15 分钟 | #9 `FinderStoreContext.tsx` → #10 `ExplorerOperationsContext.tsx` | 多实例为什么不会串状态？“删除前弹确认框”这类逻辑放在哪一层、为什么不放 core？ |
| ⑤ 界面与交互 | 25 分钟 | #11 `ExplorerLayout.tsx` → #12 `DetailsView.tsx` → #13 两个交互 Hook | 点击、Shift 多选、框选、键盘操作最后都调用了 store 的哪个动作？ |
| ⑥ 视觉体系 | 15 分钟 | #14 两个样式文件 → #15 `win11/index.ts` + `WinContextMenu.tsx` | 换主题时到底改了什么？新增一个 Win11 控件应该写在哪、怎么写？ |

> [!TIP]
> 如果时间紧张，① + ② + ③ + ④ 这四步（约 70 分钟）已经覆盖了项目最难、最容易出错的部分；界面和样式可以等到真正要改的时候再看。

阅读时可以随手对照的现成文档：
- [docs/FILE-EXPLORER-ARCHITECTURE.md](../FILE-EXPLORER-ARCHITECTURE.md)：业务层架构说明。
- [packages/core/src/core/store/README.md](../../packages/core/src/core/store/README.md)：store 切片的拆分说明（同目录还有一张 `architecture.svg`）。
- [docs/specs/ADAPTER-SPEC.md](../specs/ADAPTER-SPEC.md)：adapter 契约的长期规范。
- [docs/specs/CORE-UPSTREAM-DIFF.md](../specs/CORE-UPSTREAM-DIFF.md)：core 中哪些是沿用上游 react-finder 的、哪些是本地扩展。

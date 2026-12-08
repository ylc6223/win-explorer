# M1 整体导读与质量检查报告

> **归档与整改状态**：本文为 M1 阶段结束后的架构与质量评审记录。文内识别出的 **2 项结构性红灯、1 项接入体验优化以及 1 项类型排序缺陷（共 4 项）已全部修复并通过实测验证**，其余 5 项黄灯按里程碑计划在 M2 ~ M6 消化。

本文通过只读通读 `core`、`ui`、`file-explorer`、`playground` 源码与构建产物，回答三个问题：

1. **M1 目前到底写了什么，各模块是怎么配合运转的？**
2. **对照“通用易用 + `@win-explorer/ui` 独立复用”的目标，哪些地方做得扎实，哪些地方需要立刻修正？**
3. **怎么花最少时间读懂现有代码，并在 M2 ~ M6 守住方向不再心里没底？**

---

## 一、先说总体结论

**大方向没有跑偏，M1 地基质量高于常见 AI 生成代码；复核出的打包、样式隔离与类型排序问题现已全部清零，可安心进入 M2。**

最新校验基准（整改完成后实测）：

- **依赖方向严格单向**：`packages/core` 中 `react` 引用为 `0`；`packages/ui` 中 `FileExplorer` 业务引用为 `0`；`packages/file-explorer` 只组合使用两者。
- **按需裁剪实测通过（`pnpm run check:treeshake`）**：
  - 只导入 `WinButton`：压缩产物从 **272.6 KB 降至 36.9 KB**，无关重型依赖全部裁除；
  - 只导入 `FileExplorer`：压缩产物从 **400.9 KB 降至 170.2 KB**。
- **工程校验全绿**：
  - 单元测试：22 个测试文件 / **183 条用例全部通过**（`core` 147 条含文件类型识别与排序单测、`ui` 13 条含主题隔离回归测试、`file-explorer` 23 条）；
  - 类型检查：4 个 workspace 项目 `tsc --noEmit` 全部通过；
  - 代码规范：Biome 检查 182 个文件无报错。
- **视觉对齐没有侵入组件本体**：真机顶部 40px 系统标签栏只在对比页 [ComparePage.tsx](../../apps/playground/src/pages/ComparePage.tsx#L355-L359) 外围加了可选占位条，没有硬塞进 `<FileExplorer />`。

---

## 二、整体结构与运转过程（一图看懂 M1）

整个仓库只做三件事：**管数据（`core`）**、**画控件（`ui`）**、**拼成文件管理器（`file-explorer`）**。

```mermaid
graph TD
    App[业务应用或 Playground] -->|传入 adapter 和主题配置| FE[FileExplorer 根组件]
    FE --> StoreP[FinderStoreProvider 管理核心状态]
    StoreP --> ViewP[ExplorerViewProvider 管理视图模式]
    ViewP --> EventP[ExplorerEventsProvider 传递外部事件]
    EventP --> Layout[ExplorerLayout 四区域布局框架]

    Layout --> Top[NavigationBar 导航栏 + CommandBar 命令栏]
    Layout --> Side[SidebarNav 左侧栏]
    Layout --> Main[ExplorerContent 主内容区]
    Layout --> Footer[StatusBar 状态栏]

    Main --> Details[DetailsView 详细信息表格]
    Main --> Large[LargeIconsView 大图标网格]

    StoreP -->|每个实例独立创建| Core[packages/core 纯 TS 状态引擎]
    Top --> UI[packages/ui 按钮 输入框 面包屑 图标]
    Main --> UI
    Footer --> UI
```

### 用两个真实操作走一遍数据流

#### 场景 1：用户在列表里双击进入一个文件夹
1. 你在 [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L205) 或 [LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx#L36) 双击某一行，触发 `onActivateItem(item)`。
2. [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx#L30-L39) 判断类型：如果是普通文件，调用宿主传进来的 `onOpenFile(item)`；如果是文件夹，通过 `useFinderStoreApi()` 调用 `store.getState().navigate(item.path)`。
3. [navigation.ts](../../packages/core/src/core/store/navigation.ts#L51-L81) 更新 `currentPath`、把新路径压入 `history`、清空旧选中项，然后调用 [cache.ts](../../packages/core/src/core/store/cache.ts#L136-L197) 的 `loadDirectory()`。
4. `loadDirectory()` 先检查缓存是否新鲜；如果没缓存或已过期，就创建 `AbortController` 调 `adapter.list(path, { signal })`。若用户连续快速点进好几层目录，旧请求会被自动取消，不会覆盖新目录结果。
5. 结果回来后写入 `store` 缓存，只订阅了相关数据的组件自动更新：`NavigationBar` 更新面包屑和后退按钮状态，`ExplorerContent` 渲染新列表，`StatusBar` 更新项目总数。

#### 场景 2：用户在详情视图点击“大小”表头排序
1. 点击 [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L111-L118) 的表头按钮，计算出新的排序规则（首次点“大小”默认降序），调用 `store.getState().setSort(next)`。
2. 排序状态存在 `core` 里，而不是表格组件私有状态里。为什么这样设计？因为当用户从“详细信息”切到“大图标”视图时，[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx) 读取的是同一个 `createVisibleItemsSelector()` 的结果，切换视图后排序顺序不会丢。

---

## 三、红 / 黄 / 绿 三级诊断清单

以下对照 **4 条目标标尺**（接入极简、`@win-explorer/ui` 全量底座且导出干净可 Tree-shake、不被像素对齐绑架、`core` 独立清晰）逐项评判。

### 已处理的 4 项问题（复核后全部修复）

初版报告将前 3 项统一标为红灯；动手前重新核实证据，对严重程度和改法做了更精准的修正，并一并修复了原**黄 1**（类型排序与界面文案不一致），现已全部完成并验证：

#### 1. 【已修复 · 红灯】`@win-explorer/ui` 单文件打包导致无法按需裁剪
- **复核结论**：`next-themes`、`sonner`、`vaul`、`input-otp` 均未声明 `sideEffects`，单文件打包后业务方哪怕只引 `WinButton`，打包器也不敢删掉它们（实测 272.6 KB）。原建议“拆子路径导出”属于不必要的破坏性变更；更合理的改法是**保持对外导入写法不变**，改成多入口 + 代码分割构建。
- **实际改动**：
  - [packages/ui/tsup.config.ts](../../packages/ui/tsup.config.ts)：改为按组件/工具多入口并开启 `splitting: true` 与 `treeshake: true`（保留打包流程以正确改写源码里的 `@/` 路径别名）；
  - [packages/ui/package.json](../../packages/ui/package.json) 与 [packages/file-explorer/package.json](../../packages/file-explorer/package.json)：补全 `"sideEffects": ["*.css"]`；
  - 新增 [scripts/check-ui-treeshake.mjs](../../scripts/check-ui-treeshake.mjs) 与根脚本 `pnpm run check:treeshake`，用 esbuild 实测校验真实写入产物的模块（只引 `WinButton` 降至 **36.9 KB**，只引 `FileExplorer` 降至 **170.2 KB**，未混入任何重型依赖）。
- **已知边界**：全量底座的依赖仍会随安装保留在 `node_modules` 中，这是保留全量 shadcn 底座定位的合理权衡，本次确保未用到的模块不会进入业务方最终产物。

#### 2. 【已修复 · 红灯】主题隔离：`@custom-variant dark` 混入宿主 `.dark *`
- **复核结论**：目前 `WinButton`/`WinInput` 会覆盖 shadcn 深色样式，M1 阶段暂未触发可见串色；但到 M3 直接使用 shadcn 的 ContextMenu / Dialog / DropdownMenu 时，宿主开启 `.dark` 就会穿透进来。
- **实际改动**：
  - [packages/ui/src/styles/tokens-theme.css](../../packages/ui/src/styles/tokens-theme.css#L11)：移除 `.dark *`，改为 `@custom-variant dark (&:is([data-theme="win11-dark"], [data-theme="win11-dark"] *));`，编译后的 `packages/ui/dist/styles.css` 中 `.dark` 选择器降为 0；
  - 新增回归测试 [packages/ui/src/styles/theme-isolation.test.ts](../../packages/ui/src/styles/theme-isolation.test.ts)，防止后续改回 `.dark *`。
- **已知边界**：浅色实例直接嵌套在深色实例内部时仍可能受外层 `data-theme="win11-dark"` 影响，属低概率边缘场景，暂予接受。

#### 3. 【已修复 · 降级为黄灯并顺手处理】接入 `<FileExplorer />` 需要手动引入两份 CSS
- **复核结论**：这属于接入体验问题而非严重架构错误；原建议把 138 KB 的 `ui` 样式整份复制进 `explorer.css` 过重，更轻的做法是在编译产物顶部追加 `@import`。
- **实际改动**：
  - 新增 [packages/file-explorer/scripts/link-ui-styles.mjs](../../packages/file-explorer/scripts/link-ui-styles.mjs) 并接入 [packages/file-explorer/package.json](../../packages/file-explorer/package.json) 构建流程，在 `dist/explorer.css` 顶部自动插入 `@import "@win-explorer/ui/styles.css";`；
  - [apps/playground/src/main.tsx](../../apps/playground/src/main.tsx#L5) 已改为只引入一行 `@win-explorer/file-explorer/styles.css`，经 `vite build` 实测已自动内联全部主题与布局样式。
- **已知边界**：若宿主不使用任何打包工具、直接通过 `<link>` 标签引入静态 CSS，则仍需分别引入两份样式文件。

#### 4. 【已修复 · 原黄 1】“类型”列排序与界面文案不一致
- **问题根源**：早期实现详细信息视图时，在 `packages/file-explorer/src/components/content/formatters.ts` 单独实现了从文件名提取后缀并映射中文类型的逻辑，而 `packages/core` 的 `compareItems` 只读取 `meta.typeLabel` / `extension` / `mimeType`，导致未填可选 `extension` 时按类型排序退化，或显示文案与排序键不一致。
- **实际改动**：
  - 将类型识别函数与后缀字典统一收归 `packages/core`：新增 [packages/core/src/core/fileType.ts](../../packages/core/src/core/fileType.ts)（`formatItemType`）、[packages/core/src/core/fileTypeLabels.ts](../../packages/core/src/core/fileTypeLabels.ts) 及 [fileType.test.ts](../../packages/core/src/core/fileType.test.ts)；
  - [packages/core/src/core/selectors.ts](../../packages/core/src/core/selectors.ts#L168-L172) 按 `kind` 排序、[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx) 与对比页统一复用 `formatItemType`，并删除 `file-explorer` 侧重复实现；
  - 从 [packages/core/src/core/types.ts](../../packages/core/src/core/types.ts) 移除多余的 `FileItem.extension` 字段，同步更新 [ADAPTER-SPEC.md](../specs/ADAPTER-SPEC.md#L49) 与集成测试。

---

### 黄灯（不影响现在开工 M2，按里程碑计划消化，剩余 5 项）

> 注：原**黄 1** 已提前修复（见上方第 4 项），其余条目保留原编号便于对照。

| 编号 | 问题现象与代码位置 | 为什么现在不用急改 / 建议归入哪阶段 |
| :--- | :--- | :--- |
| **黄 2** | **详情视图 4 列宽度静态写死**：[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L23-L26) 用 4 个固定像素变量拼接 `gridTemplateColumns`（总宽 616px），宽屏右侧留白，也无法直接承接动态列。 | M1 只做内置 4 列，暂不影响 M2/M3。建议在 **M5 自定义列** / **M6 列宽拖拽** 时改为从 `@tanstack/react-table` 列状态动态计算。 |
| **黄 3** | **未实现区域的“假可点击”外观**：[SidebarNav.tsx](../../packages/file-explorer/src/components/sidebar/SidebarNav.tsx#L10-L60) 写死了 7 个 Windows 本机中文路径且带 `cursor-pointer` 却无点击事件；[CommandBar.tsx](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx#L27-L71) 的“新建/排序/查看/更多”未置 `disabled` 却点不动。 | 路线图已排在 **M3（命令栏）**、**M4（目录树）**、**M5（外部传入 `sidebarItems`）**。若中途要给别人体验，可先给未实现项加上禁用态或去掉手型光标。 |
| **黄 4** | **`core` 权限与冲突策略尚未接通**：[types.ts](../../packages/core/src/core/types.ts#L2-L7) 定义了条目级 `FilePermissions`，但 [actions.ts](../../packages/core/src/actions/actions.ts#L98-L120) 的 `isEnabled` 只检查了适配器级 `capabilities`；`move/copy` 也还没约定同名冲突参数。 | 刚好是 **M3（编辑操作与冲突处理）** 的核心内容，M3 开工设计时一并敲定即可。 |
| **黄 5** | **`@tanstack/react-table` 使用 v9 且 `core` 残留上游英文注释**：[packages/file-explorer/package.json](../../packages/file-explorer/package.json#L27) 使用 `9.3.1`（新架构 `useTable` + `tableFeatures`，与旧版 v8 写法不同）；[selectors.ts](../../packages/core/src/core/selectors.ts#L94) 等处仍残留 `react-aria` 英文注释。 | 运行稳定，但后续让 AI 写 M5/M6 表格功能时需提醒按 v9 API 写法，避免套用 v8 习惯；注释可随改动顺手改写为中文。 |
| **黄 6** | **`explorer.css` 提前声明了 60+ 像素变量 & `packages/ui/assets` 存有 4.2 MB 备用 PNG**：[explorer.css](../../packages/file-explorer/src/styles/explorer.css#L16-L101) 包含不少 M2~M6 才用的尺寸变量；`packages/ui/assets/icons/` 存着未被引用的备用图标（因 `files: ["dist"]` 不会打进 npm 包，只占仓库体积）。 | 没有污染组件逻辑和发包产物。后续注意别为了 1px 对齐而牺牲响应式/定制弹性；确认不再需要位图后可移除备用目录。 |

---

### 绿灯（做得非常扎实、可以放心继续沿着走的部分）

1. **三包职责与依赖方向极其清晰**：`core` 可脱离浏览器独立跑通；`ui` 不懂任何文件管理业务；`file-explorer` 专注组合，对外只暴露 `<FileExplorer />` 和类型，内部 Provider 和 Store 不泄漏。
2. **`FileSystemAdapter` 协议设计克制、对真实后端友好**：只强制要求实现 `list(path, { cursor, signal })` 一个方法，其余增删改查全是可选的；引擎通过 `getCapabilities(adapter)` 自动探测能力，后续接企业 REST API 或 S3/OSS 成本很低。
3. **React 状态分层合理且兼容 React 18/19 严格模式**：[FinderProvider.tsx](../../packages/file-explorer/src/context/FinderProvider.tsx) 把数据 Store、视图模式、事件回调拆成三层独立 Context，既避免了切视图连带无关区域重渲染，又通过 `autoLoad: false` + `useEffect` 对称 `start()/destroy()` 避免了 StrictMode 重复请求和误杀宿主 `adapter`。
4. **测试覆盖的是真实行为而非空壳快照**：[FileExplorer.test.tsx](../../packages/file-explorer/src/FileExplorer.test.tsx) 实测了视图切换、排序保持、双击进目录与 `onOpenFile`、导航历史、面包屑、错误重试、多实例隔离等关键路径。

---

## 四、30 分钟读懂 M1：核心源码导读路线

你不需要把全部代码从头读到尾。按下面顺序读完这 **8 组核心文件（总共约 900 行有效代码）**，就能完全掌握 M1 的骨架和边界：

| 顺序 | 文件路径 | 建议用时 | 重点看什么 |
| :--- | :--- | :--- | :--- |
| 1 | [packages/core/src/core/types.ts](../../packages/core/src/core/types.ts) | 4 分钟 | 看懂 `FileItem` 和 `FileSystemAdapter`——这就是未来对接所有真实后端的唯一契约。 |
| 2 | [packages/core/src/core/store/state.ts](../../packages/core/src/core/store/state.ts) | 3 分钟 | 看 `FinderState` 字段清单，知道引擎里到底存了哪些状态（缓存、历史、选中、展开、剪贴板、排序）。 |
| 3 | [packages/core/src/core/store/createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts) | 3 分钟 | 看各子模块怎么拼成一个独立的 Zustand Store，以及 `start()` 和 `destroy()` 的职责。 |
| 4 | [packages/ui/src/styles/tokens-theme.css](../../packages/ui/src/styles/tokens-theme.css) | 3 分钟 | 看 Tailwind v4 的 `@theme inline` 如何把 `--we-*` 变量映射为 `we:bg-we-*` 语义类。 |
| 5 | [packages/ui/src/components/win11/WinButton.tsx](../../packages/ui/src/components/win11/WinButton.tsx) | 2 分钟 | 看清“只读 shadcn 基础组件 → Win11 封装层”的标准写法样板。 |
| 6 | [packages/file-explorer/src/index.tsx](../../packages/file-explorer/src/index.tsx) | 2 分钟 | 看 `<FileExplorer />` 对外暴露的全部 Props，对照 [API-DRAFT.md](../specs/API-DRAFT.md) 核对对外边界。 |
| 7 | [packages/file-explorer/src/context/FinderProvider.tsx](../../packages/file-explorer/src/context/FinderProvider.tsx) 与 [FinderStoreContext.tsx](../../packages/file-explorer/src/context/FinderStoreContext.tsx) | 5 分钟 | 理解为什么拆成 3 层 Provider，以及多实例如何互相隔离、为什么切换数据源要换 `key`。 |
| 8 | [packages/file-explorer/src/components/content/ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx) 与 [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx) | 8 分钟 | 看懂主视图怎么订阅 Store、处理加载/空/错误态，以及如何接入 `@tanstack/react-table`。 |

---

## 五、M2 ~ M6 防偏航、防失控的四步把关机制

为了在后续 AI 协助编码时始终保持清晰掌控，建议把下面 4 条固定进后续每个里程碑的协作习惯：

1. **每批开工前：先对齐“一页纸契约”，再写第一行代码**
   - 遇到新增对外 Props、新状态、或跨包改动时，先用 `/grill-me` 或让 AI 写清三件事：**新增/改动了哪些公开 API、状态放在哪一层（`core` / Context / 本地状态）、会新增哪些第三方依赖**。你拍板后再动代码。
2. **评审代码时：抓大放小，只重点盯 3 类文件**
   - 不必逐行审样式和样板代码，重点只看：① 三个包的入口导出和 `package.json`；② 类型协议与 `store` 状态定义；③ 关键交互的测试用例（看测试测的到底是不是真实用户场景）。
3. **每个里程碑收尾：增加“外部使用方视角”验证**
   - 除了视觉对比页 `#/compare`，在 Playground 或集成测试里以“完全不懂内部源码的外部开发者”视角检查一遍：接这个新功能要写几行代码？有没有要记的隐性前提（比如引入顺序、硬编码路径）？
4. **用自动化守住底线**
   - 保持每次提交前跑通测试、`typecheck` 与 Biome；清完本次 3 个红灯后，把“产物体积/导出检查 + `sideEffects` + 主题隔离单测”一起固化进测试里，防止后续回退。

---

## 六、后续推进顺序

1. **已完成**：4 项打包、样式隔离与类型排序问题已全部修复，并新增 `pnpm run check:treeshake`、主题隔离单测与文件类型排序单测固化守门；
2. **登记剩余 5 个黄灯**：按归属顺手纳入 M2 ~ M6 对应批次（不阻塞当前推进）；
3. **开启 M2（选择与键盘导航）**：开工前按第五节四步机制先对齐 M2 设计契约再编码。

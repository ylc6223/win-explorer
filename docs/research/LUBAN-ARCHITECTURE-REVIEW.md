# LUBAN 分支架构审查：问题清单、重构路线图与 AI 开发规范草案（待核对）

这份文档记录了一次针对 `feat/luban-explorer` 分支的只读架构审查，包含三部分：疑似问题清单（第二～五节）、渐进式重构路线图（第六节）和后续 AI 开发规范草案（第七节）。**每一条都还需要逐项核对**，有些可能是审查方和设计意图没对齐造成的误判。核对方式见[第八节](#八核对方式与多方审查记录)，支持多位审查者（例如人工和 Gemini）分别填写结论。本文属于一次性评审归档，不作为进度表勾选。

> **最终定稿已整理至**：[LUBAN-ARCHITECTURE-REVIEW-FINAL.md](./LUBAN-ARCHITECTURE-REVIEW-FINAL.md)（包含 3 处代码核查补充与纠偏、`mutationSeq` 解耦刷新方案、微调后的 5 阶段路线图及 R1～R10 定稿规范）。
>
> 审查基于提交 `d1f8624`（`feat/luban-explorer`，比 `origin/master` 多 26 个提交）。审查只阅读代码与文档，没有安装依赖，也没有运行测试，所以下面的结论都是根据代码推导出来的，没有运行验证。

---

## 一、审查前提（已与需求方确认）

下面两条是需求方明确过的设计前提，后续条目都在这个前提下判断。

### 1. 两个文件管理器包刻意各自维护

`packages/luban-explorer` 按 [LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md) 的约定，从 `packages/file-explorer` 复制了约 30 个文件，之后两边独立开发，当前主要精力在 LUBAN 版。

因此，本文**不把“两个包存在重复代码”本身当作问题**，也不建议抽取公共层。复制后出现的差异，只有在它让 LUBAN 版自身的行为出错时才会列出（例如 [P0-3](#p0-3-错误提示会重复出现宿主无法接管)）。

### 2. 标签是业务层扩展，core 不包含标签概念

文件管理本身没有“标签”。标签是 LUBAN 业务层通过 `LubanExplorerAdapter.tags` 和 `FileItem.meta.tagIds` 赋予的扩展含义，`packages/core` 不应该、也不会知道标签的存在。

本文涉及标签的条目（P0-1、P0-2、P1-2）**都不是建议把标签放进 core**。它们讨论的是扩展层和 core 衔接的地方：

- 标签模式开启后，列表里显示的条目来自 `lubanAdapter.tags.listFilesByTag`（扩展层数据），可以来自任意目录。
- 但全选、Shift 连选、操作后刷新这些动作仍由 core 执行，而 core 只认识“当前目录已加载的条目”。
- 于是“屏幕上显示的条目”和“core 认为当前可操作的条目”可能是两份不同的列表。问题出在这两份列表之间缺少衔接，而不是 core 缺少标签功能。

下面的修复方向都把衔接逻辑放在 `packages/luban-explorer` 里，core 保持不变。

### 3. 用一个例子理解“两张清单”

界面里其实有两张文件清单：

- **清单 A：屏幕上显示的条目**。列表、状态栏、预览面板画出来的就是它。
- **清单 B：core 记录的当前目录条目**。全选、Shift 连选、删除等操作由 core 按这张清单执行。

平时浏览目录时，两张清单内容相同，所以不会出问题。点击标签后，清单 A 换成了标签结果，但 core 的当前目录没有变，清单 B 还是原来那份。

以 Playground 的模拟数据（`apps/playground/src/data/lubanMockData.ts`）为例，当前目录是 `/`：

```text
/  （当前目录）
├── 项目文档/
├── 三维模型/          ← 紧急
│   └── 主楼结构.glb   ← 紧急（在子目录里）
├── disk-z/
├── 主场景渲染图.png    ← 紧急
├── 厂区总平面图.png
├── 进度周报.docx
└── BIM 审查清单.xlsx
```

1. 在侧栏点击“紧急”标签，`listFilesByTag("urgent")` 返回 3 个条目，屏幕上只显示它们：

   | 清单 A（屏幕上） | 清单 B（core 的当前目录 `/`） |
   | :--- | :--- |
   | 三维模型 | 项目文档 |
   | 主场景渲染图.png | 三维模型 |
   | 三维模型/主楼结构.glb | disk-z |
   | | 主场景渲染图.png |
   | | 厂区总平面图.png |
   | | 进度周报.docx |
   | | BIM 审查清单.xlsx |

2. 按 Ctrl+A。用户期望选中屏幕上的 3 个条目，但 core 按清单 B 选中了 `/` 下的 7 个：屏幕上的“主楼结构.glb”没被选中，屏幕外的“项目文档”“disk-z”等 5 个反而被选中了。
3. 按 Delete。删除命令作用在这 7 个选中条目上，唯一的拦截是确认弹窗里的文件名列表。
4. Shift 连选同理：先点“三维模型”，再按住 Shift 点“主楼结构.glb”，core 在清单 B 里找不到后者，算不出范围，结果只选中了一个。
5. 删除“主场景渲染图.png”后，core 刷新的是清单 B；清单 A 是 `ExplorerViewContext` 里单独保存的数据，没人通知它更新，被删的文件还留在屏幕上（即 [P0-2](#p0-2-标签模式下做完文件操作标签结果和侧栏计数不刷新)）。

所以要修的是：**标签模式下，让全选、连选和操作后的刷新都改用清单 A**。这件事完全在 LUBAN 层完成，core 不需要知道标签。

> 上面的步骤是根据代码推导出来的，还没有在浏览器里实际操作验证。

---

## 二、问题总览

| 编号 | 级别 | 问题 | 核对结论 |
| :--- | :--- | :--- | :--- |
| P0-1 | P0 | 标签模式下全选、连选作用在当前目录，而不是屏幕上显示的条目 | 确认问题（标签视图需支持全选与批量删除；补齐键盘连选与选区汇总） |
| P0-2 | P0 | 标签模式下做完文件操作，标签结果和侧栏计数不刷新 | 确认问题（采用通用 `mutationSeq` 变更信号解耦刷新） |
| P0-3 | P0 | 错误提示会重复出现，宿主无法接管 | 确认问题（`list`/`rename`/`tagFilter`/`render` 去重 + 补宿主 `onError`） |
| P1-1 | P1 | 标签模式的刷新、上一级等逻辑分散在多个组件里手写 | 确认问题 |
| P1-2 | P1 | `ExplorerViewContext` 承担了过多职责 | 确认问题 |
| P1-3 | P1 | `FileItem.meta` 靠 `as` 强转读取，P2 写入元数据缺少统一流程 | 确认问题（封装 `getLubanMeta()` + `invalidate` + `mutationSeq`，暂不改 core） |
| P1-4 | P1 | `@win-explorer/ui/luban` 子路径没有打包体积检查 | 确认问题 |
| P1-5 | P1 | LUBAN 版没有端到端测试 | 确认问题 |
| P2-1 | P2 | 磁盘和标签列表加载失败时错误被静默吞掉 | 确认问题（经 `reportError` 弹轻提示，侧栏分组保持隐藏或空态） |
| P2-2 | P2 | `FinderProvider` 的 `selectionMode` 参数上层从来不会传 | 确认问题（删除闲置参数） |
| P2-3 | P2 | `ExplorerOperationsContext` 中有过时注释 | 确认问题 |
| P2-4 | P2 | P3 才实现的协议类型已经对外导出 | 确认问题（保留导出，标注 `@experimental`） |
| P2-5 | P2 | 预览服务启动函数在脚本和 e2e 中写了 5 份 | 确认问题 |
| P2-6 | P2 | 列表空白区点击有 15 处相同的 `biome-ignore` | 设计如此（实际仅 10 处，静态检查无法靠抽 Hook 消除） |

---

## 三、P0：可能导致误操作或数据显示错误

### P0-1 标签模式下全选、连选作用在当前目录，而不是屏幕上显示的条目

**涉及位置**

- `packages/luban-explorer/src/context/ExplorerViewContext.tsx`：`tagFilterState`（第 193～270 行）
- `packages/luban-explorer/src/components/content/ExplorerContent.tsx`：`items` 的计算（第 70～76 行）
- `packages/luban-explorer/src/components/content/selectionHelpers.ts`：`handleItemSelectionClick`
- `packages/luban-explorer/src/commands/useCommandTable.ts`：`selectAll: passthroughAction(runtime, "selectAll")`
- 被调用的 core 动作：`packages/core/src/core/store/selection.ts` 中的 `selectAll`、`selectRange`

**发生了什么**

1. 用户点击侧栏某个标签后，`ExplorerContent` 显示的是 `tagFilterState.items`。Playground 的 `listFilesByTag`（`apps/playground/src/data/lubanMockData.ts`）会递归收集全盘文件，所以这些条目可能来自各个目录。
2. 用户按 Ctrl+A。快捷键经过命令表交给 core 的 `selectAll()`，core 按 `createVisibleItemsSelector` 计算，选中的是 `currentPath` 下已加载的条目，而这些条目此时并不在屏幕上。
3. 用户接着按 Delete，`createDeleteCommand` 会对这些看不见的条目执行删除，唯一的拦截是确认弹窗里列出的文件名。
4. Shift 点选同理：`handleItemSelectionClick` 调用 `store.selectRange`，目标不在当前目录时 core 会退回成只选中单个条目，连选失效。

> **提示**：分栏视图的 `handleColumnItemClick`（`ColumnsView.tsx`）已经按传入的列条目自己计算连选范围，说明扩展层自己处理选区是可行的，问题只出在标签模式没有这样做。

**对后续开发的影响**

P2 第二、三批的“复制到 / 移动到”和“打标”都会对选中项执行写入操作，如果标签模式下的选区不对，影响范围会进一步扩大。

**核对结论（已确认）**

标签视图**需要支持**全选和批量删除，因此不能用“标签模式下禁用这些操作”来规避，必须让它们作用在屏幕上显示的条目上。

**修复方向（core 不变）**

- 在 LUBAN 命令表里，标签模式下的 `selectAll` 改为调用 core 的 `setSelection`，传入当前显示的全部条目路径；`isEnabled` 也按显示的条目数判断，而不是按当前目录。
- `handleItemSelectionClick` 增加一个按显示顺序计算连选范围的参数，Shift 连选在标签模式下按清单 A 计算，做法与分栏视图的 `handleColumnItemClick` 一致。
- 批量删除沿用现有 `createDeleteCommand`：选区正确后，`actionTargets` 取到的就是屏幕上选中的条目；删除完成后按 [P0-2](#p0-2-标签模式下做完文件操作标签结果和侧栏计数不刷新) 的方式刷新标签结果。
- 进一步：见 [P1-1](#p1-1-标签模式的刷新上一级等逻辑分散在多个组件里手写)，在 LUBAN 层用一个 Hook 统一提供“当前显示的条目”，全选、连选、键盘导航都从这里读取。

**验收标准**

- 标签模式下按 Ctrl+A，选中的条目与屏幕上显示的条目完全一致（包括来自子目录或其他目录的条目），不会选中屏幕外的条目。
- 标签模式下 Shift 连选按屏幕上的显示顺序生效，跨目录的条目也能连选。
- 标签模式下全选后按 Delete，确认弹窗只列出屏幕上的条目；删除完成后，被删条目从标签结果中消失。
- 普通目录浏览、搜索模式下的全选和连选行为不变。

### P0-2 标签模式下做完文件操作，标签结果和侧栏计数不刷新

**涉及位置**

- `ExplorerViewContext.tsx`：`rawTagFilter` 只在 `activeTagId` 或 `tagRefreshSeq` 变化时重新请求；`tags` 只在挂载时调用一次 `tagsApi.list()`（第 174～191 行）
- `useCommandTable.ts`：没有命令在执行后调用 `refreshActiveTag`
- `context/FinderStoreContext.tsx`：创建 store 时没有使用 core 提供的 `onOperation` 回调

**发生了什么**

在标签视图里删除或重命名一个文件后，core 只会把 `dirname(source)` 这个目录标记为过期。标签结果是 `ExplorerViewContext` 里的组件状态，不会跟着变，所以被删掉的文件还留在列表里；侧栏的标签计数也一直是首次加载时的数字。

**对后续开发的影响**

P2-4 验收要求“保存后侧边栏标签名称、颜色、计数及当前筛选结果同步更新”。按现在的结构，每个写操作都要记得手动刷新，很容易漏掉。

**修复方向（core 不变）**

core 的 `createFinderStore` 已经支持 `onOperation` 回调，这是一个和标签无关的通用通知。可以在 LUBAN 的 `FinderStoreProvider` 里接上它，每次操作完成后让一个版本号加一，标签结果和标签列表都依赖这个版本号重新请求。

**需要核对的点**：标签计数是否由宿主后端主动推送？如果是，刷新的触发方式可能要换成订阅。

### P0-3 错误提示会重复出现，宿主无法接管

**涉及位置**

- `packages/luban-explorer/src/errors/ExplorerErrorContext.tsx`
- 对照：`packages/file-explorer/src/errors/ExplorerErrorContext.tsx` 中的 `INLINE_OPERATIONS` 与 `onError`
- `packages/luban-explorer/src/types/explorer.ts`：`LubanFileExplorerProps` 没有 `onError`

> 这一条不是因为“两边代码不一样”才列出，而是 LUBAN 版自身的表现有问题。

**发生了什么**

- **目录加载失败**：core 在 `cache.ts` 第 197 行通过 `onError` 报告错误，LUBAN 的 `reportError` 会弹出一条错误轻提示；同时 `ExplorerContent` 在内容区显示“重试”。同一个错误出现在两个地方。
- **重命名时适配器报错**（如后端返回同名或无权限）：core 的 `single → executeOperation` 会先通过 `onError` 弹出轻提示，然后 `InlineRenameInput` 输入框下方又显示一次。
- 嵌入 LUBAN 的宿主没有 `onError` 可用，无法自己处理错误或关掉内置提示。

**修复方向**

在 LUBAN 版里加上“已在界面内显示的操作不再弹提示”的名单（至少包含 `list`、`rename`），并在 `LubanFileExplorerProps` 中增加 `onError`。

**需要核对的点**：LUBAN 产品稿里，目录加载失败时是否本来就要求同时弹提示和显示重试？宿主是否需要接管错误？

---

## 四、P1：会降低后续开发效率

### P1-1 标签模式的刷新、上一级等逻辑分散在多个组件里手写

**涉及位置**

| 文件 | 写法 |
| :--- | :--- |
| `components/navigation/NavigationBar.tsx` | `handleRefresh` 判断 `activeTagId` 后直接调用 `storeApi.getState().refresh()`；`handleUp`、后退、前进也直接调用 store |
| `components/command-bar/CommandBar.tsx` | `handleRefresh` 判断 `activeTagId` 后调用 `refresh.run()` |
| `components/content/ExplorerContextMenu.tsx` | 刷新菜单项里判断 `activeTagId`（约第 207 行） |
| `components/content/ExplorerContent.tsx` | `handleRetry`、`handleActivateItem` 各自判断标签模式 |

**问题**

- 同一段“标签模式就刷新标签，否则刷新目录”的判断写了好几遍，而且有的经过命令表、有的直接调用 store。`commands/README.md` 里写的“执行流程只有一份”在这里没有做到。
- 快捷键表 `SHORTCUT_COMMANDS`（`hooks/useExplorerKeyboard.ts`）里没有刷新，所以标签模式下按 F5 不会刷新标签结果。
- 第 1～4 处各自读取“当前显示哪些条目”，状态栏、预览面板、键盘 Hook 也各自读取一遍（见 `StatusBar.tsx`、`PreviewPane.tsx` 第 58～67 行）。

**修复方向（全部在 LUBAN 层）**

- 在 LUBAN 命令表里把 `refresh`、`up`、`back`、`forward` 改成能识别标签模式的命令，组件只调用命令。
- 新增一个 LUBAN 层的 Hook（例如 `useDisplayedItems()`），统一合并“目录 / 搜索 / 标签筛选”三种来源，列表、状态栏、预览面板、键盘和选区都从这里读取。

### P1-2 `ExplorerViewContext` 承担了过多职责

**涉及位置**：`packages/luban-explorer/src/context/ExplorerViewContext.tsx`（335 行，返回 20 个字段）

**问题**

这一个 Context 同时管理了五件事：视图模式、侧栏和预览面板开关、隐藏文件开关（转给 core）、磁盘列表请求、标签列表与标签筛选请求。返回值里任何一个字段变化，所有调用 `useLubanView()` 的组件都会重新渲染。例如标签请求进入加载状态时，`CommandBar`、`SidebarNav`、`AddressBar`、`ColumnsView` 都会跟着重新渲染。

**对后续开发的影响**

P2-4 的标签增删改、P2-5 的权限、P3 的传输列表都会继续往这里加异步数据。

**修复方向**

按内容拆成几个 Provider（视图与面板开关、磁盘、标签），组件按需读取；`useLubanView` 可以先保留成组合几个 Hook 的兼容写法，逐步迁移。

### P1-3 `FileItem.meta` 靠 `as` 强转读取，P2 写入元数据缺少统一流程

**涉及位置**

- `meta as LubanFileMeta` 出现在 `context/FinderStoreContext.tsx` 第 44 行、`context/ExplorerViewContext.tsx` 第 263 行、`components/preview-pane/PreviewPane.tsx` 第 26 行，以及 Playground 模拟数据中
- core 的 store 只提供 `invalidate(paths)` 和 `loadDirectory`，没有修改单个条目元数据的方法

**问题**

P2 的打标（`tags.assign`）、只读与隐藏属性（`permissions.updateAttributes`）都会改变条目的元数据。目前没有约定写入后怎么让列表更新，各个弹窗很可能各自在组件里再保存一份覆盖数据，形成新的需要同步的状态。强转散落在多处，以后修改字段名时类型检查也帮不上忙。

**修复方向**

- 在 `packages/luban-explorer/src/types/meta.ts` 增加一个读取函数（例如 `getLubanMeta(item)`），所有读取都经过它。
- 写入流程先统一为“调用扩展适配器 → 对受影响目录调用 core 的 `invalidate`”，这样 core 无需改动。
- 只有在确实需要局部更新时，才考虑按 [CORE-UPSTREAM-DIFF.md](../specs/CORE-UPSTREAM-DIFF.md) 的流程给 core 加一个与业务无关的通用条目更新方法；这一点需要单独确认。

### P1-4 `@win-explorer/ui/luban` 子路径没有打包体积检查

**涉及位置**

- `packages/ui/src/components/luban/` 中的 `LubanDialog`、`LubanContextMenu`、`LubanDropdownMenu`、`LubanTooltip` 直接 `import` 了 `radix-ui`（Win11 层的 `WinDialog` 等也这样做，本身不算违规）
- `scripts/check-ui-treeshake.mjs` 只检查 Win11 场景，只有 `WIN11_BASE_COMPONENTS` 白名单
- `AGENTS.md` 只规定了 Win11 封装层新组合基础组件时要同步登记，没有 LUBAN 层的对应规则

**问题**

如果以后 LUBAN 控件误引了 shadcn 全量入口或较重的依赖，CI 不会发现。

**修复方向**

给 `check-ui-treeshake.mjs` 增加“只引入 `@win-explorer/ui/luban`”的场景和 LUBAN 白名单，并在 `AGENTS.md` 中补一条对称的登记规则。

### P1-5 LUBAN 版没有端到端测试

**涉及位置**

- 根目录 `package.json` 的 `test:e2e` 只运行 `e2e/m2-selection.mjs`、`e2e/m3-operations.mjs`、`e2e/m4-navigation.mjs`
- `.github/workflows/ci.yml` 的 `e2e` 任务不覆盖任何 `#/luban-*` 页面

**问题**

`useMarqueeSelection` 的框选、`ColumnsView` 的横向自动滚动都依赖 `getBoundingClientRect`、`scrollIntoView`，在 jsdom 里基本不起作用（源码注释也提到 jsdom 中尺寸可能为 0）。现有 21 条 LUBAN 单元测试覆盖不到这些行为；`scripts/measure/luban-visual-audit.mts` 只比对截图，不检查交互结果。

**修复方向**

新增 `e2e/luban-*.mjs`，先覆盖框选、分栏视图横向滚动、标签模式全选三条主流程，并加入 `test:e2e`。

---

## 五、P2：低风险的顺手清理

| 编号 | 位置 | 问题 | 建议 |
| :--- | :--- | :--- | :--- |
| P2-1 | `context/ExplorerViewContext.tsx` 第 166、185 行 | `drives.list()`、`tags.list()` 失败时只执行 `setX([])`，用户只看到侧栏分组消失，不知道出错了 | 改为经过 `reportError`，并在 `errors/messages.ts` 增加对应文案 |
| P2-2 | `context/FinderProvider.tsx` | `selectionMode` 参数在 `LubanFileExplorerProps` 中不存在，上层不会传入 | 删除，或补到对外 Props |
| P2-3 | `context/ExplorerOperationsContext.tsx` 第 44 行 | 注释“弹窗 UI 在第四批接入”已经过时 | 删除这句 |
| P2-4 | `types/adapter.ts`、`src/index.ts` | P3 的 `transfers`、`archive`、`share` 协议还没实现就已对外导出，将来修改签名会变成不兼容的变更 | 标注 `@experimental`，或等 P3 开工再导出 |
| P2-5 | `scripts/measure/visual-audit.mts`、`scripts/measure/luban-visual-audit.mts`、`e2e/m2-selection.mjs`、`e2e/m3-operations.mjs`、`e2e/m4-navigation.mjs` | 启动预览服务的 `ensurePreviewServer` 写了 5 份 | 抽到 `scripts/lib/` 下共用 |
| P2-6 | `packages/luban-explorer/src/components/` | 列表空白区点击处理有 15 处 `biome-ignore lint/a11y/useKeyWithClickEvents`，属于同一种写法 | 抽一个空白区点击的 Hook，一次去掉这些忽略注释 |

---

## 六、渐进式重构路线图（草案，待核对）

路线图把上面的问题拆成 5 个可以单独交给 AI 执行、单独验收的阶段。它有两个前提：

- **遵守第一节的两条设计前提**：不合并两个文件管理器包的代码，也不往 core 里加标签。所有改动都在 `packages/luban-explorer`、`packages/ui/src/components/luban/`、`scripts/` 和 `e2e/` 中完成，`packages/core` 与 `packages/file-explorer` 保持不变。
- **阶段跟着问题走**：每个阶段都标明对应哪几条问题。某条问题核对后被判为“设计如此”，对应阶段里的相关部分就删掉；一个阶段的问题全部被否决，这个阶段就整个取消。

> **注意**：这份路线图写于第一节两条前提确认之前，之后已按前提修订：删掉了“把复制的文件合并到共享包”的阶段。如果核对时发现其他地方仍和前提冲突，以前提为准。

每个阶段完成后，都要通过 `pnpm build && pnpm typecheck && pnpm test && pnpm check:treeshake && pnpm exec biome check packages apps`。

### 阶段总览

| 阶段 | 对应问题 | 目标 | 建议时机 | 审查结论 |
| :--- | :--- | :--- | :--- | :--- |
| 阶段 1 | P0-1、P0-3 | 标签模式下的全选和连选改为作用在屏幕上的条目；错误提示不重复，宿主能接管 | 立即 | 确认（提前抽出 `useDisplayedItems()`，见定稿文档） |
| 阶段 2 | P0-2、P1-1 | 用一处统一的数据决定“当前显示哪些条目”；操作后自动刷新标签数据 | 阶段 1 之后 | 确认（改为 `mutationSeq` 解耦 + 命令表收口，见定稿文档） |
| 阶段 3 | P1-2、P1-3 | 拆分 `ExplorerViewContext`；统一读取和写入元数据的方式 | P2 第二批开工前 | 确认 |
| 阶段 4 | P1-4、P1-5 | 补齐 LUBAN 的打包体积检查和端到端测试 | 可以和 P2 开发同时进行 | 确认 |
| 阶段 5 | P2-1 ～ P2-5 | 顺手清理 | 随时，可以拆开做 | 确认（剔除 P2-6） |

### 阶段 1：修复标签模式选区与错误提示（P0-1、P0-3）

**目标**

- 标签模式下，Ctrl+A 和 Shift 连选都作用在屏幕上显示的条目上。
- LUBAN 的错误提示不再重复出现，宿主可以通过 `onError` 接管。

**改动范围**（只改 `packages/luban-explorer`）

- `commands/useCommandTable.ts`：标签模式下的 `selectAll` 改为调用 core 的 `setSelection`，传入屏幕上显示的全部条目路径，`isEnabled` 也按显示的条目数判断。
- `components/content/selectionHelpers.ts`：`handleItemSelectionClick` 增加一个可选参数，传入显示顺序，Shift 连选按这个顺序计算范围。做法和 `ColumnsView.tsx` 里的 `handleColumnItemClick` 一样。
- `errors/ExplorerErrorContext.tsx`：增加一个“已在界面内显示的操作”名单（至少包含 `list`、`rename`），名单里的操作不再弹出轻提示。
- `types/explorer.ts`、`LubanFileExplorer.tsx`、`context/FinderProvider.tsx`：增加 `onError`，并一路传给 `ExplorerErrorProvider`。

**验收标准**

- 满足 [P0-1](#p0-1-标签模式下全选连选作用在当前目录而不是屏幕上显示的条目) 列出的 4 条验收标准。
- 新增测试：目录加载失败时不弹轻提示，只在内容区显示“重试”；改名失败只在输入框下方提示一次。
- 新增测试：宿主的 `onError` 返回 `false` 时，内置提示不出现。
- 现有的 LUBAN 测试全部通过。

### 阶段 2：统一“当前显示的条目”，操作后自动刷新（P0-2、P1-1）

**目标**

- 列表、状态栏、预览面板、键盘导航和选区都从同一个地方读取“当前显示哪些条目”。
- 刷新、上一级、后退、前进都经过命令表，组件里不再各自判断是否在标签模式。
- 文件操作完成后，标签结果和侧栏的标签计数自动更新。

**改动范围**（只改 `packages/luban-explorer`）

- 新增一个 Hook（例如 `hooks/useDisplayedItems.ts`），把“目录 / 搜索 / 标签筛选”三种来源合成一份列表。`ExplorerContent`、`StatusBar`、`PreviewPane`、`ColumnsView` 第一列和 `useExplorerKeyboard` 都改用这个 Hook。
- `commands/useCommandTable.ts`：`refresh`、`up`、`back`、`forward` 改成能识别标签模式的命令。`NavigationBar`、`CommandBar`、`ExplorerContextMenu`、`ExplorerContent` 改成只调用命令。
- `hooks/useExplorerKeyboard.ts`：在 `SHORTCUT_COMMANDS` 里加上刷新。
- `context/FinderStoreContext.tsx`：接上 core 现有的 `onOperation` 回调，每次操作完成后让一个版本号加一。标签结果和标签列表都依赖这个版本号重新请求。

**验收标准**

- 在 `src/components` 中搜索 `activeTagId`，只剩侧栏高亮、地址栏标签面包屑这类只负责显示的用法。
- 在 `src/components` 中搜索 `storeApi.getState().refresh|goBack|goForward`，结果为空。地址栏输入跳转、双击进入目录调用 `navigate` 属于例外，要写进 `commands/README.md` 的例外清单。
- 新增测试：标签模式下删除一个条目后，它从列表中消失，侧栏计数随之更新。
- 新增测试：标签模式下按 F5，标签结果会重新请求。

### 阶段 3：拆分视图上下文，统一元数据读写（P1-2、P1-3）

**目标**

- `ExplorerViewContext` 按内容拆成几个 Provider，标签请求进入加载状态时，不会让无关的组件重新渲染。
- 读取 `FileItem.meta` 都经过同一个函数；P2 写入元数据之前，先定下统一的刷新方式。

**改动范围**（只改 `packages/luban-explorer`）

- 把 `context/ExplorerViewContext.tsx` 拆成三部分：视图与面板开关、磁盘、标签。原来的 `useLubanView` 暂时保留，改成组合这几个新 Hook，组件之后再逐个迁移。
- 在 `types/meta.ts` 中新增 `getLubanMeta(item)`，替换代码中所有 `meta as LubanFileMeta`。
- 在 `LUBAN-EXPLORER-SPEC.md` 中写明 P2 写入元数据的流程：调用扩展适配器 → 对受影响的目录调用 core 的 `invalidate` → 让阶段 2 的版本号加一。

**验收标准**

- 在 `packages/` 中搜索 `meta as LubanFileMeta`，结果为空（Playground 的模拟数据可以除外）。
- 新增测试，或用渲染计数验证：标签请求从加载中变为加载完成时，`CommandBar` 不会重新渲染。
- 现有测试全部通过，对外导出的内容不变。

> **需要单独确认**：如果以后必须只更新列表中的某一个条目，而不刷新整个目录，就要给 core 增加一个与业务无关的条目更新方法。这件事要按 [CORE-UPSTREAM-DIFF.md](../specs/CORE-UPSTREAM-DIFF.md) 的流程另外评估，不放在这个阶段里做。

### 阶段 4：补齐 LUBAN 的自动化检查（P1-4、P1-5）

**目标**

- `@win-explorer/ui/luban` 和 Win11 入口一样有打包体积检查。
- LUBAN 的主要交互在真实浏览器里有端到端测试，并在 CI 中运行。

**改动范围**

- `scripts/check-ui-treeshake.mjs`：增加“只引入 `@win-explorer/ui/luban`”的场景，以及 LUBAN 封装层允许组合的基础组件白名单。
- `AGENTS.md`：补一条和 Win11 对称的规则：LUBAN 封装层组合新的基础组件时，要同时登记 `styles/luban/theme.css` 的 `@source` 和上面的白名单。
- 新增 `e2e/luban-*.mjs`，先覆盖三条主要流程：框选、分栏视图横向自动滚动、标签模式全选。然后把它加入根目录 `package.json` 的 `test:e2e`。

**验收标准**

- 故意在 `packages/ui/src/components/luban/` 中引入白名单之外的依赖时，`pnpm check:treeshake` 会失败。
- CI 的 `e2e` 任务会运行 LUBAN 用例，并且全部通过。

### 阶段 5：顺手清理（P2-1 ～ P2-6）

这些都是低风险的小改动，可以合并到其他阶段一起做，也可以单独提交。每条的具体做法见[第五节](#五p2低风险的顺手清理)。

**验收标准**：每条清理改动都不改变现有测试结果；P2-6 完成后，`src/components` 中的 `biome-ignore lint/a11y/useKeyWithClickEvents` 数量明显减少。

---

## 七、后续 AI 开发规范草案（待核对）

下面这些规则是根据本次审查中反复出现的问题整理的，核对通过后可以写入 `AGENTS.md`，用来约束之后所有 AI 生成的代码。每条规则都标明了它来自哪条问题。如果来源问题被判为“设计如此”，对应的规则也应该删掉或修改。

> **注意**：这份草案已按第一节的两条前提修订，删掉了原稿中“禁止跨包复制逻辑代码”这一条，因为两个包本来就是刻意各自维护的。

| 编号 | 规则 | 来源问题 | 审查结论 |
| :--- | :--- | :--- | :--- |
| R1 | **组件里不能直接调用 store 的导航和写操作**：`packages/luban-explorer/src/components/**` 中不得出现 `storeApi.getState()` 后面紧跟 `refresh`、`goBack`、`goForward`、`deleteItems`、`paste`、`rename`、`move`、`copy`、`createFile`、`createDirectory` 的写法，一律改成 `useExplorerCommand(name).run(ctx)`。确实需要例外的（如地址栏输入跳转），必须写进 `commands/README.md` 的例外清单。 | P1-1 | 采纳 |
| R2 | **“当前显示哪些条目”只能有一个来源**：列表视图、状态栏、预览面板、键盘导航、全选和连选都从同一个 Hook 读取。以后新增任何筛选模式（标签、搜索、收藏等），只能扩展这个 Hook，不能在组件里再写 `if (某某模式)`。 | P0-1、P1-1 | 采纳 |
| R3 | **扩展层的条目要单独处理选区**：显示的条目不在 core 的当前目录中时（例如扩展接口返回的结果），全选和连选必须按屏幕上的显示顺序计算。对这些条目执行写入操作前，要有测试证明操作的目标就是屏幕上选中的条目。 | P0-1 | 采纳 |
| R4 | **错误只有一个出口**：所有异步操作的失败都要经过 `reportError(error, { operation, ... })`，不允许写 `.catch(() => {})` 或 `.catch(() => setX([]))` 这样把错误直接丢掉的代码。新增 `operation` 时，要同时在 `errors/messages.ts` 中补上文案，并决定它是否属于“已在界面内显示、不再弹提示”的操作。 | P0-3、P2-1 | 采纳 |
| R5 | **写入扩展数据后必须触发刷新**：调用 `lubanAdapter` 的任何写入接口（`tags.assign/create/update/remove`、`permissions.*` 等）成功后，都要通过统一的版本号或 core 的 `invalidate` 刷新相关数据，不能在组件里另外保存一份临时覆盖的数据。 | P0-2、P1-3 | 采纳 |
| R6 | **读取扩展元数据要经过有类型的函数**：读取 `FileItem.meta` 只能通过 `getLubanMeta()` 这类函数，业务代码里不写 `item.meta as 某类型`。 | P1-3 | 采纳 |
| R7 | **一个 Context 只管一类内容**：视图与面板、磁盘、标签、传输等分别放在不同的 Context 中，单个 Context 对外提供的字段不超过 10 个。单个组件或 Hook 超过 400 行时，先拆分，再继续加功能。 | P1-2 | 采纳（微调：去掉硬性数字限制，见定稿文档） |
| R8 | **还没实现的协议不对外导出**：`types/` 中不属于当前里程碑的协议（目前是 P3 的 `transfers`、`archive`、`share`），不从包入口导出，或者标注 `@experimental`。修改已经导出的类型，要写进当前里程碑的验收文档。 | P2-4 | 采纳 |
| R9 | **两套风格的 UI 检查保持对称**：在 `packages/ui/src/components/win11/` 或 `components/luban/` 中组合新的基础组件时，都要同时登记对应风格 `theme.css` 的 `@source` 和 `check-ui-treeshake.mjs` 中对应风格的白名单。 | P1-4 | 采纳 |
| R10 | **新增交互功能要有真实浏览器测试**：LUBAN 新增的交互功能，至少要有一条 `e2e/luban-*.mjs` 用例在真实浏览器中覆盖主要流程。依赖尺寸、滚动、焦点的行为，不能只靠 jsdom 单元测试验证。 | P1-5 | 采纳（微调：限定主流程/布局滚动焦点类交互，见定稿文档） |

---

## 八、核对方式与多方审查记录

### 1. 如何填写结论

在第二节的问题总览、第六节的阶段总览和第七节的规则表中，“核对结论”或“审查结论”一栏统一填写以下三种之一：

- **确认问题**（规则表中写“采纳”）：认同这条问题或规则，按路线图推进。
- **设计如此**（规则表中写“不采纳”）：这是有意的设计，并在备注中写明原因。
- **需补充信息**：还判断不了，写明需要补充什么，例如“需要在浏览器中复现”。

### 2. 多位审查者分别记录

如果有多位审查者（例如人工和 Gemini），请不要直接覆盖别人的结论，统一追加到下面的表格中，每条一行，写明审查者。所有审查者都给出结论后，再把最终结论填回对应的表格。

| 条目编号 | 审查者 | 结论 | 理由或补充说明 |
| :--- | :--- | :--- | :--- |
| P0-1 | 需求方 | 确认问题 | 标签视图需要支持全选和批量删除 |
| P0-1（补充项） | Antigravity + 需求方 | 确认问题 | 核查补出 `hooks/useExplorerKeyboard.ts`（第 174、214 行）空格+Shift/方向键+Shift 同样直接调 `store.selectRange`，且 `StatusBar.tsx`（第 22 行 `selectSelectionSummary`）与 `CommandBar.tsx`（第 190～194 行 `primaryAction` 的 `selectSelectedItems`）需一并按当前显示条目计算 |
| P0-2 | Antigravity + 需求方 | 确认问题 | 避免在核心层写死标签/磁盘概念：`FinderStoreProvider` 接 `packages/core/src/core/store/operations.ts`（第 377 行）`onOperation`，操作成功（`result.ok.length > 0`）时递增通用 `mutationSeq`；传了 `lubanAdapter.tags` / `drives` 时对应模块按需监听并重拉 |
| P0-3 | Antigravity + 需求方 | 确认问题 | 补出 `tagFilter` 同样重复报错（`ExplorerContent.tsx` 第 126～135 行与 `ExplorerViewContext.tsx` 第 244～248 行）；`INLINE_OPERATIONS` 需含 `list`/`rename`/`tagFilter`/`render`，并在 `LubanFileExplorerProps` 补齐宿主 `onError` |
| P1-1 | Antigravity + 需求方 | 确认问题 | `NavigationBar.tsx`、`CommandBar.tsx`、`ExplorerContextMenu.tsx`、`ExplorerContent.tsx` 分散判断 `activeTagId` 且 `SHORTCUT_COMMANDS` 缺刷新；同意建 `useDisplayedItems()` 并收进命令表 |
| P1-2 | Antigravity + 需求方 | 确认问题 | `ExplorerViewContext.tsx`（335 行、20 个字段）混放视图/面板、隐藏文件桥接、磁盘、标签；同意按职责与更新频率拆分为独立 Context，保留 `useLubanView` 兼容组合 |
| P1-3 | Antigravity + 需求方 | 确认问题 | 存在 3 处 `meta as LubanFileMeta`（`FinderStoreContext.tsx`、`ExplorerViewContext.tsx`、`PreviewPane.tsx`）；同意封装 `getLubanMeta()`，写入走“调扩展适配器 → core `invalidate` → 递增 `mutationSeq`”，暂不改 core |
| P1-4 | Antigravity + 需求方 | 确认问题 | `scripts/check-ui-treeshake.mjs` 目前仅覆盖 Win11；同意补充 `@win-explorer/ui/luban` 与 `@win-explorer/luban-explorer` 用例、白名单及 `AGENTS.md` 对称规则 |
| P1-5 | Antigravity + 需求方 | 确认问题 | 根目录 `package.json` 的 `test:e2e` 未覆盖 LUBAN 页面；同意新增 `e2e/luban-*.mjs` 覆盖框选、分栏自动滚动、标签全选等主流程 |
| P2-1 | Antigravity + 需求方 | 确认问题 | `ExplorerViewContext.tsx` 第 166、185 行静默吞掉 `drives.list()`/`tags.list()` 错误；改为经 `reportError` 弹轻提示，侧栏分组保持隐藏或空态 |
| P2-2 | Antigravity + 需求方 | 确认问题 | `FinderProvider.tsx` 与 `FinderStoreContext.tsx` 的 `selectionMode` 未在 `LubanFileExplorerProps` 暴露，同意删除闲置参数 |
| P2-3 | Antigravity + 需求方 | 确认问题 | `ExplorerOperationsContext.tsx` 第 44 行“弹窗 UI 在第四批接入”已过时，同意删除 |
| P2-4 | Antigravity + 需求方 | 确认问题 | `types/adapter.ts` 与 `src/index.ts` 已导出 P3 协议类型；保留导出并统一标注 `@experimental` |
| P2-5 | Antigravity + 需求方 | 确认问题 | `ensurePreviewServer` 在 `scripts/measure/` 与 `e2e/` 重复 5 份，同意抽到 `scripts/lib/` 共用 |
| P2-6 | Antigravity + 需求方 | 设计如此 | 实际仅 10 处 `biome-ignore lint/a11y/useKeyWithClickEvents`（列表项 4 处、空白区 5 处、地址栏空白 1 处）；Biome 静态 JSX 检查无法靠抽 Hook 消除，保留现状 |
| 阶段 1～5 | Antigravity + 需求方 | 确认 | 阶段 1 提前抽出 `useDisplayedItems()` 供 P0-1 复用；阶段 2 做命令表收口与 `mutationSeq` 自动刷新；阶段 3～4 按原方案确认；阶段 5 剔除 P2-6 |
| R1～R6、R8、R9 | Antigravity + 需求方 | 采纳 | 按核实后的表述写入定稿文档（R5 对齐 `mutationSeq` 通用信号，R8 明确 `@experimental` 可行） |
| R7、R10 | Antigravity + 需求方 | 采纳（微调） | R7 去掉“10 个字段 / 400 行”硬性数字限制，改按职责与更新频率拆分；R10 限定为涉及真实布局、滚动、焦点或跨组件主流程的交互补 E2E |

> **提示**：交给其他 AI 审查时，建议明确要求它：先读第一节的两条设计前提；每条结论都要给出具体的文件路径和代码依据；只追加记录，不修改已有的结论。

### 3. 核对之后怎么推进

1. 结论为“设计如此”的条目，把原因补进 [LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md)，避免以后再被误判。
2. 确认的问题按第六节的阶段，放进 `docs/plans/` 中当前里程碑的批次里推进；本文只作归档，不在这里勾选进度。
3. 采纳的规则写入 `AGENTS.md`，没采纳的规则在第七节的表格里注明原因。

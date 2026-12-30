# LUBAN 分支架构审查问题清单（待核对）

这份文档记录了一次针对 `feat/luban-explorer` 分支的只读架构审查。它只列出审查时发现的疑似问题，**每一条都还需要你逐项核对**：有些可能是审查方和设计意图没对齐造成的误判，核对后在“核对结论”一栏填写即可。本文属于一次性评审归档，不作为进度表勾选。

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
| P0-1 | P0 | 标签模式下全选、连选作用在当前目录，而不是屏幕上显示的条目 | 确认问题（标签视图需要支持全选与批量删除） |
| P0-2 | P0 | 标签模式下做完文件操作，标签结果和侧栏计数不刷新 | 待核对 |
| P0-3 | P0 | 错误提示会重复出现，宿主无法接管 | 待核对 |
| P1-1 | P1 | 标签模式的刷新、上一级等逻辑分散在多个组件里手写 | 待核对 |
| P1-2 | P1 | `ExplorerViewContext` 承担了过多职责 | 待核对 |
| P1-3 | P1 | `FileItem.meta` 靠 `as` 强转读取，P2 写入元数据缺少统一流程 | 待核对 |
| P1-4 | P1 | `@win-explorer/ui/luban` 子路径没有打包体积检查 | 待核对 |
| P1-5 | P1 | LUBAN 版没有端到端测试 | 待核对 |
| P2-1 | P2 | 磁盘和标签列表加载失败时错误被静默吞掉 | 待核对 |
| P2-2 | P2 | `FinderProvider` 的 `selectionMode` 参数上层从来不会传 | 待核对 |
| P2-3 | P2 | `ExplorerOperationsContext` 中有过时注释 | 待核对 |
| P2-4 | P2 | P3 才实现的协议类型已经对外导出 | 待核对 |
| P2-5 | P2 | 预览服务启动函数在脚本和 e2e 中写了 5 份 | 待核对 |
| P2-6 | P2 | 列表空白区点击有 15 处相同的 `biome-ignore` | 待核对 |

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

## 六、核对后的处理方式

1. 核对时在第二节总览表的“核对结论”一栏填写：**确认问题** / **设计如此** / **需补充信息**。
2. 结论为“设计如此”的条目，建议把原因补到 [LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md)，避免以后被重复误判。
3. 确认的问题，按里程碑流程放进 `docs/plans/` 当前里程碑的批次里推进；本文只作归档，不在这里勾选进度。

# LUBAN 分支架构审查定稿：问题结论、重构路线图与 AI 开发规范

本文汇总了对 `feat/luban-explorer` 分支架构审查的最终确认结果。我们对照当前源码逐条核实了 [LUBAN-ARCHITECTURE-REVIEW.md](./LUBAN-ARCHITECTURE-REVIEW.md) 中的 14 个疑似问题、5 个重构阶段和 10 条规范草案，并结合需求方确认后的产品边界，整理出这份定稿文档。

> 核对基准：原审查文档基于提交 `d1f8624`，本次核查与确认基于 `89f992a`（`feat/luban-explorer`）。本文属于一次性评审归档，后续动手修改时请在 `docs/plans/` 中跟踪进度，不要在本文打钩。本次只完成文档定稿，尚未修改任何源码、`AGENTS.md` 或规范文件。

---

## 一、设计前提与解耦原则

后续所有结论、重构阶段和开发规范，都建立在以下两条前提之上：

### 1. 两个文件管理器包刻意各自维护

`packages/luban-explorer` 按 [LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md) 的约定，从 `packages/file-explorer` 复制基础交互代码后独立演进。本文不把“两边存在相似代码”当作问题，也不建议抽取公共中间层。

### 2. 标签与磁盘空间是可选的业务扩展

文件管理本身不自带“标签”和“磁盘空间”概念：

- `packages/core` 不包含、也不感知标签或磁盘信息。
- `FinderStoreProvider` 同样不能预先假设界面里一定存在标签栏或磁盘卡片。
- 当宿主传入 `lubanAdapter.tags` 或 `lubanAdapter.drives` 时，对应模块才按需启用和响应通用变更信号；没有传入时，不会发出多余请求，也不会影响基础文件浏览。

---

## 二、本次代码核查发现的 3 处补充与纠偏

对照当前源码检查后，我们在原审查文档之外发现了两处漏掉的联动点，并纠正了一处误判。

### 1. P0-1 补充：键盘连选和选区汇总也依赖“当前显示的条目”

原文档指出了命令表 `selectAll` 和鼠标点选 `handleItemSelectionClick` 会误用当前目录条目，实际还有两处同源问题需要一起修：

- **键盘连选**：`packages/luban-explorer/src/hooks/useExplorerKeyboard.ts` 第 174 行（空格 + Shift）和第 214 行（方向键 + Shift）同样直接调用了 `store.selectRange(...)`。标签模式下如果不改这里，用键盘按 Shift 连选依然算不出正确范围。
- **选区汇总与主按钮回调**：`packages/luban-explorer/src/components/status-bar/StatusBar.tsx` 第 22 行调用了 core 的 `selectSelectionSummary`，`packages/luban-explorer/src/components/command-bar/CommandBar.tsx` 第 190～194 行的 `primaryAction` 调用了 core 的 `selectSelectedItems`。标签筛选返回的子目录文件如果尚未加载进目录缓存，状态栏总大小和主按钮拿到的 `selectedItems` 会缺项。

### 2. P0-3 补充：标签筛选失败（`tagFilter`）也会重复报错

原文档只列出了 `list` 和 `rename` 两个重复报错的操作。核对代码后发现，`tagFilter` 也存在同样的问题：

- `packages/luban-explorer/src/components/content/ExplorerContent.tsx` 第 126～135 行已经在内容区显示了“加载标签文件失败 + 重试”按钮；
- 同时 `packages/luban-explorer/src/context/ExplorerViewContext.tsx` 第 244～248 行又调用了 `reportError`，额外弹出一条红色轻提示。

因此 `INLINE_OPERATIONS` 名单需要把 `tagFilter` 和 `render` 一并纳入。

### 3. P2-6 纠偏：判为“设计如此”，不作改动

原文档认为列表空白区点击有 15 处相同的 `biome-ignore lint/a11y/useKeyWithClickEvents`，建议抽成 Hook 去掉注释。经核实：

- `packages/luban-explorer/src/components/` 下实际共有 **10 处**该忽略注释（不是 15 处），分别分布在列表项点击（4 处）、空白区点击（5 处）和地址栏空白点击（1 处）。
- Biome 的 `useKeyWithClickEvents` 是静态 JSX 检查，只要在 `<div>` 或 `<li>` 上绑定了 `onClick` 就会提示，**抽成 Hook 并不能消除这些注释**。
- 这些区域的键盘操作已经统一由外层容器承接，保留带原因说明的忽略注释是合理现状。

---

## 三、问题清单最终定论（P0-1 ～ P2-6）

### 总览表

| 编号 | 级别 | 问题 | 最终结论 | 核心决策 |
| :--- | :--- | :--- | :--- | :--- |
| P0-1 | P0 | 标签模式下全选、连选作用在当前目录，而不是屏幕上显示的条目 | 确认问题 | 先建 `useDisplayedItems()`，一并修复鼠标/键盘连选、全选、状态栏与主按钮选区 |
| P0-2 | P0 | 标签模式下做完文件操作，标签结果和侧栏计数不刷新 | 确认问题 | 用通用 `mutationSeq` 变更信号解耦；有 `tags` 或 `drives` 时各自按需监听刷新 |
| P0-3 | P0 | 错误提示会重复出现，宿主无法接管 | 确认问题 | `list` / `rename` / `tagFilter` / `render` 不再弹轻提示；补齐宿主 `onError` |
| P1-1 | P1 | 标签模式的刷新、上一级等逻辑分散在多个组件里手写 | 确认问题 | 统一用 `useDisplayedItems()` 提供显示条目；导航动作统一经命令表调用，补上 F5 |
| P1-2 | P1 | `ExplorerViewContext` 承担了过多职责 | 确认问题 | 按职责和更新频率拆成独立 Provider，暂时保留 `useLubanView` 兼容写法 |
| P1-3 | P1 | `FileItem.meta` 靠 `as` 强转读取，P2 写入元数据缺少统一流程 | 确认问题 | 新增 `getLubanMeta(item)`；写入后统一走 `invalidate` + 递增 `mutationSeq`，暂不改 core |
| P1-4 | P1 | `@win-explorer/ui/luban` 子路径没有打包体积检查 | 确认问题 | 在 `check-ui-treeshake.mjs` 补齐 LUBAN 检查用例和白名单，并在 `AGENTS.md` 补对称规则 |
| P1-5 | P1 | LUBAN 版没有端到端测试 | 确认问题 | 新增 `e2e/luban-*.mjs` 覆盖主流程并接入 `test:e2e` 与 CI |
| P2-1 | P2 | 磁盘和标签列表加载失败时错误被静默吞掉 | 确认问题 | 改为经过 `reportError` 弹轻提示，侧栏对应分组保持隐藏或空态 |
| P2-2 | P2 | `FinderProvider` 的 `selectionMode` 参数上层从来不会传 | 暂保留 | 需求方确认保留 `selectionMode` 以便后续扩展 |
| P2-3 | P2 | `ExplorerOperationsContext` 中有过时注释 | 确认问题 | 删除第 44 行“弹窗 UI 在第四批接入” |
| P2-4 | P2 | P3 才实现的协议类型已经对外导出 | 确认问题 | 保留导出，统一标注 `@experimental` 注明为 P3 预览协议 |
| P2-5 | P2 | 预览服务启动函数在脚本和 e2e 中写了 5 份 | 确认问题 | 抽取 `ensurePreviewServer` 到 `scripts/lib/` 共用 |
| P2-6 | P2 | 列表空白区点击有相同的 `biome-ignore` 注释 | 设计如此 | 实际仅 10 处，静态规则无法靠抽 Hook 消除，保留现状 |

### P0 逐项说明

#### P0-1：标签模式下全选、连选作用在当前目录（确认问题）

- **代码依据**：`commands/useCommandTable.ts`、`components/content/selectionHelpers.ts`、`hooks/useExplorerKeyboard.ts`（第 174、214 行）、`components/status-bar/StatusBar.tsx`（第 22 行）、`components/command-bar/CommandBar.tsx`（第 190～194 行）。
- **为什么会出错**：点击标签后，屏幕上显示的条目来自 `lubanAdapter.tags.listFilesByTag`，但全选、连选和选区汇总仍按 core 记录的当前目录条目计算，两份列表对不上。
- **拍板方案**：
  - 标签视图必须支持全选和批量删除，不能通过禁用操作规避。
  - 在阶段 1 先抽出统一的 `useDisplayedItems()`，再让全选（`setSelection`）、鼠标/键盘 Shift 连选、状态栏大小统计和 `primaryAction` 的 `selectedItems` 全部围绕屏幕上的这份显示条目计算。
  - 批量删除沿用现有 `createDeleteCommand`，选区正确后删除目标自然就是屏幕上选中的条目。

#### P0-2：操作成功后，扩展区块数据不会跟着刷新（确认问题）

- **代码依据**：`context/ExplorerViewContext.tsx`（第 157～250 行）、`context/FinderStoreContext.tsx`、`packages/core/src/core/store/operations.ts`（第 377 行 `onOperation`）。
- **为什么不用直接调用标签接口**：如果把“文件改动后调用 `tags.list()`”写死在 `FinderStoreProvider` 里，核心层就被业务扩展绑住了。将来某个页面不带标签栏或磁盘栏时，代码里依然留着多余的假设。
- **拍板方案（通用变更信号解耦）**：

```mermaid
flowchart LR
  Store["core store<br/>onOperation 回调"] -->|"result.ok.length > 0"| Seq["FinderStoreProvider<br/>递增 mutationSeq"]
  Seq -.->|"仅在传入 tags 时订阅"| Tags["标签模块<br/>重拉 tags.list 与当前标签结果"]
  Seq -.->|"仅在传入 drives 时订阅"| Drives["磁盘模块<br/>重拉 drives.list"]
  Seq -.->|"未来新扩展按需订阅"| Future["其他可选扩展区块"]
```

- `FinderStoreProvider` 只负责接上 core 的 `onOperation`：只要有文件增删改成功（`result.ok.length > 0`），就把通用的变更版本号 `mutationSeq` 加 1。它完全不知道标签和磁盘是什么。
- 宿主传了 `lubanAdapter.tags` 时，标签模块才监听 `mutationSeq` 重拉标签列表与当前激活的标签结果；传了 `lubanAdapter.drives` 时，磁盘模块同样监听重拉 `drives.list()`。
- **说明**：数据本身仍然由后端决定，前端只是在文件操作成功后按需再查一次最新结果；即使未来后端改成推送更新，也可以平滑切换。

#### P0-3：错误提示重复出现，宿主无法接管（确认问题）

- **代码依据**：`packages/luban-explorer/src/errors/ExplorerErrorContext.tsx`、`packages/luban-explorer/src/types/explorer.ts`、`ExplorerContent.tsx`（第 126～135 行）、`ExplorerViewContext.tsx`（第 244～248 行）；对照 `packages/file-explorer/src/errors/ExplorerErrorContext.tsx`。
- **拍板方案**：
  - 增加 `INLINE_OPERATIONS` 名单，包含 **`list`、`rename`、`tagFilter`、`render`**。这些操作已经在界面原位提示或有重试入口，不再额外弹出轻提示。
  - 在 `LubanFileExplorerProps` 和 `FinderProvider` 补齐可选回调 `onError`：组件出错时先交给宿主回调，如果宿主返回 `false`，就不再显示内置轻提示（与 Win11 版保持一致）。

### P1 逐项说明

- **P1-1（确认问题）**：新增 `useDisplayedItems()` 统一合并“目录 / 搜索 / 标签筛选”三种来源。`refresh`、`up`、`back`、`forward` 全部收进命令表并能识别标签模式，`NavigationBar`、`CommandBar`、`ExplorerContextMenu`、`ExplorerContent` 改成只调用命令。同时在 `useExplorerKeyboard.ts` 的 `SHORTCUT_COMMANDS` 补上 `refresh`（F5）。
- **P1-2（确认问题）**：`ExplorerViewContext.tsx`（335 行、返回 20 个字段）目前混放了视图开关、面板开关、隐藏文件桥接、磁盘请求、标签请求五类状态。后续按职责与更新频率拆分成独立的 Provider（视图与面板、磁盘、标签），避免标签加载状态变动时无关组件跟着重新渲染。迁移期保留 `useLubanView` 作为组合旧接口的兼容 Hook。
- **P1-3（确认问题）**：在 `packages/luban-explorer/src/types/meta.ts` 新增带类型的读取函数 `getLubanMeta(item)`，替换业务代码里的 `meta as LubanFileMeta`。P2 的打标、只读/隐藏属性等写入操作统一走：**调用扩展适配器 → 对受影响目录调用 core 的 `invalidate` → 递增 `mutationSeq`**，暂不修改 `packages/core`。如果未来确实出现需要单条局部更新而不刷新整个目录的场景，再按 [CORE-UPSTREAM-DIFF.md](../specs/CORE-UPSTREAM-DIFF.md) 单独评估。
- **P1-4（确认问题）**：给 `scripts/check-ui-treeshake.mjs` 增加 `@win-explorer/ui/luban` 和 `@win-explorer/luban-explorer` 的打包检查场景及 LUBAN 基础组件白名单，并在 `AGENTS.md` 中补上与 Win11 对称的登记要求。
- **P1-5（确认问题）**：新增 `e2e/luban-*.mjs`，优先覆盖框选、分栏视图横向自动滚动、标签模式全选等依赖真实浏览器尺寸、滚动和焦点的主流程，接入根目录 `package.json` 的 `test:e2e` 和 `.github/workflows/ci.yml`。

### P2 逐项说明

- **P2-1（确认问题）**：`ExplorerViewContext.tsx` 第 166、185 行 `drives.list()`、`tags.list()` 失败时不再静默清空，改为调用 `reportError` 弹出轻提示（并在 `errors/messages.ts` 补充文案），侧栏对应分组保持隐藏或空态。
- **P2-2（暂保留）**：需求方确认保留 `FinderProvider.tsx` 与 `FinderStoreContext.tsx` 中的 `selectionMode` 参数，便于后续需要单选模式时直接对外开放。
- **P2-3（确认问题）**：删除 `ExplorerOperationsContext.tsx` 第 44 行过时注释“弹窗 UI 在第四批接入”。
- **P2-4（确认问题）**：`types/adapter.ts` 与 `src/index.ts` 中暂未实现的 `transfers`、`archive`、`share` 协议保留导出，但统一标注 `@experimental`，注明属于 P3 预览协议、正式实现前可能调整签名。
- **P2-5（确认问题）**：把 `scripts/measure/visual-audit.mts`、`scripts/measure/luban-visual-audit.mts`、`e2e/m2-selection.mjs`、`e2e/m3-operations.mjs`、`e2e/m4-navigation.mjs` 里重复的 `ensurePreviewServer` 抽到 `scripts/lib/` 共用。
- **P2-6（设计如此）**：实际仅 10 处 `biome-ignore lint/a11y/useKeyWithClickEvents`，静态检查无法靠抽 Hook 消除，保留现状。

---

## 四、确认版渐进式重构路线图（5 个阶段）

相比原草案，本次调整了两处：

1. **阶段 1 提前抽出 `useDisplayedItems()`**：原草案把新建 `useDisplayedItems()` 放在阶段 2，但阶段 1 修 P0-1 的全选、键盘连选和选区汇总就需要它。提前到阶段 1，避免同一块选区逻辑改两遍。
2. **阶段 5 剔除 P2-6**：按核实结论只清理 P2-1 ～ P2-5。

```mermaid
flowchart LR
  S1["阶段 1（立即）<br/>useDisplayedItems + P0-1 + P0-3"] --> S2["阶段 2<br/>命令表收口 + F5 + mutationSeq（P0-2）"]
  S2 --> S3["阶段 3（P2 第二批前）<br/>拆 Context（P1-2）+ 元数据规范（P1-3）"]
  S3 --> S4["阶段 4（可与 P2 并行）<br/>打包检查（P1-4）+ LUBAN E2E（P1-5）"]
  S4 --> S5["阶段 5（随时可拆分）<br/>清理 P2-1 ～ P2-5"]
```

每个阶段完成后，都必须跑通以下校验命令：

```sh
pnpm build && pnpm typecheck && pnpm test && pnpm check:treeshake && pnpm exec biome check packages apps
```

### 阶段 1：统一显示条目来源，修复标签选区与重复报错（P1-1 基础、P0-1、P0-3）

- **改动范围**（只改 `packages/luban-explorer`）：
  - 新增 `hooks/useDisplayedItems.ts`，合并目录、搜索、标签筛选三种来源。
  - `commands/useCommandTable.ts`：标签模式下 `selectAll` 改为调用 `setSelection` 传入当前显示条目的路径，`isEnabled` 按显示条目数判断。
  - `components/content/selectionHelpers.ts` 与 `hooks/useExplorerKeyboard.ts`：鼠标 Shift 点选、键盘空格 + Shift、方向键 + Shift 都支持按显示顺序计算连选范围。
  - `components/status-bar/StatusBar.tsx` 与 `components/command-bar/CommandBar.tsx`：选区汇总和 `primaryAction` 拿到完整条目，避免子目录条目未进缓存时缺项。
  - `errors/ExplorerErrorContext.tsx`：增加 `INLINE_OPERATIONS`（`list`、`rename`、`tagFilter`、`render`）。
  - `types/explorer.ts`、`LubanFileExplorer.tsx`、`context/FinderProvider.tsx`：补齐 `onError` 并传递给 `ExplorerErrorProvider`。
- **验收标准**：
  - 标签模式下按 Ctrl+A，选中项与屏幕显示完全一致，不含屏幕外条目。
  - 标签模式下鼠标和键盘 Shift 连选均按屏幕顺序生效，可跨目录连选。
  - 标签模式下全选后按 Delete，确认弹窗只列出屏幕上的条目；状态栏大小和 `primaryAction` 的 `selectedItems` 准确无缺项。
  - `list`、`tagFilter`、`rename` 失败时不再弹多余轻提示；宿主 `onError` 返回 `false` 时不显示内置轻提示。

### 阶段 2：命令表收口与通用变更信号自动刷新（P1-1 剩余、P0-2）

- **改动范围**（只改 `packages/luban-explorer`）：
  - `commands/useCommandTable.ts`：`refresh`、`up`、`back`、`forward` 统一识别标签模式。
  - `NavigationBar.tsx`、`CommandBar.tsx`、`ExplorerContextMenu.tsx`、`ExplorerContent.tsx` 改成只调用命令，去掉分散的手写判断。
  - `hooks/useExplorerKeyboard.ts`：在 `SHORTCUT_COMMANDS` 补上 `refresh`（F5）。
  - `context/FinderStoreContext.tsx`：接上 core 的 `onOperation`，操作成功（`result.ok.length > 0`）时递增通用 `mutationSeq`；不引入任何标签或磁盘概念。
  - 标签与磁盘加载逻辑各自按需监听 `mutationSeq`：只有宿主传入 `lubanAdapter.tags` 时才重拉标签列表与当前标签结果；只有传入 `lubanAdapter.drives` 时才重拉 `drives.list()`。
- **验收标准**：
  - 在 `src/components` 中搜索 `activeTagId`，只剩纯展示用途（高亮、面包屑等）。
  - 在 `src/components` 中搜索 `storeApi.getState().refresh|goBack|goForward` 结果为空（地址栏跳转等例外写进 `commands/README.md`）。
  - 标签模式下删除一个文件后，列表条目消失、侧栏标签计数更新、磁盘容量（如已接入）同步重拉；未接入 `tags`/`drives` 时无多余请求。
  - 标签模式下按 F5 会重新请求当前标签结果。

### 阶段 3：拆分视图上下文，统一元数据读写（P1-2、P1-3）

- **改动范围**（只改 `packages/luban-explorer`，以及在 `LUBAN-EXPLORER-SPEC.md` 记录流程）：
  - 按职责和更新频率把 `ExplorerViewContext.tsx` 拆为视图与面板开关、磁盘、标签等独立 Context，保留 `useLubanView` 作为兼容组合 Hook。
  - 在 `types/meta.ts` 新增 `getLubanMeta(item)`，替换业务代码中所有 `item.meta as LubanFileMeta`。
  - 在 `docs/specs/LUBAN-EXPLORER-SPEC.md` 写明 P2 写入元数据的标准流程：调扩展适配器 → 对受影响目录调用 core `invalidate` → 递增 `mutationSeq`。
- **验收标准**：
  - 在 `packages/luban-explorer/src` 中搜索 `meta as LubanFileMeta` 结果为空。
  - 标签请求从加载中变为完成时，验证 `CommandBar` 等无关组件不会重新渲染。

### 阶段 4：补齐 LUBAN 自动化检查（P1-4、P1-5）

- **改动范围**（`scripts/`、`e2e/`、`package.json`、`AGENTS.md`）：
  - `scripts/check-ui-treeshake.mjs`：新增 `@win-explorer/ui/luban` 与 `@win-explorer/luban-explorer` 检查用例和白名单。
  - `AGENTS.md`：补一条与 Win11 对称的基础组件登记规则。
  - 新增 `e2e/luban-*.mjs`（先覆盖框选、分栏视图横向自动滚动、标签模式全选三条主流程），加入 `test:e2e`。
- **验收标准**：
  - 在 `packages/ui/src/components/luban/` 误引白名单外依赖时，`pnpm check:treeshake` 会失败。
  - CI 的 `e2e` 任务会执行 LUBAN 用例并全部通过。

### 阶段 5：顺手清理（P2-1 ～ P2-5）

- 清理 `drives.list()`/`tags.list()` 静默失败（P2-1）、删除闲置 `selectionMode`（P2-2）、删除过时注释（P2-3）、给 P3 协议类型标注 `@experimental`（P2-4）、抽取 `ensurePreviewServer` 到 `scripts/lib/`（P2-5）。
- **注意**：已剔除 P2-6，不做改动。
- **验收标准**：所有清理不改变现有测试预期，全量校验通过。

---

## 五、确认版后续 AI 开发规范（R1 ～ R10）

10 条规范全部采纳，其中 R5 对齐通用 `mutationSeq` 解耦设计，R7 去掉了硬性数字红线，R10 明确了端到端测试的适用范围。后续可同步写入 `AGENTS.md`。

| 编号 | 规范定稿 | 来源 | 相比原草案的调整 |
| :--- | :--- | :--- | :--- |
| R1 | **组件里不能直接调用 store 的导航和写操作**：`packages/luban-explorer/src/components/**` 中不得直接调用 `storeApi.getState()` 的 `refresh`、`goBack`、`goForward`、`deleteItems`、`paste`、`rename`、`move`、`copy`、`createFile`、`createDirectory`，一律改为 `useExplorerCommand(name).run(ctx)`。确需例外（如地址栏输入跳转）的，必须写进 `commands/README.md` 的例外清单。 | P1-1 | 无（仅润色表述） |
| R2 | **“当前显示哪些条目”只能有一个来源**：列表视图、状态栏、预览面板、键盘导航、全选和连选都从同一个 Hook（`useDisplayedItems`）读取。以后新增任何筛选模式（标签、搜索、收藏等），只能扩展这个 Hook，不要在组件里各自写 `if (某某模式)`。 | P0-1、P1-1 | 无 |
| R3 | **扩展层的条目要单独处理选区**：显示的条目不在 core 的当前目录中时（例如扩展接口返回的结果），全选、鼠标/键盘连选以及选区汇总都必须按屏幕上的显示顺序和条目集合计算。对这些条目执行写入操作前，要有测试证明目标就是屏幕上选中的条目。 | P0-1 | 补齐键盘连选与选区汇总 |
| R4 | **错误只有一个出口**：所有异步操作的失败都要经过 `reportError(error, { operation, ... })`，不允许用 `.catch(() => {})` 或 `.catch(() => setX([]))` 把错误吞掉。新增 `operation` 时，同步在 `errors/messages.ts` 补文案，并明确它是否属于 `INLINE_OPERATIONS`（已在界面原位提示、不再弹轻提示）。 | P0-3、P2-1 | 无 |
| R5 | **写入操作后通过通用信号解耦刷新**：核心层只负责在文件操作成功后发出通用变更信号（`mutationSeq`），不得写死假设标签、磁盘等可选扩展必然存在。各可选扩展模块自行按需监听 `mutationSeq` 或在写入成功后调用 core 的 `invalidate`，不要在组件里另存一份临时覆盖数据。 | P0-2、P1-3 | 改为 `mutationSeq` 通用信号解耦 |
| R6 | **读取扩展元数据要经过有类型的函数**：读取 `FileItem.meta` 只能通过 `getLubanMeta()` 这类工具函数，业务代码里不写 `item.meta as 某类型`。 | P1-3 | 无 |
| R7 | **按职责和更新频率拆分 Context 与组件**：视图与面板开关、磁盘、标签、传输等分别放在独立的 Context 中，避免无关状态变化牵动整个界面重新渲染。当单个组件或 Hook 同时承担多类职责且明显偏长时，先按职责拆分，再继续加功能（不设死板的字段数或行数红线）。 | P1-2 | 去掉“10 个字段 / 400 行”硬性数字限制 |
| R8 | **尚未实现的协议要明确标记或延后导出**：属于后续里程碑的未实现协议（目前是 P3 的 `transfers`、`archive`、`share`），应标注 `@experimental` 说明正式实现前可能调整，或等对应里程碑开工再对外导出。修改已导出类型时，同步记录到当前里程碑验收文档。 | P2-4 | 明确 `@experimental` 可行方案 |
| R9 | **两套风格的 UI 检查保持对称**：在 `packages/ui/src/components/win11/` 或 `components/luban/` 中组合新的基础组件时，都要同时登记对应风格 `theme.css` 的 `@source` 和 `check-ui-treeshake.mjs` 中对应风格的白名单。 | P1-4 | 无 |
| R10 | **关键交互要有真实浏览器测试**：LUBAN 新增涉及真实布局、滚动、焦点或跨组件主流程的交互功能时，至少补一条 `e2e/luban-*.mjs` 用例在真实浏览器中覆盖主流程。纯逻辑或简单表单弹窗仍以 jsdom 单元测试为主，避免端到端测试膨胀过慢。 | P1-5 | 限定适用范围 |

---

## 六、后续推进顺序

本次评审定稿完成后，按以下顺序衔接日常开发：

1. 将第五节的 **R1 ～ R10**（含 R9 对应的白名单登记规则）整理写入 `AGENTS.md`。
2. 在 [LUBAN-EXPLORER-SPEC.md](../specs/LUBAN-EXPLORER-SPEC.md) 中补充 P2-6（保留 10 处带说明的 `biome-ignore`）的设计说明，以及 P1-3 的元数据写入刷新流程。
3. 把第四节的 **阶段 1 ～ 阶段 5** 排入 `docs/plans/` 的当前计划中分批实施并验收；每个阶段开始前先确认改动范围，结束后跑通全量校验。

# M2 实施计划：能选中（选择模型、拖拽框选与键盘导航）

> **状态**：进行中（已完成前三批）  
> **关联验收文档**：[docs/acceptance/M2-selection.md](../acceptance/M2-selection.md)  
> **关联路线图**：[docs/ROADMAP.md](../ROADMAP.md)  
> **执行方式**：分 4 批推进，每批完成后跑全量校验并更新本清单进度。

---

## 已确认的设计边界（开工前定稿）

1. **一并实现项目复选框**：在 `@win-explorer/ui` 基于 `components/ui/checkbox.tsx` 封装 `WinCheckbox`，在详细信息视图表头与行首、大图标视图左上角按 Win11 规则按需显示（悬停/选中时出现，点击等价于 `Ctrl` 切换选中，表头支持全选/取消全选）。
2. **详细信息视图行宽对齐真 Windows 11**：行点击与高亮区域只覆盖“名称～大小”四列合计宽度，右侧与底部保留为空白区。
3. **快捷键聚焦于“选中与逛目录”**：只启用选择和目录导航按键；`Delete`、`F2`、`Ctrl+C/X/V` 等留到 M3 实现。
4. **状态栏统计严格遵循 Windows 11 习惯**：单选显示“选中 1 个项目”，多选显示“已选择 N 个项目”；仅全为文件时追加总大小，含文件夹则不显示大小。
5. **一并对外开放 `onSelectionChange`**：同步在 `FileExplorer` 中接入选中变化回调，并更新 [docs/specs/API-DRAFT.md](../specs/API-DRAFT.md)。

---

## 第一批：核心选择与焦点状态机（`packages/core`）

- [x] **1.1 扩展选择与焦点状态字段**：在 `packages/core/src/core/store/state.ts` 中新增 `anchorPath: string | null`（`Shift` 连选起点）与 `focusedPath: string | null`（当前键盘焦点项，与 `selectedPaths` 独立维护），确保目录切换或缓存刷新时自动清理失效路径。
- [x] **1.2 补齐完整选择模型动作**：改造 `packages/core/src/core/store/selection.ts`，新增并导出：
  - `selectSingle(path)`：单选并同步设置 `anchorPath`、`focusedPath`；
  - `toggleSelection(path)`：`Ctrl`/`Cmd` 切换单项选中并更新 `anchorPath`、`focusedPath`；
  - `selectRange(path, opts?: { additive?: boolean })`：基于当前可见排序列表，从 `anchorPath` 到 `path` 计算连续区间（支持 `Shift` 替换与 `Ctrl+Shift` 追加）并更新 `focusedPath`；
  - `setFocusedPath(path)`：仅移动焦点项而不改动 `selectedPaths`（供 `Ctrl+方向键` 与框选协同使用）；
  - 更新 `selectAll` / `clearSelection` 与 `setSelection` 对 `anchorPath`、`focusedPath` 的一致性处理。
- [x] **1.3 新增选中统计辅助函数**：在 `packages/core/src/core/selectors.ts` 补充按当前目录计算选中统计的选择器或辅助工具（数量、是否全部为文件、文件总字节数），供状态栏直接复用，避免 UI 层重复遍历缓存。
- [x] **1.4 校准 Windows 11 导航与选择快捷键表**：调整 `packages/core/src/keyboard/shortcuts.ts` 中与 M2 相关的默认映射（`up` 支持 `Alt+ArrowUp` 与 `Backspace`，`selectAll` 支持 `Mod+a`，`clearSelection` 支持 `Escape`，明确区分 M2 已启用与 M3 待启用动作）。
- [x] **1.5 批次校验与进度同步**：补充 `packages/core` 下选择动作、区间连选、切目录清理与快捷键匹配的 Vitest 单测；跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`。

---

## 第二批：鼠标点选、四种视觉态、状态栏统计与 `onSelectionChange`（`packages/file-explorer`、`packages/ui`）

- [x] **2.1 接入 `onSelectionChange` 回调与组件活跃态管理**：
  - 在 `packages/file-explorer/src/index.tsx` 与 `context/` 中增加 `onSelectionChange?: (items: FileItem[]) => void` 订阅，只在选中集合真正变化时触发；
  - 在 `ExplorerLayout` 或内容区容器追踪“当前组件是否处于激活焦点状态”（综合 `focusin` / `focusout` 与 `window` 的 `focus` / `blur`），用于切换激活选中蓝与失焦选中灰。
- [x] **2.2 封装 `WinCheckbox` 并补齐列表项选择视觉变量**：
  - 按三层 UI 规范，在 `packages/ui/src/components/win11/WinCheckbox.tsx` 基于只读基础组件 `components/ui/checkbox.tsx` 封装 Win11 风格复选框（支持未选、选中、半选、浅/深色主题及紧凑尺寸），统一从 `@win-explorer/ui` 导出并补单测；
  - 核对 `packages/ui/src/styles/theme.css` 与 `packages/file-explorer/src/styles/explorer.css`，确保浅色与深色模式下五种状态清晰自然：未选中悬停、激活选中、选中后悬停、失焦选中（浅色对齐 `#d9d9d9` / `#949494`）、键盘焦点描边。
- [x] **2.3 升级 `DetailsView` 鼠标点选、项目复选框与四列宽度对齐**：
  - 将 `DetailsView.tsx` 的行宽收束为四列合计宽度，行左侧按真机实测保留 `14 px` 留白区（`--we-explorer-details-row-inset-start`，右侧、底部与行左侧边缘均可直接取消选择或起手框选）；
  - 在“名称”列头左侧接入全选 `WinCheckbox`（悬停表头或存在选中项时显示，空目录时隐藏），在每行“名称”列图标左侧预留位接入行首 `WinCheckbox`（悬停或选中时显示，点击触发 `toggleSelection` 并阻止冒泡与双击打开）；
  - 绑定行点击（单击、`Ctrl`/`Cmd`、`Shift`、`Ctrl+Shift`）与空白区单击取消选中；
  - 根据 `selectedPaths`、`focusedPath`、`isFocused` 与输入方式渲染对应视觉态与 ARIA 属性（纯鼠标点选/全选显示柔和蓝边不画黑框，键盘导航时亮出 1 px 黑色焦点框）。
- [x] **2.4 升级 `LargeIconsView` 鼠标点选、左上角复选框与视觉态**：
  - 绑定单元格单击与修饰键多选、空白处取消选中，并在单元格左上角接入悬停/选中时可见的 `WinCheckbox`（点击切换单项选中）；
  - 适配大图标单元格的悬停、激活选中、选中悬停、失焦选中与焦点描边，确保长文件名换行时选中框与描边包裹自然。
- [x] **2.5 升级 `StatusBar` 选中统计**：修改 `packages/file-explorer/src/components/status-bar/StatusBar.tsx`，严格按 Windows 11 规则渲染“选中 1 个项目 / 已选择 N 个项目”及纯文件时的累计大小（复用已有文件大小格式函数）。
- [x] **2.6 更新 Playground 演示页回显与长列表数据**：在 `apps/playground/src/pages/ExplorerPage.tsx` 接入按标签页隔离的 `onSelectionChange` 回显，并在 `apps/playground/src/fixtures/win11DemoSeed.ts` 扩充默认根目录（36 项）与 `长列表测试` 目录（60 项）以支持超屏滚动框选体验。
- [x] **2.7 批次校验与进度同步**：补充组件单元测试覆盖点选、修饰键连选、空白区取消、失焦态、状态栏文案与 `onSelectionChange`；跑通全量校验命令。

---

## 第三批：拖拽框选与完整键盘导航（`packages/file-explorer`）

- [x] **3.1 实现共享拖拽框选 Hook**：新建 `packages/file-explorer/src/hooks/useMarqueeSelection.ts`，供 `DetailsView` 与 `LargeIconsView` 复用：
  - 仅在空白区域按下主鼠标键并移动超过防抖阈值（约 4 px）时激活框选，避免轻点误触；
  - 使用滚动容器内容坐标系计算选框矩形，并在拖动过程中实时与带 `data-path` 的条目边界做相交检测；
  - 支持普通替换、`Ctrl`/`Cmd` 反转、`Shift` 追加三种框选模式，以及按 `Esc` 取消恢复；
  - 指针拖出滚动容器上下边缘时通过 `requestAnimationFrame` 平滑自动滚动并持续更新选中项。
- [x] **3.2 在双视图渲染蓝色框选矩形**：在 `DetailsView.tsx` 与 `LargeIconsView.tsx` 接入 `useMarqueeSelection`，消费 `--we-marquee-bg`、`--we-marquee-border`、`--we-explorer-marquee-border-width` 渲染 1 px 边框的蓝色半透明框选层；详细信息视图中吸顶表头层级高于蓝框（`z-30`）且选区上边界与向上自动滚动均避开表头，同时防止框选松手时触发误取消选中。
- [x] **3.3 实现按实例隔离的键盘导航 Hook**：新建 `packages/file-explorer/src/hooks/useExplorerKeyboard.ts`，绑定在资源管理器内部可聚焦容器上（绝不监听全局 `window`），并跳过 `isEditableTarget` 目标：
  - 详细信息视图：`ArrowDown` / `ArrowUp`、`Home` / `End`；
  - 大图标视图：`ArrowLeft` / `ArrowRight`、`ArrowUp` / `ArrowDown`（动态计算当前网格每行列数，适配任意容器宽度与窗口缩放）；
  - 键盘多选：`Shift + 方向键 / Home / End` 区间连选，`Ctrl + 方向键` 移动焦点不改选中，`Space` 切换当前焦点项选中；
  - 目录与全局选择：`Enter` 进入文件夹或调用 `onOpenFile`、`Backspace` / `Alt+ArrowUp` 上一级、`Alt+ArrowLeft` / `Alt+ArrowRight` 后退/前进、`Ctrl/Cmd+A` 全选、`Escape` 取消选择；
  - 焦点项自动滚动可见（`scrollIntoView({ block: "nearest", inline: "nearest" })`）。
- [x] **3.4 批次校验与进度同步**：补充框选边界逻辑与键盘导航、焦点隔离、双实例互不干扰的单测；跑通全量校验命令。

---

## 第四批：交互对照清单、Playwright E2E 与 M2 视觉对齐验收

- [ ] **4.1 编写交互对照清单**：整理“选择与键盘”操作对照表（可在 `docs/specs/` 或测试目录维护清晰清单），逐条对照真 Windows 11 行为，为 E2E 用例提供依据。
- [ ] **4.2 搭建 Playwright E2E 测试套件**：新增 Playwright 配置与测试脚本（例如 `playwright.config.ts` 与 `e2e/m2-selection.spec.ts`，在根 `package.json` 添加 `test:e2e` 命令），端到端验证：
  - 详细信息视图与大图标视图的点选、Ctrl 加选、Shift 连选、空白取消；
  - 空白处拖拽框选、修饰键框选与边缘自动滚动；
  - 方向键（含大图标二维移动）、Shift 连选、Ctrl+方向键+Space、Home/End、Enter、Backspace、Alt+←/→/↑、Ctrl+A、Esc；
  - 外部输入框不抢快捷键、组件内双实例互不影响、失焦灰态与状态栏统计。
- [ ] **4.3 扩展 `visual:audit --scope m2` 支持交互态复现**：在 `scripts/measure/visual-audit.mts`（及必要的 `#/compare` 交互支持）中，针对 `02-details-select-hover.png`、`03-details-inactive.png`、`11-marquee.png` 复现对应的真实选中、悬停、失焦与拖拽框选画面，跑通 `pnpm visual:audit --scope m2` 并完成视觉自检校准（同时复跑 `--scope m1` 确认无回归）。
- [ ] **4.4 里程碑验收与收尾归档**：对照 [docs/acceptance/M2-selection.md](../acceptance/M2-selection.md) 逐项确认并填写验收结论，全部通过后更新 [docs/ROADMAP.md](../ROADMAP.md) 状态并冻结本计划文档。

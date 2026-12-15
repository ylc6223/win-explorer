# M3 阶段代码质量深度审查清单

> **用途**：集中记录 M3 阶段（`6479b18` ~ `3f8736f` 期间的 9 次源码提交）按 `packages/core` → `packages/ui` → `packages/file-explorer` 三轮深度代码评审发现的问题，帮助团队在开启 M4 前统一决定哪些需要立即修复、哪些纳入 M4 ~ M6 对应批次处理。  
> **关联文档**：[M3 实施计划](../plans/M3-operations.md) · [M3 验收清单](../acceptance/M3-operations.md) · [M2 阶段代码质量深度审查清单](CODE-QUALITY-REVIEW-M2.md) · [框选帧率专项分析](MARQUEE-FPS-ANALYSIS.md)

---

## 审查范围与进度总览

本次审查覆盖 M3 阶段涉及 `packages/` 源码的 **9 次核心提交**（按脉络分为：功能初版落地 `6479b18` / `41e6814` / `981b45f`、浮层与焦点返工 `72a04ce` / `6241075` / `b851456`、框选性能优化大改 `629195e` / `3a39f86` / `d944853`），同时回访核对了 M2 审查清单中延后至 M3 的遗留项。

| 轮次 | 审查包 | 状态 | 发现问题数（高 / 中 / 低） |
| :--- | :--- | :--- | :--- |
| 第一轮 | `packages/core` | 已完成 | 2 / 3 / 1（共 6 项） |
| 第二轮 | `packages/ui` | 已完成 | 0 / 3 / 1（共 4 项） |
| 第三轮 | `packages/file-explorer` | 已完成 | 3 / 4 / 1（共 8 项） |
| **合计** | **三个核心包** | **已完成** | **5 / 10 / 3（共 18 项）** |

---

## 第一轮：`packages/core`

### 问题归类表

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CORE-M3-1** | **高** | 延后至 M5（M2 `CORE-2` 遗留） | 生命周期 / 内存泄漏 | [operations.ts](../../packages/core/src/core/store/operations.ts#L110-L123)、[createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts#L137-L149) | `executeOperation` 创建的 `AbortController` 仍未登记到 `StoreContext`。调用 `store.destroy()` 时只取消了目录加载与搜索，无法中止正在执行的文件读写操作；组件卸载后异步写操作结束，仍会继续执行 `set()` 与回调。 | **延后至 M5 处理**：当前组件卸载后状态已不再被界面消费，不影响使用；M5 接入业务项目、组件频繁挂载/销毁时统一补齐 `opControllers` 登记与销毁中止。 |
| **CORE-M3-2** | **高** | 已修复 ①②（③ 待按需补充） | 数据一致性 / 并发竞态 | [operations.ts](../../packages/core/src/core/store/operations.ts#L95-L390) | ① `move` 与 `copy` 的 `replace` 策略原为“先 `adapter.delete` 再 `move/copy`”，第二步失败会导致旧文件永久丢失；② 批量操作内包含不同子目录的同名文件时，会互相覆盖或误删刚写入的条目；③ 若目标目录尚未加载到前端缓存，`namesIn(get(), dest)` 为空，前端冲突检测会失效。 | **①② 已修复**：`move`/`copy` 改为“先同步规划，再执行”，替换采用“先改名备份 → 写入 → 成功删备份 / 失败回滚（回滚失败时错误信息附带备份路径）”，并拦截源在目标内部的替换及批内同名后来者（直接报 `exists` 失败），补齐 [replaceSafety.test.ts](../../packages/core/tests/core/store/replaceSafety.test.ts) 与 `adapterContract.ts` 契约校验。③ 留待后续接入未加载目录操作时按需处理。 |
| **CORE-M3-3** | **中** | 待处理（M2 `CORE-4` 未彻底收口） | 校验规则双轨 / 国际化 | [naming.ts](../../packages/core/src/core/naming.ts#L39-L58)、[operations.ts](../../packages/core/src/core/store/operations.ts#L222-L248) | `naming.ts` 新增了返回硬编码简体中文的 `validateWindowsName`，但 `operations.ts` 的 `create` 与 `rename` 仍只调用旧的 `validateName`（仅拦截 `/\` 且返回英文硬编码字符串）。直接调用 core API 仍会放行 `: * ? " < > \|` 与末尾句点，且 `validateWindowsName` 未拦截 Windows 系统保留设备名（`CON`、`PRN`、`NUL`、`COM1`~`COM9` 等），硬编码中文也不利于 M5 多语言化。 | **建议先统一规则，M5 补多语言**：统一由结构化校验函数返回错误码（如 `empty`、`invalid_chars`、`reserved`、`trailing_dot`），`core` 层只校验规则，中文提示统一由界面层语言包映射。 |
| **CORE-M3-4** | **中** | 部分已修复（① 已修复，②③ 延后至 M5） | 动作状态同步 | [actions.ts](../../packages/core/src/actions/actions.ts#L101-L162) | ① `newFile` 与 `newFolder` 的 `run` 仍调用 `setSelection([item.path])`，未同步更新 `focusedPath` 和 `anchorPath`；② `copy.isEnabled` 未校验 `s.capabilities.copy`，只读或禁用复制的适配器上“复制”按钮仍可点击，要到“粘贴”时才禁用；③ `paste.isEnabled` 未检查剪贴板条目是否已被删除，条目失效时粘贴按钮仍亮着。 | **① 已修复**：`newFile` 与 `newFolder` 已改用 `selectSingle`，并在 [actions.test.ts](../../packages/core/tests/actions/actions.test.ts) 补齐焦点同步断言。②③ 延后至 M5 接入受限真实后端时按需评估。 |
| **CORE-M3-5** | **中** | 已修复 | 剪贴板异步状态错乱 | [clipboard.ts](../../packages/core/src/core/store/clipboard.ts#L43-L59) | ① 批量剪切粘贴部分成功、部分失败时，剪贴板不会剔除已成功移动的路径，用户再次粘贴会对已移走的旧路径报错；② 剪切粘贴异步执行期间，如果用户又触发了新的复制/剪切，等旧的 `ops.move` 成功返回后，第 57 行 `set({ clipboard: null })` 会把**新的剪贴板**无条件清空。 | **已修复**：在 `ops.move` 返回后先核对 `get().clipboard === clipboard`；全部成功时清空，部分成功时仅保留失败路径，并在 [storeEdgeCases.test.ts](../../packages/core/tests/core/store/storeEdgeCases.test.ts) 补齐单测。 |
| **CORE-M3-6** | **低** | 待处理 | 返回结果语义模糊 | [operations.ts](../../packages/core/src/core/store/operations.ts#L125-L140)、[operations.ts](../../packages/core/src/core/store/operations.ts#L276-L286) | 当 `move`/`copy` 遇到 `skip` 冲突策略或源路径已在目标目录中时，`run` 返回 `undefined`，但第 130 行仍将该路径推入 `result.ok`。上层拿到 `OperationResult` 时无法区分“实际执行成功”与“被跳过”。 | **可按需补充**：在 `OperationResult` 中新增可选字段 `skipped?: string[]`，或在文档中明确 `ok` 包含跳过项。 |

---

## 第二轮：`packages/ui`

### 问题归类表

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **UI-M3-1** | **中** | 延后（首次使用时补齐） | 浮层 Portal 遗漏 | [WinDropdownMenu.tsx](../../packages/ui/src/components/win11/WinDropdownMenu.tsx#L182-L209) | `WinDropdownMenuSubContent` 读取了 `portalContainer` 与 `defaultContainer` 并传给 `collisionBoundary`，但**漏包了 `<DropdownMenuPortal container={container ?? undefined}>`**（对比 `WinContextMenuSubContent` 已正确包裹）。如果下拉菜单包含二级子菜单，子浮层会直接挂在触发器原 DOM 位置，容易被外层 `overflow: hidden` 或层级裁切，且 `portalContainer` 属性实际无效。 | **延后至首次使用二级下拉子菜单时补齐**：当前项目无任何调用点；首次接入二级下拉菜单时补包 `<DropdownMenuPortal container={container ?? undefined}>` 与单测。 |
| **UI-M3-2** | **中** | 待处理 | 组件 Props 契约不一致 | [WinCheckbox.tsx](../../packages/ui/src/components/win11/WinCheckbox.tsx#L5-L27) | 为消除框选时 Radix Presence 引发的连续样式重算，`WinCheckbox` 改为轻量 `<button role="checkbox">` 实现。但其类型仍直接继承 `ComponentProps<typeof Checkbox>`，实现中却静默丢弃了 `asChild` 与 `required`，也没有渲染隐藏 `<input>` 支持原生表单提交；若外部将其放进 `<form>` 并传 `name`/`value`/`required`，行为会与类型声明不符。 | **建议收窄类型并补注释**：从 `WinCheckboxProps` 中 `Omit` 掉不支持的 `asChild`、`required`、`name`、`value`（或明确说明仅用于交互勾选而非原生表单提交），让类型与运行时行为一致。 |
| **UI-M3-3** | **中** | 待处理 | 主题/材质传递与容器定位 | [WinPortalContext.tsx](../../packages/ui/src/components/win11/WinPortalContext.tsx#L4-L9)、[WinDialog.tsx](../../packages/ui/src/components/win11/WinDialog.tsx#L17-L53) | ① `WinPortalContext` 只向下传递了 `theme`（`data-theme`），未传递 `material`（`data-material`）；② `WinDialogContent` 与遮罩层使用 `we:fixed`（相对于浏览器视口定位），当 M5 业务方显式指定组件内部容器作为 `portalContainer` 时，弹窗仍会铺满整个视口而非限制在容器内；③ 第 17 行注释仍写着“挂载于 `.we-root` 内”，与改为默认挂 `body` 的现状不符。 | **可先修正注释，容器内定位纳入 M5**：先修正 `WinDialog.tsx` 注释并在 `WinPortalContext` 预留 `material`；M5 开放自定义 `portalContainer` 时，按是否传入自定义容器切换 `fixed` / `absolute`。 |
| **UI-M3-4** | **低** | 待处理 | 重复样式与硬编码文案 | [WinContextMenu.tsx](../../packages/ui/src/components/win11/WinContextMenu.tsx#L117-L274)、[WinDropdownMenu.tsx](../../packages/ui/src/components/win11/WinDropdownMenu.tsx#L70-L226)、[WinToast.tsx](../../packages/ui/src/components/win11/WinToast.tsx#L74) | ① `WinContextMenu` 与 `WinDropdownMenu` 中菜单项、单选项、子菜单触发器、分割线的样式类几乎完全重复（约 150 行），后续调整视觉细节需同步改两处；② `WinToastViewport` 的关闭按钮硬编码了 `aria-label="关闭提示"`。 | **延后至 M5 整理**：抽离共享菜单样式常量到 `packages/ui/src/components/win11/menu-styles.ts`，并在 M5 多语言改造时为 `WinToastViewport` 补齐 `closeLabel` 属性。 |

---

## 第三轮：`packages/file-explorer`

### 问题归类表

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FE-M3-1** | **高** | 延后至 M5（按需拆分） | 渲染性能 / Context 职责混杂 | [ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx#L430-L475) | 同一个 Context 既提供稳定的操作方法（`createFolder`、`copyItems` 等），又挂载了高频变化的 UI 状态（`toasts`、`deleteDialogItems`、`conflictRequest`、`hasOpenDialog`）。每弹出或自动关闭一条 Toast，Context `value` 都会重建，触发外层视图容器与命令栏重新渲染（行组件已有 `memo` 保护）。 | **延后至 M5 或性能实测有明显开销时拆分**：列表行已有 `memo` 隔离开销，当前无明显卡顿；后续拆分为“稳定操作方法 Context”与“弹窗/轻提示 UI 状态 Context”。 |
| **FE-M3-2** | **高** | 部分已修复（③ 已修复，①② 延后至 M5） | 异步弹窗竞态与焦点同步 | [ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx#L136-L269)、[ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx#L272-L405) | ① 组件卸载时只清理了 Toast 定时器，未清理悬挂的 `deleteResolverRef` / `conflictResolverRef`；② 等待用户确认删除或选择冲突策略期间，如果发生切换目录或切换盘符，确认后仍会拿着旧 `targets` 操作当前激活位置；③ `createFolder`、`createTextFile`、`commitRename` 完成后都调用了 `setSelection([item.path])` 而非 `selectSingle`，未同步 `focusedPath`。 | **③ 已修复**：`createFolder`、`createTextFile`、`commitRename` 均已改用 `selectSingle`，并在 [FileExplorerOperations.test.tsx](../../packages/file-explorer/tests/FileExplorerOperations.test.tsx) 补齐方向键焦点验证。①② 当前受模态弹窗遮罩保护，延后至 M5 开放 `ref.navigate()` 等外部控制方法时补齐。 |
| **FE-M3-3** | **高** | 部分已修复（①② 已修复，③ 延后至 M5） | 中文输入法（IME）交互 Bug | [InlineRenameInput.tsx](../../packages/file-explorer/src/components/content/InlineRenameInput.tsx#L52-L86)、[ExplorerOperationsContext.tsx](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx#L238-L250) | ① `handleKeyDown` 直接监听 `event.key === "Enter"`，未判断 `event.nativeEvent.isComposing`（及 `keyCode === 229`），使用中文拼音等输入法改名时，按回车确认拼音上屏会直接误提交未拼完的字母；② 异步 `commitRename` 返回前若输入框已卸载，回调仍会调用 `setError` / `onFinish`；③ `commitRename` 先拿 `rawName.trim()` 和原名比对，仅在原名首尾加空格时会静默退出。 | **①② 已修复**：`InlineRenameInput` 已补齐 `isComposing` / `compositionstart` / `compositionend` 合成态保护与卸载守卫，并在 [FileExplorerOperations.test.tsx](../../packages/file-explorer/tests/FileExplorerOperations.test.tsx) 补齐中文输入法单测。③ 延后至 M5 与校验规则统一整理。 |
| **FE-M3-4** | **中** | 部分已修复（① 已修复，② 延后） | 右键菜单交互边界与多余订阅 | [ExplorerContextMenu.tsx](../../packages/file-explorer/src/components/content/ExplorerContextMenu.tsx#L83-L86)、[ExplorerContextMenu.tsx](../../packages/file-explorer/src/components/content/ExplorerContextMenu.tsx#L300-L317) | ① 在原地重命名 `<input>` 里点击右键时，事件冒泡会被外层 `tr[data-path]` / `li[data-path]` 捕获，弹出的是文件右键菜单而非文本编辑右键菜单；② `ExplorerContextMenuBody` 第 85 行订阅了整个 store（`useFinderStore((s) => s)`），菜单打开期间任何无关状态更新都会重渲染整个菜单，且与第 83、84 行的独立订阅重复。 | **① 已修复**：在 `handleContextMenuCapture` 检测可编辑控件并调用 `stopPropagation()` 放行浏览器原生文本菜单，已补齐单测。② 菜单打开频率低、影响极小，延后至 M5 自定义右键菜单时顺手清理。 |
| **FE-M3-5** | **中** | 待处理 | 框选缓存过期与死 Props 残留 | [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L228-L262)、[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L214-L221)、[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx#L66-L73) | ① `useMarqueeSelection` 拖动期间缓存了所有条目的坐标，仅在 `window resize` 时清空；若框选过程中目录因后台刷新增删条目，缓存坐标会过时导致命中错位；② `DetailsRow` 与 `LargeIconsItem` 每次渲染都把内联箭头函数传给 `useExplorerActiveSelector`，导致 `useSyncExternalStore` 每次渲染都重新生成 `getSnapshot`；③ `ExplorerContent` / `DetailsView` / `LargeIconsView` 保留的 `isActive` / `showFocusRing` Props 在改为 `ExplorerActiveContext` 后已不再由 `ExplorerLayout` 传入，属于遗留的冗余 Props。 | **可分批清理**：在 `useMarqueeSelection` 订阅目录条目引用变化以失效几何缓存；将 `useExplorerActiveSelector` 改为稳定 selector（或传入条件参数）；清理未使用的遗留 Props。 |
| **FE-M3-6** | **中** | 待处理 | 绕过表格列模型（死代码） | [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L49-L88)、[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L275-L338) | `d944853` 拆分 `DetailsRow` 后，数据行改为直接手写 4 个 `<td>`，不再调用 `@tanstack/react-table` 的 `row.getVisibleCells()` 与 `flexRender`。上方 `DETAILS_COLUMNS` 里定义的 4 个 `cell` 渲染函数已成死代码，后续 M5 自定义列和 M6 列显隐/列宽拖拽必须重新接回表格列模型。 | **纳入 M5 自定义列时统一恢复**：保留 `DetailsRow` 的细粒度状态订阅优势，同时通过 `table.getVisibleLeafColumns()` 动态渲染单元格，删除重复手写逻辑。 |
| **FE-M3-7** | **中** | 待处理（M2 `FE-2` 遗留） | 快捷键作用域与动作未统一 | [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx#L135)、[useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts#L25-L41) | ① 快捷键仍只绑在 `ExplorerContent` 上，当焦点停留在顶部命令栏、导航栏或侧边栏时，`Ctrl+C/V/X`、`Ctrl+A`、`Alt+←/→` 等全部不生效；② `M3_SHORTCUTS` 仍将 `refresh`（`F5`）显式禁用，而右键菜单已支持刷新。 | **建议纳入 M4（导航完整）一并处理**：M4 会新增地址栏编辑、目录树与搜索框，正好把实例级快捷键统一上移到 `ExplorerLayout` 并完善可编辑区域豁免规则，同时启用 `F5` 刷新。 |
| **FE-M3-8** | **低** | 待处理 | 视图代码重复与焦点抢夺隐患 | [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L234-L260)、[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx#L83-L109)、[ExplorerLayout.tsx](../../packages/file-explorer/src/components/ExplorerLayout.tsx#L36-L42) | ① `DetailsRow` 与 `LargeIconsItem` 的单击选中、慢速二次单击重命名、剪切态判断逻辑高度重复，且 `s.clipboard.paths.includes(item.path)` 为线性扫描；② `ExplorerLayout` 关闭弹窗后用 `requestAnimationFrame` 无条件把焦点拉回内容区，若用户在弹窗关闭瞬间主动点到组件外其他元素，焦点会被抢回。 | **可顺手整理**：提取共享的条目交互与订阅 Hook；`restoreContentFocus` 仅在当前焦点落在 `document.body` 或组件内部时才把焦点收回内容区。 |

---

## 总结与推荐整改批次

本次三包审查共记录 **18 项**问题（高 5 / 中 10 / 低 3）。整体来看，M3 功能覆盖完整、框选帧率优化效果显著，但因为后期连续叠加了“Portal 返工”和“高频性能大改”，在**异步边界、中文输入法保护、Context 拆分和少数遗漏点**上留下了明显隐患。

按实际影响与开发节奏，整份清单的消化安排如下（后续开启 M4 / M5 建档时直接从下方对应分组认领）：

1. **进 M4 前已完成修复（已落地并补齐单测）**：
   - `CORE-M3-2`（①② 覆盖同名文件改为“先同步规划 + 先备份再写入 + 失败回滚”）
   - `CORE-M3-5`（批量剪切部分失败只保留失败路径，且异步返回时不误清空新剪贴板）
   - `CORE-M3-4`（① `newFile` / `newFolder` 改用 `selectSingle` 同步焦点与锚点）
   - `FE-M3-2`（③ `createFolder` / `createTextFile` / `commitRename` 改用 `selectSingle` 同步焦点）
   - `FE-M3-3`（①② `InlineRenameInput` 补齐中文输入法合成态保护与卸载守卫）
   - `FE-M3-4`（① 重命名输入框内右键放行浏览器原生文本菜单）

2. **并入 M4（导航完整）消化**：
   - `FE-M3-7`（实例级快捷键上移到 `ExplorerLayout` 并启用 `F5`）
   - `FE-M3-5`（框选缓存随目录更新失效与清理遗留死 Props）
   - `FE-M3-8`（提取双视图公共条目 Hook 与焦点归位保护）

3. **并入 M5（可嵌入业务）消化**：
   - `CORE-M3-1`（`store.destroy()` 取消正在执行的写操作）
   - `CORE-M3-3` + `FE-M3-3`③（统一 `validateName` 与 `validateWindowsName` 为结构化错误码，配合多语言包映射）
   - `CORE-M3-4`（②③ 按真实受限后端需求决定 `copy` 能力校验与失效剪贴板清理）
   - `FE-M3-1`（按需拆分 `ExplorerOperationsContext` 的方法与弹窗/轻提示状态）
   - `FE-M3-2`（①② 开放 `ref.navigate()` 等外部控制时补齐弹窗卸载与跨盘竞态保护）
   - `FE-M3-4`（② 自定义右键菜单改造时顺手去掉全量 store 订阅）
   - `FE-M3-6`（恢复 `DetailsView` 基于 TanStack Table 列模型渲染以承接自定义列）
   - `UI-M3-2`（收窄 `WinCheckboxProps`）
   - `UI-M3-3`（`WinPortalContext` 补充 `material` 与容器内弹窗定位）
   - `UI-M3-4`（菜单样式去重与 Toast 多语言）
   - `CORE-M3-6`（`OperationResult` 区分跳过项）

4. **按需触发（用到时再补，不提前改动）**：
   - `UI-M3-1`（首次在下拉菜单中使用二级子菜单时，为 `WinDropdownMenuSubContent` 补包 `DropdownMenuPortal`）
   - `CORE-M3-2`（③ 接入未加载目录的远程冲突检测时再补充）

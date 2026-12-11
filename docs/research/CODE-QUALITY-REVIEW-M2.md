# M2 阶段代码质量深度审查清单

> **用途**：集中记录 M2 结束后按 `packages/core` → `packages/ui` → `packages/file-explorer` 三轮深度代码评审发现的问题，便于统一决策哪些立即修复、哪些纳入 M3 ~ M6 对应批次处理。  
> **关联文档**：[M2 整体导读与质量检查报告](M2-HEALTH-CHECK-AND-GUIDE.md)

---

## 审查进度总览

| 轮次 | 审查包 | 状态 | 发现问题数（高 / 中 / 低） |
| :--- | :--- | :--- | :--- |
| 第一轮 | `packages/core` | 已完成 | 2 / 4 / 3（共 9 项） |
| 第二轮 | `packages/ui` | 已完成 | 0 / 3 / 3（共 6 项） |
| 第三轮 | `packages/file-explorer` | 已完成 | 0 / 7 / 4（共 11 项） |
| 附 | 文档卫生（`docs/`） | 已完成 | 0 / 0 / 1（共 1 项） |

---

## 第一轮：`packages/core`

### 问题归类表

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CORE-1** | **高** | 已修复 | 并发与多位置 Bug | [operations.ts](../../packages/core/src/core/store/operations.ts#L85)（及第 198、203、219、243、274、289、307、327 行） | `runOperation` 开头锁定了 `locationId` 并把结果写回 `cache[locationId]`，但内部调用适配器时写成 `adapterFor(get())`（读取当前激活位置）。多位置场景下，批量操作执行中途切换位置会导致后半批任务错调到新位置的适配器，却把缓存写进旧位置。 | **已修复**：`OperationSpec.run` 直接注入启动时锁定的 `adapter`，并在落盘前校验位置与适配器是否仍存活，避免删盘/换盘回写孤儿缓存。 |
| **CORE-2** | **高** | 延后至 M3 | 生命周期 / 内存泄漏 | [operations.ts](../../packages/core/src/core/store/operations.ts#L87)、[createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts#L137-L149) | `runOperation` 创建的 `AbortController` 未登记到 `StoreContext`，`store.destroy()` 只取消目录加载和搜索，无法中止在途的文件读写操作；组件卸载后操作完成仍会执行 `set()` 与回调。 | **建议立即修复**：在 `StoreContext` 新增 `opControllers: Map<string, AbortController>`，在 `runOperation` 的 `try/finally` 中登记与清理，在 `destroy()` 中统一 `abort()`。 |
| **CORE-3** | **中** | 延后至 M3 | 动作可用性与状态同步 | [actions.ts](../../packages/core/src/actions/actions.ts#L89-L140)、[clipboard.ts](../../packages/core/src/core/store/clipboard.ts#L50-L52) | ① `paste.isEnabled` 未校验 `clipboard.locationId === s.currentLocationId`，跨位置时按钮亮着但一点就抛 `unsupported`；② `newFile` / `newFolder` 仍用 `setSelection([item.path])` 未同步 `focusedPath`；③ `rename` / `delete` / `cut` 尚未检查条目级 `FilePermissions`。 | ①② **可立即顺手修复**（`paste` 补同位置校验、新建改用 `selectSingle`）；③ 条目级权限校验与冲突策略在 **M3 开工设计**时一并补全。 |
| **CORE-4** | **中** | 延后至 M3 | 校验规则与国际化 | [naming.ts](../../packages/core/src/core/naming.ts#L33-L41)、[operations.ts](../../packages/core/src/core/store/operations.ts#L197-L204) | `validateName` 仅拦截 `/\`，未覆盖 Windows 常见非法字符（`: * ? " < > \|`），且直接返回英文硬编码字符串塞进 `FinderError("unknown", ...)`；`createFile` / `createDirectory` 默认名也为英文。M3 原地重命名报错提示和 M5 多语言包会直接受阻。 | **建议纳入 M3 设计**：将文件名校验改为结构化错误码（或扩展 `FinderErrorCode` 的 `"invalid_name"`），由上层语言包映射中文提示。 |
| **CORE-5** | **中** | 已修复 | 缓存引用稳定性 | [context.ts](../../packages/core/src/core/store/context.ts#L111-L116)、[state.ts](../../packages/core/src/core/store/state.ts#L97-L100) | `state.ts` 已定义冻结常量 `EMPTY_CACHE`，但 `cacheFor` 未命中时仍每次新建 `{ entries: {}, directories: {} }`，导致依赖 `entries` 引用的 Selector（如 `selectSelectedItems` 的 `WeakMap`）在未初始化位置时缓存穿透。 | **建议立即修复**：将 `context.ts` 第 115 行改为 `return state.cache[locationId] ?? EMPTY_CACHE;`（1 行改动）。 |
| **CORE-6** | **低** | 已修复 | 类型安全 | [readOnly.ts](../../packages/core/src/adapters/readOnly.ts#L14-L20) | 包装可选方法时多处使用 `as never` 绕过可选链类型检查。 | **可顺手修复**：先将方法提取到局部变量再用 `fn.call(adapter, ...)` 转发，完全去掉 `as never`。 |
| **CORE-7** | **低** | 已修复 | 边界值处理 | [format.ts](../../packages/core/src/core/format.ts#L10-L11) | `formatFileSize` 未拦截负数，传入负字节数会返回 `"-5 B"`。 | **可顺手修复**：将条件改为 `bytes === undefined \|\| !Number.isFinite(bytes) \|\| bytes < 0`。 |
| **CORE-8** | **低** | 已修复 | 元数据一致性 | [index.ts](../../packages/core/src/index.ts#L8)、[package.json](../../packages/core/package.json#L3) | 导出常量 `CORE_VERSION` 为 `"0.1.0"`，与 `package.json` 中的 `"0.0.1"` 不一致。 | **可顺手修复**：统一版本常量或在发布前同步。 |
| **CORE-9** | **中** | 已修复 | 跨盘缓存刷新 | [navigation.ts](../../packages/core/src/core/store/navigation.ts#L43-L47)、[operations.ts](../../packages/core/src/core/store/operations.ts#L135-L143) | 用可控适配器复现：A 盘写操作期间切到 B 盘，B 盘根目录的新增文件通知进入共用的延迟集合。A 盘操作完成后清空集合，再因当前位于 B 盘而跳过刷新。B 盘未再次调用 `list("/")`，列表中缺少新文件。 | **已修复**：`PendingOperation` 增加 `locationId`、`deferredInvalidations` 改为按 `locationId` 隔离的 `Map`，且 `cache.invalidate(paths, locationId?)` 支持后台盘标脏，彻底覆盖切盘、并发写与删盘边界。 |

---

## 第二轮：`packages/ui`

### 问题归类表

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **UI-1** | **中** | 已修复 | 控件视觉状态缺陷 | [WinCheckbox.tsx](../../packages/ui/src/components/win11/WinCheckbox.tsx#L24)、[checkbox.tsx](../../packages/ui/src/components/ui/checkbox.tsx#L18-L23) | `WinCheckbox` 为 `indeterminate` 态配置了强调蓝背景，但底层只读基础组件 `components/ui/checkbox.tsx` 的指示器写死了 `<CheckIcon />`（对号），导致传入 `checked="indeterminate"` 时仍显示对号而非 Windows 11 半选横杠。 | **可顺手修复**：不修改只读 `ui/checkbox.tsx`，在 `WinCheckbox` 中针对 `data-[state=indeterminate]` 隐藏内部 `svg` 并用伪元素绘制居中横杠。 |
| **UI-2** | **中** | 已修复 | SSR 兼容性 | [WinBreadcrumb.tsx](../../packages/ui/src/components/win11/WinBreadcrumb.tsx#L78)（及第 139、143 行）、[use-window-drag.ts](../../packages/ui/src/hooks/use-window-drag.ts#L257) | 两处均直接调用 `useLayoutEffect`（未像 `ExplorerEventsContext.tsx` 那样区分服务端环境），在 Next.js / Remix 等 SSR 框架中使用会触发 React 服务端警告。 | **可顺手修复**：在 `packages/ui/src/hooks/` 提取 2 行的内部 `useIsomorphicLayoutEffect` 替换这 4 处调用。 |
| **UI-3** | **中** | 待处理 | 国际化扩展点 | [WinBreadcrumb.tsx](../../packages/ui/src/components/win11/WinBreadcrumb.tsx#L65-L67)（及第 235 行）、[WindowTabBar.tsx](../../packages/ui/src/components/win11/win-window-frame/WindowTabBar.tsx#L98-L99)（及第 124-125 行）、[WindowCaptionButtons.tsx](../../packages/ui/src/components/win11/win-window-frame/WindowCaptionButtons.tsx#L69-L90) | 控件内部硬编码了中文无障碍标签与提示文案（如“展开 …”、“关闭标签页”、“新建标签页”、“最小化/最大化/向下还原/关闭”），未提供覆盖入口。 | **建议纳入 M5 多语言改造**：为相关控件增加可选 `labels` 属性（默认保持中文，零破坏性）。 |
| **UI-4** | **低** | 已修复 | 交互边界死角 | [use-window-drag.ts](../../packages/ui/src/hooks/use-window-drag.ts#L450-L455) | 当窗口已紧贴视口/容器边界、且用户往界外方向拖超过 `dragThreshold` 时，被边界限制后的 `nextPosition` 等于 `startPosition`，第 451 行提前 `return` 导致跳过 `active.moved = true`、锁定 `userSelect` 与 `setPointerCapture`，可能误选页面文字。 | **可顺手修复**：将 `if (!active.moved)` 的拖动激活逻辑移至位置去重 `return` 之前。 |
| **UI-5** | **低** | 已修复 | 样式令牌一致性 | [WindowCaptionButtons.tsx](../../packages/ui/src/components/win11/win-window-frame/WindowCaptionButtons.tsx#L92) | 关闭按钮硬编码了 `we:hover:bg-[#c42b1c] we:active:bg-[#b32619]`，未消费 `theme.css` 已注册的 `--we-status-critical`（`we:bg-we-critical`）语义令牌。 | **可顺手修复**：改用 `we:hover:bg-we-critical`，按需补齐按下态变量。 |
| **UI-6** | **低** | 待处理 | 仓库资产卫生 | [packages/ui/src/icons/svg/csv.svg](../../packages/ui/src/icons/svg/csv.svg)、`packages/ui/assets/` | `csv.svg` 留在图标目录中但未被 `FileIcon.tsx` 引用（`.csv` 当前复用 `xlsx.svg`）；另有 M1 遗留的 4.2 MB 备用 PNG 目录（均因 `files: ["dist"]` 不影响发包，仅占仓库体积）。 | **可按需清理**：确认 `.csv` 是否需要独立图标（若需要则接入 `FileIcon.tsx`，否则删除孤立文件及不再使用的位图目录）。 |

---

## 第三轮：`packages/file-explorer`

### 问题归类表

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FE-1** | **中** | 已修复 | 交互状态残留 Bug | [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L172-L180)、[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L192)、[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx#L66) | 空白区拖拽框选时，如果把鼠标拖到**列表容器外部**再松手，容器不会收到 `click` 事件，`justDraggedRef.current` 不会被 `consumeJustDragged()` 复位；导致用户**下一次**正常单击空白处取消选择被误吞，必须点两次空白才能取消。 | **建议立即修复**：在 `endSession` 设置 `justDraggedRef.current = true` 后，通过 `setTimeout(..., 0)` 在当前事件轮次末尾自动复位回 `false`。 |
| **FE-2** | **中** | 待处理 | 快捷键作用域与动作统一 | [ExplorerContent.tsx](../../packages/file-explorer/src/components/content/ExplorerContent.tsx#L126-L132)、[useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts#L183-L228) | ① 快捷键仅绑定在主内容区，焦点停留在导航栏或状态栏按钮时 `Alt+←/→`、`Ctrl+A` 等不生效；② 快捷键分发未复用 `core` 的 `finderActions` 注册表，M3 新增命令栏与右键菜单后容易出现多入口可用性判定不一致。 | **建议纳入 M3 改造**：将实例级快捷键监听上移到 `ExplorerLayout`，并与命令栏、右键菜单统一走 `finderActions`。 |
| **FE-3** | **中** | 待处理 | 虚拟滚动前瞻兼容 | [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L221-L239) | 框选拖动每帧都会 `querySelectorAll` 全量查询 DOM 并调用 `getBoundingClientRect()`；当前百级目录流畅，但 **M6 接入 `@tanstack/react-virtual` 虚拟滚动**后，滚出视口的条目不在 DOM 中会导致跨屏框选漏选。 | **留待 M6 处理**：接入虚拟滚动时改为基于虚拟列表几何索引或跨滚动区间计算命中。 |
| **FE-4** | **中** | 部分修复（半选态已修，动态列延后至 M5/M6） | 动态列扩展与半选态 | [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L32-L40)、[DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L260-L266) | ① 4 列宽度静态写死在 `DETAILS_HEADER_GRID_STYLE` / `DETAILS_ROW_GRID_STYLE`，无法直接承接动态列与列宽拖拽；② 表头全选复选框传布尔值 `allSelected`，未在部分选中时传 `"indeterminate"`。 | 表头半选态可配合 `UI-1` **顺手修复**；动态列宽按路线图留待 **M5/M6** 改为从 `@tanstack/react-table` 列模型计算。 |
| **FE-5** | **低** | 已修复 | 脆弱 DOM 选择器 | [useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts#L96)、[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx#L84-L88) | `measureGridColumns` 硬编码按中文属性 `ul[aria-label="文件列表"]` 查找大图标网格；M5 切换到英文等其他语言时，大图标上下方向键会直接退化为 1 列。 | **建议立即顺手修复**：给 `LargeIconsView` 的 `<ul>` 加 `data-slot="large-icons-list"`，改为按 `data-slot` 查询。 |
| **FE-6** | **低** | 待处理 | 焦点交互细节 | [DetailsView.tsx](../../packages/file-explorer/src/components/content/DetailsView.tsx#L360-L364)、[LargeIconsView.tsx](../../packages/file-explorer/src/components/content/LargeIconsView.tsx#L123-L127) | 点击行首/角标复选框会 `stopPropagation`，焦点停留在复选框按钮上而非 `ExplorerContent`，此时紧接着按 `Enter` 会被 `interactiveTarget` 跳过而不打开条目。 | **低优先级微调**：按交互偏好决定保持原生复选框无障碍行为，或在勾选后按需同步焦点。 |
| **FE-7** | **低** | 待处理 | 占位组件与重复排序 | [CommandBar.tsx](../../packages/file-explorer/src/components/command-bar/CommandBar.tsx#L27-L71)、[SidebarNav.tsx](../../packages/file-explorer/src/components/sidebar/SidebarNav.tsx#L10-L68)、[StatusBar.tsx](../../packages/file-explorer/src/components/status-bar/StatusBar.tsx#L18-L19) | `CommandBar` 与 `SidebarNav` 仍含静态占位外观；`StatusBar` 仅需项目总数，却独立维护了一份 `createVisibleItemsSelector()` 执行完整排序。 | `CommandBar` 在 **M3** 替换，`SidebarNav` 在 **M4/M5** 替换，`StatusBar` 可在 **M6** 改为轻量过滤计数。 |
| **FE-8** | **中** | 符合 Windows 11，无需修改 | 控件键盘焦点 | [useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts#L168-L196)、[M2 验收](../acceptance/M2-selection.md#L67) | 表头排序按钮或行复选框获得焦点后，列表只放行空格和 Enter。按 Ctrl+A 仍会全选文件，在子目录按 Backspace 会返回上级，按上下方向键还会将焦点移回列表。 | **已确认保留现状**：在真 Windows 11 中，点击复选框或表头排序后按 `Ctrl+A`、`Backspace`、方向键仍操作列表；只放行按钮/复选框的 `Space`/`Enter` 更贴近真实手感，已同步精确化 [M2 验收](../acceptance/M2-selection.md#L67) 措辞。 |
| **FE-9** | **中** | 符合 Windows 11，无需修改 | 大图标同行导航 | [useExplorerKeyboard.ts](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts#L74-L78)、[M2 验收](../acceptance/M2-selection.md#L59) | 左右键按整个列表的索引移动。三列布局中，在第一行末项按右键会跳到第二行首项，再按左键会跳回上一行，与同行移动的约定不符。 | **已确认符合 Windows 11，无需修改**：实测真 Windows 11 大图标视图按 `→`/`←` 确实在行末/行首折行移动；已修正 [M2 验收](../acceptance/M2-selection.md#L59) 说明文案。 |
| **FE-10** | **中** | 已修复 | 框选的指针事件 | [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L310-L319)、[监听器登记与清理](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L407-L417) | 两个触控点先后在空白处按下，第二次按下会覆盖第一次框选的会话和清理函数。两组窗口监听器会重复处理移动事件，组件卸载时只能移除最后一组。 | **已修复**：在 `onPointerDown` 入口校验 `sessionRef.current`，已有活动框选会话时忽略新指针，并补齐双指针单测。 |
| **FE-11** | **低** | 已修复 | 框选自动滚动 | [useMarqueeSelection.ts](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L291-L298)、[指针移动处理](../../packages/file-explorer/src/hooks/useMarqueeSelection.ts#L382-L383) | 框选滚动到尽头后，只要指针仍停在边缘，滚动增量就保持非零。即使滚动位置已固定，组件仍会逐帧读取布局并请求下一帧。 | **已修复**：仅在 `scrolled` 为 `true` 时继续 `requestAnimationFrame`，滚到底立即停帧，并补齐单测。 |

---

## 附：文档与工程卫生

| 编号 | 优先级 | 状态 | 类别 | 代码位置 | 问题描述与实际影响 | 最小改法与建议处理时机 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **DOC-1** | **低** | 已修复 | 文档断链 | [ROADMAP.md](../ROADMAP.md#L112)、[M2 计划](../plans/M2-selection.md#L77)、[M2 验收](../acceptance/M2-selection.md#L123) | 3 处链接指向不存在的 `WIN11-INTERACTION-CHECKLIST.md`，实际文件名为 [INTERACTION-CHECKLIST.md](../specs/INTERACTION-CHECKLIST.md)。 | **建议立即修复**：修正这 3 处相对链接。 |

---

## 总结与推荐整改批次

三轮审查及文档检查共记录 **27 项**（高 2 / 中 14 / 低 11），按投入产出比建议拆成两批消化：

1. **进 M3 前立刻快修的一批（高价值、低风险、改动小，共 10 项）**：
   - 真 Bug 与稳定性：`CORE-1`（多位置写操作错配适配器）、`CORE-2`（`destroy()` 取消在途写操作）、`CORE-5`（`cacheFor` 复用 `EMPTY_CACHE`）、`FE-1`（框选拖到容器外松手导致下次单击空白被吞）。
   - 顺手清掉的交互/兼容/卫生：`CORE-3`（①② `paste` 同位置校验与新建用 `selectSingle`）、`UI-1` + `FE-4`（② `WinCheckbox` 与表头半选横杠）、`UI-2`（SSR `useIsomorphicLayoutEffect`）、`FE-5`（大图标列数测量改用 `data-slot`）、`DOC-1`（3 处文档断链），以及 `CORE-6` / `CORE-7` / `CORE-8` / `UI-4` / `UI-5` 视意愿一并顺手清理。
2. **自然归入后续里程碑的一批（不提前过度设计）**：
   - **M3**：`CORE-3`（③ 条目级权限）、`CORE-4`（结构化文件名校验与中文默认名）、`FE-2`（快捷键上移到 `ExplorerLayout` 并统一走 `finderActions`）、`FE-7`（`CommandBar` 真实化）。
   - **M4 / M5**：`UI-3`（多语言 `labels`）、`FE-4`（① 动态列宽）、`FE-7`（`SidebarNav`）。
   - **M6**：`FE-3`（虚拟滚动下的框选几何索引）、`FE-7`（`StatusBar` 轻量计数）。

# Core 上游实现与本地扩展对照表

Win Explorer 独立维护 `@win-explorer/core`。我们保留现有代码和目录结构，以 react-finder 的原有行为作为基准。日常评审关注本地改动，以及这些改动会影响哪些调用方。

## 怎样确定一次改动的范围

**按行为划分维护范围。** 文件分类只帮助定位源码。例如，`naming.ts` 里的 `uniqueName` 沿用上游，`validateName` 的 `windows` 规则是本地扩展。修改 Windows 非法字符规则时，只需关注这条规则和使用它的新建、改名流程；提示文字在 file-explorer 的错误映射表里。

| 维护分类 | 如何判断 | 修改时重点检查 |
| --- | --- | --- |
| [沿用上游](#沿用上游) | 与对照版本的实现一致，忽略注释和排版差异 | 先看输入、输出和已有测试。已有接口能满足需求时，保留内部实现 |
| [局部扩展](#局部扩展) | 保留上游实现，调整其中的字段、函数或调用时机 | 对比改动前后的行为。验证启用扩展时的新行为，也验证未启用时仍需保留的默认行为 |
| [本地实现](#本地实现) | 本项目新增的功能、包入口，或从上游其他模块提取的代码 | 由本项目维护接口、默认行为和测试。提取的代码注明原始位置 |

### 粘贴时遇到同名文件，该改哪一层？

| 要改的行为 | 从哪里开始 | 验证什么 |
| --- | --- | --- |
| 改弹窗文案或按钮顺序 | [冲突弹窗](../../packages/file-explorer/src/components/dialogs/ConflictResolutionDialog.tsx)和 [`pasteItems`](../../packages/file-explorer/src/context/ExplorerOperationsContext.tsx)。已有选项含义不变时，改动留在组件层 | 各按钮仍传入原策略，取消时不发起粘贴 |
| 改“保留两者”在复制和移动时的处理方式 | 查[同名冲突](#文件操作与多盘缓存)一行，跟踪 `paste` 传给 `copy`、`move` 的选项 | 选择该策略时保留目标原件，同时检查未指定策略和同目录复制的结果 |
| 改副本名称的编号规则 | [`uniqueName`](../../packages/core/src/core/naming.ts) 是共享函数。先确认规则是否也适用于新建和上传，再决定改调用方还是共享函数 | 在[命名测试](../../packages/core/tests/core/naming.test.ts)中核对后缀和编号，在[操作测试](../../packages/core/tests/core/store/createFinderStore.test.ts)中核对新建、复制和上传 |

## 对照依据

| 项目 | 取值 |
| --- | --- |
| 上游对照版本 | [@marimo-team/react-finder · 905a715](https://github.com/marimo-team/react-finder/tree/905a715fb943cca28f660ac89415f20860629d72/src)（Apache-2.0）。本地只读副本位于 `reference/react-finder/` |
| 本地起点 | `f57b730` 首次引入 Core 时已有定制。上面的提交用于比对，最初移植的确切上游提交尚未确认 |
| 首次核对范围 | 本仓库 `d08b288` 的 `packages/core/src/`。上游文件默认按 `src/` 下相同相对路径查找。测试链接指向本项目的 `tests/` |
| 首次核对结果 | 32 个文件中，10 个沿用上游，17 个有局部扩展，5 个由本地实现。上游也有 `index.ts`，但独立包的导出范围由本项目定义，因此归入本地实现 |

同一文件可能参与多项功能。例如，`operations.ts` 既负责选择写入哪个盘，也负责同名处理。下面按行为分行，同一行里只说明相关部分。要追溯设计原因，可用 `git show` 查看延迟启动（`6205566`）、选择与焦点（`a06e6e3`）、按盘隔离（`e5a3844`）和同名冲突（`6479b18`）的改动及配套测试。

## 局部扩展

### 数据模型与实例启动

| 功能与源码 | 沿用的行为 | 本地改动及原因 | 验证入口 |
| --- | --- | --- | --- |
| 文件信息 [types.ts](../../packages/core/src/core/types.ts) | 用 `path`、`name`、`kind` 描述条目，`meta` 保存业务数据 | 为 `FileItem` 增加可选的 `permissions`、`thumbnailUrl`、`hasChildren`、`etag`。权限用于判断动作是否可用，其余字段供适配器按需提供 | [条目权限测试](../../packages/core/tests/actions/actions.test.ts)覆盖权限判断。字段定义见[适配器协议](ADAPTER-SPEC.md) |
| 启动与卸载 [createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts) | 按实例组装状态和操作，`autoLoad` 控制初始目录加载 | 增加 `autoWatch`、`start()` 和 `disposeAdapter`。[组件挂载](../../packages/file-explorer/src/context/FinderStoreContext.tsx)时才启动监听和加载，卸载时保留宿主共享的适配器 | [启动与重启](../../packages/core/tests/core/store/storeEdgeCases.test.ts)及[组件渲染和实例隔离](../../packages/file-explorer/tests/context/FinderProvider.test.tsx) |
| 内存适配器 [memoryAdapter.ts](../../packages/core/src/adapters/memory/memoryAdapter.ts) | 通过虚拟文件系统提供读写、延迟和分页 | 增加 `failRate`，便于演示和测试请求失败，默认值为 0。写入时把 Blob 读成原始字节并记下 MIME 类型，读取时原样返回（M4.2，原先一律转成文本，图片等二进制会损坏）。持久化改为合并保存：默认同一同步任务内的多次变更只写一次，可用 `persistDelayMs` 拉长；保存失败（如写满配额，错误码 `quota_exceeded`）交给 `onPersistError`，不再抛到写操作里；新增 `flush()` / `dispose()` | [集成测试](../../packages/core/tests/index.test.ts)用 `failRate: 1` 触发失败；[内存适配器测试](../../packages/core/tests/adapters/memory/memoryAdapter.test.ts)覆盖二进制往返、合并保存与配额失败 |
| 虚拟文件系统与持久化 [virtualFs.ts](../../packages/core/src/adapters/memory/virtualFs.ts)、[persist.ts](../../packages/core/src/adapters/memory/persist.ts) | 目录读写、快照恢复、存储方式 | 文件内容改存 `Uint8Array`，新增 `readBytes`；快照用 base64 保存在 `data` 字段，仍能读取旧版只含文本 `content` 的快照。`createStorageAdapter` 默认键名由上游的 `react-finder` 改为 `win-explorer`（导出为 `DEFAULT_STORAGE_KEY`）。M4.2 第一批 | [内存适配器测试](../../packages/core/tests/adapters/memory/memoryAdapter.test.ts)覆盖二进制快照、旧快照兼容与默认键名 |
| 错误码与错误回调 [errors.ts](../../packages/core/src/core/errors.ts)、[context.ts](../../packages/core/src/core/store/context.ts)、[cache.ts](../../packages/core/src/core/store/cache.ts)、[search.ts](../../packages/core/src/core/store/search.ts)、[operations.ts](../../packages/core/src/core/store/operations.ts)、[clipboard.ts](../../packages/core/src/core/store/clipboard.ts) | `FinderError` 与 DOMException 映射；出错时写入 `lastError` 并调用 `onError` | 错误码增加 `invalid_name`、`cross_location`、`conflict`、`invalid_target`、`quota_exceeded`，界面只按错误码出文案（M4.2）。跨位置粘贴从 `unsupported` 改为 `cross_location`；批内同名后来者从 `exists` 改为 `conflict`；规划阶段发现“放进自己”或“用子项替换”从 `unknown` 改为 `invalid_target`（适配器自身抛出的错误码不变，契约测试仍要求 `unknown`）。`onError` 增加第二个参数 `{ operation, locationId, paths }`。**`lastError` / `clearError` 保留**，服务直接使用 core 的项目，FileExplorer 界面不读它（理由见 [API.md](../../packages/core/API.md) 第七节） | [替换安全测试](../../packages/core/tests/core/store/replaceSafety.test.ts)、[边界测试](../../packages/core/tests/core/store/storeEdgeCases.test.ts)、[Store 测试](../../packages/core/tests/core/store/createFinderStore.test.ts)覆盖新错误码与 `onError` 上下文 |
| 只读包装 [readOnly.ts](../../packages/core/src/adapters/readOnly.ts) | 隐藏写方法，保留可用的读方法 | 包装时取出可选方法，通过 `.call(adapter, …)` 保留原实例，去掉强制类型断言 | [只读测试](../../packages/core/tests/adapters/readOnly.test.ts)检查写能力关闭、读取正常、原实例仍可写 |

### 选择、排序与快捷键

| 功能与源码 | 沿用的行为 | 本地改动及原因 | 验证入口 |
| --- | --- | --- | --- |
| 单选和连选 [selection.ts](../../packages/core/src/core/store/selection.ts)、[state.ts](../../packages/core/src/core/store/state.ts) | 用路径集合保存选区，支持设置、清空和全选 | 增加 `anchorPath` 和 `focusedPath`，让 Shift 连选和键盘焦点可以独立变化。`selectSingle` 同步两者，`setSelection` 默认保留原焦点 | [选择测试](../../packages/core/tests/core/store/selection.test.ts)覆盖切换单项、连续扩选、收缩和保留焦点 |
| 选区跟随文件变化 [navigation.ts](../../packages/core/src/core/store/navigation.ts)、[cache.ts](../../packages/core/src/core/store/cache.ts)、[draft.ts](../../packages/core/src/core/store/draft.ts) | 导航、刷新和写操作会更新选区 | 切换目录时清空连选起点和焦点。刷新或删除后清理消失的路径，重命名和移动时同步改成新路径 | [选择测试](../../packages/core/tests/core/store/selection.test.ts)与[子目录路径测试](../../packages/core/tests/core/store/draft.test.ts) |
| 状态栏 [selectors.ts](../../packages/core/src/core/selectors.ts) | 从缓存中取得选中的条目 | 增加 `selectSelectionSummary`。仅当选区非空、全部是文件且大小均已知时提供总大小，供[状态栏](../../packages/file-explorer/src/components/status-bar/StatusBar.tsx)使用 | [统计测试](../../packages/core/tests/core/selectors.test.ts)检查数量、大小及返回值引用 |
| 剪切标记 [selectors.ts](../../packages/core/src/core/selectors.ts) | 剪贴板记录模式、所在位置和路径列表 | 增加 `selectIsCut`。列表每一行都要判断自己是否被剪切，原先在界面层用 `paths.includes` 逐个比对；现在每份剪贴板只转一次 Set，用 WeakMap 按剪贴板对象缓存。M4.2 第六批 | [选择器测试](../../packages/core/tests/core/selectors.test.ts)覆盖复制、剪切、换剪切内容和切换位置 |
| 类型排序 [selectors.ts](../../packages/core/src/core/selectors.ts) | 按种类分组，同类原先比较 MIME 类型 | `compareItems` 改用下文的 `formatItemType`，让类型列显示和排序使用同一个名称 | [排序测试](../../packages/core/tests/core/selectors.test.ts)覆盖大小写和同义后缀 |
| 面包屑 [selectors.ts](../../packages/core/src/core/selectors.ts) | 根据路径生成面包屑，复用计算结果 | `selectBreadcrumbs` 从只保存最近一条改为按路径保存最多 256 条，避免多个窗口交替读取时反复创建数组 | [面包屑测试](../../packages/core/tests/core/selectors.test.ts)覆盖多个实例交替读取 |
| 文件大小 [format.ts](../../packages/core/src/core/format.ts) | 按 1024 换算大小 | `formatFileSize` 遇到负数也显示备用文本，避免显示负容量；M4.2 增加 `decimals: "auto"`（3 位有效数字，供状态栏使用），删除界面层重复的换算函数 | [格式测试](../../packages/core/tests/core/format.test.ts)覆盖单位换算和自动小数位，尚无负数断言 |
| 快捷键 [shortcuts.ts](../../packages/core/src/keyboard/shortcuts.ts) | 沿用组合键解析和自定义映射 | 默认用 Alt+↑ 返回上级、Enter 打开、Mod+A 全选、Esc 清空选区。由[界面层](../../packages/file-explorer/src/hooks/useExplorerKeyboard.ts)判断是否正在输入，Core 无需访问 DOM | [快捷键测试](../../packages/core/tests/keyboard/shortcuts.test.ts)与[组件键盘测试](../../packages/file-explorer/tests/FileExplorer.test.tsx) |

### 文件操作与多盘缓存

| 功能与源码 | 沿用的行为 | 本地改动及原因 | 验证入口 |
| --- | --- | --- | --- |
| 操作权限 [actions.ts](../../packages/core/src/actions/actions.ts) | `finderActions` 根据选区和适配器能力判断操作是否可用 | `isEnabled` 增查 `canRename`、`canDelete` 和目录的 `canWrite`，让菜单、命令栏能按条目禁用操作；`newFile` / `newFolder` 创建后改用 `selectSingle` 同步焦点与锚点。M4.2 给 `ActionContext` 增加 `targets`（优先级最高）并导出 `actionTargets`，界面层按指定文件执行动作时不用再伪造选区。直接调用 Store 写方法不会经过权限判断 | [动作测试](../../packages/core/tests/actions/actions.test.ts)覆盖禁止改名、删除、剪切、向只读目录粘贴、新建焦点同步和 `targets` 优先级 |
| 新建默认名称 [createFinderStore.ts](../../packages/core/src/core/store/createFinderStore.ts)、[operations.ts](../../packages/core/src/core/store/operations.ts) | 不传名称时用 `untitled.txt` / `untitled folder` | M4.2 增加 store 选项 `defaultNames`，默认值仍和上游一致；FileExplorer 传入“新建 文本文档.txt”“新建文件夹”，三个入口新建的名称因此一致 | [动作测试](../../packages/core/tests/actions/actions.test.ts)与[命令表界面测试](../../packages/file-explorer/tests/CommandTable.test.tsx) |
| 选择模式 [selection.ts](../../packages/core/src/core/store/selection.ts) | `selectionMode` 只在 `FinderConfig` 里，只有 `selectAll` 动作读取 | M4.2 增加 store 选项 `selectionMode`：`single` 时加选、连选、框选（`setSelection`）只保留一项、全选无效；`none` 时选区始终为空。限制放在 store 里，界面的点击、键盘、框选不用各自判断。默认 `multiple` 时行为不变 | [选择测试](../../packages/core/tests/core/store/selection.test.ts)与[命令表界面测试](../../packages/file-explorer/tests/CommandTable.test.tsx) |
| 粘贴同名预检 [operations.ts](../../packages/core/src/core/store/operations.ts) | 无 | M4.2 导出 `previewTransferConflicts`，只读地找出执行时 `conflictResolution` 会生效的源路径，界面据此决定要不要弹冲突框，不再自己重算一遍同名规则 | [替换安全测试](../../packages/core/tests/core/store/replaceSafety.test.ts)与[命令表界面测试](../../packages/file-explorer/tests/CommandTable.test.tsx) |
| 文件名 [naming.ts](../../packages/core/src/core/naming.ts)、[operations.ts](../../packages/core/src/core/store/operations.ts)、[selectors.ts](../../packages/core/src/core/selectors.ts) | 创建和改名前调用 `validateName`；`posix` 规则与上游一致（禁止斜杠、保留名、首尾空格） | M4.2 合并成一套：`validateName(name, { rules })` 改为返回错误码而不是英文句子；新增 `windows` 规则（先去首尾空格，再拦非法字符、设备保留名、末尾句点），删除原来单独的 `validateWindowsName`。store 增加 `nameRules` 选项（FileExplorer 传 `"windows"`），不合法时抛 `invalid_name` 并带 `nameError`。新增 `selectChildNames`；`rename` 调用适配器前先用缓存查同名并抛 `exists`，适配器的 `exists` 仍是最后一道保护 | [命名测试](../../packages/core/tests/core/naming.test.ts)、[Store 测试](../../packages/core/tests/core/store/createFinderStore.test.ts)与[改名规则界面测试](../../packages/file-explorer/tests/RenameRules.test.tsx) |
| 同名冲突与剪贴板 [clipboard.ts](../../packages/core/src/core/store/clipboard.ts)、[operations.ts](../../packages/core/src/core/store/operations.ts) | 复制默认生成新名称，移动默认交给适配器处理 | 为支持冲突弹窗，`paste` 将 `TransferOptions` 传给 `copy` 或 `move`（可按源路径指定替换、跳过或保留两者，同目录复制固定生成副本）。执行前先做同步规划：本批内同名后来者直接报 `exists` 失败；源路径位于被替换目标内部时直接拒绝；替换采用“先改名备份 → 写入 → 成功删备份 / 失败回滚”。剪切粘贴返回后先核对剪贴板仍是发起时的那一份，全部成功清空，部分失败仅保留失败路径，避免误清空异步期间的新剪贴板 | [冲突测试](../../packages/core/tests/actions/actions.test.ts)覆盖三种选择；[替换安全测试](../../packages/core/tests/core/store/replaceSafety.test.ts)覆盖回滚与批内防重；[剪贴板边界测试](../../packages/core/tests/core/store/storeEdgeCases.test.ts)覆盖部分失败保留与新剪贴板保护；[界面测试](../../packages/file-explorer/tests/FileExplorerOperations.test.tsx)覆盖替换成功 |
| 写入哪个盘 [operations.ts](../../packages/core/src/core/store/operations.ts)、[state.ts](../../packages/core/src/core/store/state.ts)、[draft.ts](../../packages/core/src/core/store/draft.ts) | 批量执行后汇总结果，更新缓存 | `executeOperation` 启动时记住 `locationId` 和适配器。整批使用同一个适配器，完成后校验其身份。只有仍在原位置时才更新选区和焦点 | [跨盘改名](../../packages/core/tests/core/store/createFinderStore.test.ts)与[批量操作中切盘、移除位置](../../packages/core/tests/core/store/storeEdgeCases.test.ts) |
| 何时刷新 [context.ts](../../packages/core/src/core/store/context.ts)、[navigation.ts](../../packages/core/src/core/store/navigation.ts)、[cache.ts](../../packages/core/src/core/store/cache.ts)、[operations.ts](../../packages/core/src/core/store/operations.ts) | 写入期间暂存 `watch` 通知，完成后再刷新 | 按位置分别记录待刷新目录。`invalidate` 可指定位置，让 A 盘写入时 B 盘仍能刷新。未加载的位置复用空缓存。详见[缓存同步](CORE-CACHE-SYNC.md) | [多盘测试](../../packages/core/tests/core/store/storeEdgeCases.test.ts)覆盖 B 盘立即刷新、切回 A 盘重新加载 |

**维护替换逻辑时要守住写入顺序与适配器契约。** `move` / `copy` 在并发执行前会先同步规划，把已有目标的替换改成“先把旧目标改名备份 → 再写入新条目 → 成功后删除备份，失败时自动把备份改回原名”。把 `/文档/文档` 复制或移动到 `/` 替换 `/文档` 时会在规划阶段直接拒绝。该机制依赖适配器在目标已存在时抛出 `exists` 错误（由[契约测试](../../packages/core/tests/helpers/adapterContract.ts)守住）。

## 本地实现

| 源码 | 来源和用途 | 验证入口 |
| --- | --- | --- |
| [config.ts](../../packages/core/src/core/config.ts) | 从上游 `src/components/contexts.ts` 提取 `FinderConfig` 和默认值。动作模块可读取选择模式、打开回调和快捷键配置，无需引入 React Context | [动作测试](../../packages/core/tests/actions/actions.test.ts)覆盖单选模式和打开文件回调 |
| [fileType.ts](../../packages/core/src/core/fileType.ts)、[fileTypeLabels.ts](../../packages/core/src/core/fileTypeLabels.ts) | 本地维护文件后缀与中文类型名称的对应关系。新增后缀时先改字典，目录始终显示为“文件夹” | [文件类型](../../packages/core/tests/core/fileType.test.ts)与[排序](../../packages/core/tests/core/selectors.test.ts) |
| [index.ts](../../packages/core/src/index.ts)、[memory.ts](../../packages/core/src/memory.ts) | 本地定义独立包的导出范围。主入口提供核心引擎，内存文件系统和持久化工具从 `@win-explorer/core/memory` 按需导入 | [入口测试](../../packages/core/tests/index.test.ts)检查主入口与内存入口分离 |

## 沿用上游

| 功能 | 源码 | 使用时关注什么 |
| --- | --- | --- |
| 路径与内容 | [path.ts](../../packages/core/src/core/path.ts)、[blob.ts](../../packages/core/src/core/blob.ts) | 路径规范化、父子路径判断、文件内容转文本 |
| 能力 | [capabilities.ts](../../packages/core/src/core/capabilities.ts) | 根据适配器方法识别能力。错误类型已有本地扩展，见上文“错误码”一行 |
| 批量执行 | [concurrency.ts](../../packages/core/src/core/concurrency.ts) | 限制单次批量操作的并发数。选用哪个适配器由本地 `executeOperation` 决定 |
| 搜索、目录树与视图 | [search.ts](../../packages/core/src/core/store/search.ts)、[tree.ts](../../packages/core/src/core/store/tree.ts)、[view.ts](../../packages/core/src/core/store/view.ts) | 设置搜索词、展开目录、修改排序和编辑状态。展示与交互由组件层处理 |

## 以后怎样更新

1. **先查行为，再找文件。** 例如修改“切盘后刷新”，先看“何时刷新”一行。用 `git log --oneline -- packages/core/src/core/store/cache.ts` 查本地改动原因。只读对照时使用上方固定版本，避免把上游后续变化算成本地修改。
2. **行为变化时更新对应行。** 首次修改沿用的行为时，将该文件移到“局部扩展”，写清保留的行为、改动原因、受影响的调用方及测试。已有局部扩展的文件按行为补充或更新对应行。若本地差异全部消失，再归回“沿用上游”。只改排版或注释无需调整分类。
3. **按场景验证。** 在仓库根目录运行 `pnpm --filter @win-explorer/core test`。涉及组件时也检查对应交互测试。这里维护当前差异，进度和验收仍分别记录在里程碑计划与验收文档中。

# `@win-explorer/core` 使用与 API 速查手册

这份文档面向把 `@win-explorer/core` 当作独立库使用的开发者。平时接入后端接口或在 UI 层读写状态时，直接查这里就能了解所有公开 API，不需要去翻 `src/` 里的内部实现。

如果你是第一次接后端接口，建议搭配 [FileSystemAdapter 协议规范](../../docs/specs/ADAPTER-SPEC.md) 一起看；需要了解目录缓存如何刷新时，再看 [缓存同步与多盘隔离说明](../../docs/specs/CORE-CACHE-SYNC.md)。

---

## 一、核心使用心智（3 分钟看懂）

`@win-explorer/core` 的用法和常见的 Zustand store 基本一致，记住四件事就够了：

1. **按实例创建，没有全局单例**：每次调用 `createFinderStore({ adapter })` 都会得到一份独立的 store，页面上放多个文件管理器不会互相干扰。
2. **数据只存一份**：当前路径、文件列表、选中项、剪贴板、排序规则都由 store 统一管理，UI 层直接订阅它，不要在 React 里自己再复制一份文件列表。
3. **写操作会自动更新缓存**：通过 store 调用的新建、重命名、删除、移动、复制完成后，store 会自动刷新受影响的目录缓存。只有外部（如服务端或其它页面）改动了文件时，才需要调用 `refresh()` 或通过 `adapter.watch` 通知它。
4. **读列表优先用 Selector**：目录里的原始数据按适配器返回顺序保存，未做排序和隐藏文件过滤；在界面展示时，请使用 `createVisibleItemsSelector()` 等现成查询函数。

### 一次典型操作是如何运转的

以用户在界面上“双击进入 `/文档`，把 `a.txt` 重命名为 `b.txt`”为例：

1. 界面调用 `store.getState().navigate("/文档")`。
2. store 记入导航历史，清空旧选区，检查 `/文档` 是否已有缓存；没有的话调用 `adapter.list("/文档")` 并把结果写入缓存。
3. 界面通过 `createVisibleItemsSelector()` 读出排序和过滤后的文件列表并渲染。
4. 用户修改文件名后，界面调用 `store.getState().rename("/文档/a.txt", "b.txt")`。
5. store 先校验目标名称，再调用 `adapter.move("/文档/a.txt", "/文档/b.txt")`，成功后自动更新缓存和选区，界面随之刷新。

---

## 二、创建 Store 与生命周期

### `createFinderStore(options)`

创建一个独立的文件管理器 store 实例，返回 `FinderStoreApi`（标准 `zustand/vanilla` 的 `StoreApi`，额外带 `start()` 和 `destroy()`）。

#### 常用配置项（`FinderStoreOptions`）

| 选项 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `adapter` | `FileSystemAdapter` | — | 单数据源简写（自动包装成 `id: "default"` 的位置）；与 `locations` 二选一 |
| `locations` | `Location[]` | — | 多挂载位置列表（如“本地盘”“云盘”）；与 `adapter` 二选一 |
| `initialLocationId` | `string` | 第一个位置 | 初始激活的位置 ID |
| `initialPath` | `string` | `"/"` | 初始打开的目录路径 |
| `sort` | `SortDescriptor` | `{ column: "name", direction: "ascending" }` | 初始排序规则 |
| `showHidden` | `boolean` | `false` | 是否显示隐藏文件 |
| `foldersFirst` | `boolean` | `true` | 是否始终把文件夹排在文件前面 |
| `isHidden` | `(item: FileItem) => boolean` | 点开头文件名 | 自定义隐藏文件判断逻辑 |
| `concurrency` | `number` | `4` | 批量操作（删除、复制、移动、上传）时的最大并发请求数 |
| `searchDebounceMs` | `number` | `250` | 调用 `adapter.search` 时的防抖延迟（毫秒） |
| `autoLoad` | `boolean` | `true` | 创建时是否立即加载初始目录；在 React 中通常设为 `false`，放到 `useEffect` 里调 `start()` |
| `autoWatch` | `boolean` | `true` | 创建时是否立即订阅 `adapter.watch`；同上，React 中通常设为 `false` |
| `disposeAdapter` | `boolean` | `true` | 调用 `destroy()` 时是否顺带调用 `adapter.dispose()`；如果外部复用同一个 adapter，建议设为 `false` |
| `defaultNames` | `{ file?: string; directory?: string }` | `{ file: "untitled.txt", directory: "untitled folder" }` | 不传名称时 `createFile` / `createDirectory` 使用的默认名称，重名时自动加编号。FileExplorer 传入“新建 文本文档.txt”“新建文件夹” |
| `selectionMode` | `"none" \| "single" \| "multiple"` | `"multiple"` | 选择模式，所有改变选区的方法都遵守它：`single` 时 `toggleSelection` / `selectRange` / `setSelection` 只保留一项、`selectAll` 不生效；`none` 时选区始终为空，只更新 `focusedPath` |
| `nameRules` | `"posix" \| "windows"` | `"posix"` | 新建和重命名使用的文件名规则。`windows` 先去掉首尾空格，再拦截 `\ / : * ? " < > \|`、控制字符、`CON`/`NUL` 等设备名和末尾句点。名称不合法时抛 `FinderError("invalid_name")`，具体原因在 `error.nameError`；`rename` 在调用适配器之前还会用缓存检查同名并抛 `exists` |
| `onError` | `(error: FinderError, context: FinderErrorContext) => void` | — | 发生非取消类错误时的全局回调。`context` 为 `{ operation, locationId, paths }`：`operation` 是写操作类型或 `"list"` / `"search"`，批量操作每批只回调一次，`paths` 列出全部失败路径。请按 `error.code` 生成给用户看的文案，`error.message` 只用于调试 |
| `onOperation` | `(event: OperationEvent) => void` | — | 每次文件写操作完成后的回调（常用来弹 Toast 或记日志） |

#### 生命周期方法

| 方法 | 说明 |
| :--- | :--- |
| `store.start()` | 启动 `adapter.watch` 监听并确保当前目录开始加载。支持重复调用，适配 React 18/19 严格模式下的双重挂载。 |
| `store.destroy()` | 取消所有正在执行的请求和搜索定时器、取消文件监听；若 `disposeAdapter !== false`，同时释放适配器。 |

---

## 三、Store 状态字段（`FinderState`）

在纯 JS 中通过 `store.getState().xxx` 读取；在 React（`@win-explorer/file-explorer`）中通过 `useFinderStore((s) => s.xxx)` 按需订阅。

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `currentPath` | `string` | 当前浏览的规范化目录路径（例如 `"/"`、`"/文档"`） |
| `currentLocationId` | `string` | 当前激活的挂载位置 ID |
| `locations` | `Location[]` | 已注册的所有挂载位置 |
| `capabilities` | `Capabilities` | 当前适配器支持的能力表（如 `capabilities.delete`、`capabilities.move`），UI 据此启用或禁用按钮 |
| `cache` | `Record<string, LocationCache>` | 按 `locationId` 隔离的条目字典和目录状态缓存（通常通过 Selector 读取，不建议直接手翻） |
| `history` | `{ entries: HistoryEntry[]; index: number }` | 前进 / 后退历史栈 |
| `selectedPaths` | `ReadonlySet<string>` | 当前选中的条目路径集合 |
| `anchorPath` | `string \| null` | Shift 连续区间选择的起点路径 |
| `focusedPath` | `string \| null` | 当前键盘焦点所在的条目路径（与 `selectedPaths` 分开维护，方便 Ctrl+方向键移动焦点而不改选中状态） |
| `expandedPaths` | `ReadonlySet<string>` | 左侧目录树中已展开的目录路径集合 |
| `editingPath` | `string \| null` | 当前正在进行行内重命名的条目路径 |
| `search` | `SearchState` | 搜索状态：`{ query, status, results, error? }` |
| `clipboard` | `ClipboardState \| null` | 内部剪贴板：`{ mode: "copy" \| "cut", locationId, paths }` |
| `pendingOperations` | `Record<string, PendingOperation>` | 正在执行中的异步写操作字典 |
| `lastError` | `FinderError \| null` | 最近一次记录的错误 |
| `sort` | `SortDescriptor` | 当前排序规则（`column`: `"name" \| "size" \| "modifiedAt" \| "kind"`，`direction`: `"ascending" \| "descending"`） |
| `showHidden` | `boolean` | 是否显示隐藏文件 |
| `foldersFirst` | `boolean` | 是否文件夹置顶 |

---

## 四、Store 动作方法（`FinderActions`）

所有动作都挂在同一个 store 上，通过 `store.getState().方法名(...)` 调用。

### 1. 导航与位置切换

| 方法 | 签名 | 说明 |
| :--- | :--- | :--- |
| `navigate` | `(path, opts?: { locationId?: string; replace?: boolean }) => Promise<void>` | 进入指定目录并按需加载。`replace: true` 会替换当前历史记录而不是新增一条 |
| `goBack` | `() => Promise<void>` | 后退到上一条历史记录 |
| `goForward` | `() => Promise<void>` | 前进到下一条历史记录 |
| `refresh` | `() => Promise<void>` | 强制重新加载当前目录，保留导航历史与当前选区 |
| `setLocation` | `(locationId: string) => Promise<void>` | 切换到指定挂载位置并进入其根路径 |
| `setLocations` | `(locations: Location[]) => Promise<void>` | 整体替换挂载位置列表 |

### 2. 缓存与分页加载

| 方法 | 签名 | 说明 |
| :--- | :--- | :--- |
| `loadDirectory` | `(path: string, opts?: { force?: boolean }) => Promise<void>` | 加载目录并写入缓存；已有新鲜缓存时会直接跳过，传 `force: true` 可强制重新请求 |
| `loadMore` | `(path: string) => Promise<void>` | 加载分页目录的下一页并追加到列表 |
| `invalidate` | `(paths: string[], locationId?: string) => void` | 把指定目录标记为过期；若该目录当前正展示或已展开，会立即在后台重新加载 |

### 3. 选区与键盘焦点

| 方法 | 签名 | 说明 |
| :--- | :--- | :--- |
| `selectSingle` | `(path: string) => void` | 单击单选：只选中该项，同时把连选起点和焦点设到该项 |
| `toggleSelection` | `(path: string) => void` | Ctrl/Cmd 单击或勾选复选框：切换该项选中状态，并更新连选起点和焦点 |
| `selectRange` | `(path: string, opts?: { additive?: boolean }) => void` | Shift 连选：按当前可见排序列表从 `anchorPath` 选中到 `path`；`additive: true` 表示在已有选区上追加 |
| `setSelection` | `(paths: Iterable<string>, opts?: { anchorPath?: string \| null; focusedPath?: string \| null }) => void` | 直接替换选中集合（常用于鼠标框选） |
| `setFocusedPath` | `(path: string \| null) => void` | 只移动键盘焦点，不改动选中集合 |
| `clearSelection` | `(opts?: { preserveFocus?: boolean }) => void` | 清空选区；传 `preserveFocus: true` 可保留当前键盘焦点 |
| `selectAll` | `() => void` | 选中当前目录里的全部可见项 |

### 4. 文件增删改查（写操作）

批量写操作统一返回 `OperationResult`：`{ ok: string[]; failed: { path: string; error: FinderError }[] }`，不会因为其中某一项失败而丢掉其他项的执行结果。

| 方法 | 签名 | 说明 |
| :--- | :--- | :--- |
| `createFile` | `(opts?: { parent?: string; name?: string; content?: Blob \| string }) => Promise<FileItem>` | 创建文件，默认在当前目录自动生成不冲突的名称 |
| `createDirectory` | `(opts?: { parent?: string; name?: string }) => Promise<FileItem>` | 创建文件夹，默认在当前目录自动生成不冲突的名称 |
| `rename` | `(path: string, newName: string) => Promise<FileItem>` | 重命名单个文件或文件夹 |
| `move` | `(paths: string[], toDir: string, opts?: TransferOptions) => Promise<OperationResult>` | 批量移动到目标目录 |
| `copy` | `(paths: string[], toDir: string, opts?: TransferOptions) => Promise<OperationResult>` | 批量复制到目标目录 |
| `deleteItems` | `(paths: string[]) => Promise<OperationResult>` | 批量删除文件或文件夹 |
| `writeFile` | `(path: string, data: Blob \| string) => Promise<FileItem>` | 写入文件内容（不存在则创建，已存在则覆盖） |
| `readFile` | `(path: string, opts?: RequestOptions) => Promise<Blob>` | 读取文件内容为 `Blob` |
| `upload` | `(files: File[], toDir?: string) => Promise<OperationResult>` | 批量上传浏览器 `File` 对象，默认传到当前目录 |
| `clearError` | `() => void` | 清除 `lastError` |

> **同名冲突策略（`TransferOptions`）**：`move`、`copy`、`paste` 支持传入 `{ conflictResolution?: "replace" \| "skip" \| "rename", conflicts?: Record<string, ConflictResolution> }`。其中 `conflicts` 可按单个源路径覆盖全局策略。

### 5. 剪贴板、视图、目录树、搜索与重命名态

| 分组 | 方法 | 说明 |
| :--- | :--- | :--- |
| **剪贴板** | `copyToClipboard(paths)` / `cutToClipboard(paths)` / `paste(toDir?, opts?)` / `clearClipboard()` | 记录复制或剪切的路径并执行粘贴；粘贴默认目标为当前目录，剪切粘贴完成后会自动清空剪贴板 |
| **视图选项** | `setSort(sort)` / `setShowHidden(bool)` / `setFoldersFirst(bool)` | 切换排序、隐藏文件显示、文件夹置顶 |
| **目录树** | `expand(path)` / `collapse(path)` / `setExpanded(paths)` | 控制侧边栏目录树展开与折叠；展开新目录时会自动触发加载 |
| **行内编辑** | `startEditing(path)` / `stopEditing()` | 进入或退出行内重命名状态（仅管理 UI 状态，真正提交改名请调 `rename`） |
| **搜索** | `setQuery(query)` / `clearSearch()` | 更新搜索词；若适配器实现了 `search` 则防抖请求远程搜索，否则自动在当前目录做本地过滤 |

---

## 五、常用查询函数（Selectors）

直接从 `@win-explorer/core` 导入，传入 `FinderState` 即可得到派生数据，不需要自己手写缓存查找和排序逻辑。

| Selector | 返回值 | 说明 |
| :--- | :--- | :--- |
| `createVisibleItemsSelector()` | `(state: FinderState) => FileItem[]` | **最常用**。工厂函数，返回带记忆化的选择器：结合搜索结果、隐藏文件开关和排序规则，算出当前目录应该渲染的列表。建议每个组件实例用 `useMemo` 创建一次 |
| `selectChildren(state, path)` | `FileItem[]` | 读取指定目录缓存中的原始子项（未排序，常用于目录树或快速查重） |
| `selectItem(state, path)` | `FileItem \| undefined` | 按路径查找单个条目的元数据 |
| `selectDirectory(state, path?)` | `DirectoryState \| undefined` | 读取指定目录的加载状态对象（默认当前目录） |
| `selectIsLoading(state, path?)` | `boolean` | 指定目录是否正在加载（默认当前目录） |
| `selectDirectoryError(state, path?)` | `FinderError \| undefined` | 指定目录最近一次加载失败的错误 |
| `selectHasMore(state, path?)` | `boolean` | 指定目录是否还有下一页分页数据 |
| `selectBreadcrumbs(state)` | `Breadcrumb[]` | 生成当前路径的面包屑数组（`{ name, path }[]`） |
| `selectCanGoBack(state)` / `selectCanGoForward(state)` / `selectCanGoUp(state)` | `boolean` | 判断导航栏的后退、前进、返回上级按钮是否可点 |
| `selectSelectedItems(state)` | `FileItem[]` | 读取当前所有已选中条目的完整 `FileItem` 列表 |
| `selectSelectionSummary(state)` | `SelectionSummary` | 状态栏统计：`{ count, allFiles, totalSize }` |
| `selectIsCut(state, path)` | `boolean` | 判断条目是否已剪切、等待粘贴（剪切源和当前位置不在同一个盘时返回 `false`） |
| `selectIsPending(state, path)` | `boolean` | 判断某条目是否正处于删除、移动等异步写操作中 |
| `selectLocation(state)` | `Location \| undefined` | 获取当前激活的挂载位置对象 |

---

## 六、标准动作注册表与实用工具

除了直接调 store 方法，`@win-explorer/core` 还导出了两组高频辅助能力：

1. **标准动作注册表 `finderActions`**
   内置 15 个标准动作：`back`、`forward`、`up`、`refresh`、`open`、`newFile`、`newFolder`、`rename`、`delete`、`copy`、`cut`、`paste`、`selectAll`、`clearSelection`、`loadMore`。
   每个动作都提供统一的两个方法：
   - `isEnabled(state, config, ctx)`：自动综合适配器能力、条目权限和当前选区，判断菜单项或按钮是否可用。
   - `run(store, config, ctx)`：执行对应的默认行为。

   `ctx` 是 `ActionContext`：`{ targets?, targetPath? }`。动作作用于哪些路径由 `actionTargets(state, ctx)` 决定：传了 `targets` 就只作用于它；否则右键目标不在选区内时只作用于右键目标，在选区内时作用于整个选区。

2. **纯工具函数**
   - **路径处理**：`normalizePath`、`joinPath`、`dirname`、`basename`、`isRoot`、`isAncestor`、`ancestorsOf`
   - **命名与校验**：`validateName(name, { rules })` 返回错误码（`empty` / `reserved` / `invalid_char` / `edge_whitespace` / `trailing_dot`）或 `null`，不返回文案；`normalizeName` 按规则整理输入（`windows` 规则去首尾空格）；另有 `uniqueName`、`splitExtension`、`isHiddenName`。读取同级名称用 selector `selectChildNames(state, dir)`
   - **同名预检**：`previewTransferConflicts(state, paths, dest)` 返回粘贴到 `dest` 时需要用户决定怎么处理的同名源路径（同目录复制、同目录移动、放进自己都不算），和 `paste` / `copy` / `move` 里 `conflictResolution` 生效的范围一致
   - **展示格式化**：`formatFileSize(bytes, { decimals, fallback })`（`decimals: "auto"` 按 Windows 习惯保留 3 位有效数字）、`formatDate`、`formatItemType`
   - **快捷键匹配**：`DEFAULT_SHORTCUTS`、`matchShortcut`、`mergeShortcuts`
   - **只读包装器**：`readOnlyAdapter(adapter)`，一行代码把任意适配器包装成只读模式（自动移除所有写入方法）

---

## 七、错误码与两种错误读取方式

`FinderError.code` 的取值：`not_found`、`exists`、`permission`、`unsupported`、`aborted`、`invalid_name`（名称不合法）、`cross_location`（跨挂载位置粘贴）、`conflict`（同一批移动或复制中多个条目要放到同一名称下）、`invalid_target`（把文件夹放进它自己，或用子项替换它）、`quota_exceeded`（存储空间已满）、`unknown`。

core 提供两种拿到错误的方式，分工如下：

| 方式 | 适合谁 | 特点 |
| :--- | :--- | :--- |
| `onError` 回调 | 需要对每个错误做出反应的界面，包括 `@win-explorer/file-explorer` | 每个错误都会回调一次，带操作上下文；并发失败不会互相覆盖 |
| `lastError` / `clearError` | 直接使用 core 自己写界面、只想随时查询“最近一次出了什么错”的项目 | 沿用上游 react-finder 的接口；只记最近一次，同一错误连续出现两次时订阅方收不到变化 |

`<FileExplorer />` 的界面只走 `onError`，不读取 `lastError`；它的使用方也拿不到 store，应通过组件的 `onError` Prop 接收错误。

## 八、使用时容易踩的几个坑

1. **在 React 18/19 严格模式下创建 store**：把 `autoLoad: false` 和 `autoWatch: false` 传给 `createFinderStore`，然后在 `useEffect` 里对称调用 `store.start()` 和 `store.destroy()`，避免组件初次渲染期间发出重复请求或泄露监听。
2. **自定义后端适配器别忘抛 `exists` 错误**：`move` 和 `copy` 遇到同名目标时，适配器必须抛出 `new FinderError("exists", ...)` 而不能静默覆盖，否则上层的同名冲突处理流程不会生效。
3. **选择器避免在渲染时每次返回新数组**：`createVisibleItemsSelector()` 内部带有缓存，务必在组件外部或 `useMemo` 里创建一次再传给 `useStore`，不要在每次渲染时重新调用工厂函数。
4. **需要弹窗确认的交互放在 UI 层**：`store.getState().deleteItems(...)` 会直接调用适配器执行删除，不包含“确认弹窗”或“Toast 提示”。这类交互由上层 `@win-explorer/file-explorer` 的 `ExplorerOperationsContext` 负责包装。

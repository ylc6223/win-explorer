# `core/store` 模块说明

阅读本文后，你可以了解文件管理器状态仓库的整体结构、每个文件负责什么工作，以及一次常见的用户操作是如何在模块之间流转的。

---

## 这个目录是干什么的？

`packages/core/src/core/store/` 是整个文件管理器的**状态与业务核心**。它基于纯 JavaScript 的 `zustand/vanilla` 实现，不依赖 React，也不操作 DOM，可以在浏览器和纯 Node 测试环境中直接运行。

对外暴露的唯一主入口是 [`createFinderStore.ts`](./createFinderStore.ts)。每调用一次 `createFinderStore(options)`，就会生成一个独立的状态仓库实例，集中管理一个文件管理器窗口的全部数据和操作：

- **数据状态**：当前所在盘符与路径、已加载的目录缓存、导航历史栈、选中的文件、键盘焦点、目录树展开状态、搜索结果、剪贴板、排序与过滤选项等。
- **业务动作**：进入目录、前进后退、刷新、单选多选、展开目录树、新建/重命名/移动/复制/删除文件、搜索、复制粘贴等。

---

## 为什么这样设计？

第一次打开这个目录，可能会觉得文件有点多。下面这 4 个设计取舍，能帮你快速看懂为什么要这样拆：

### 1. 为什么是工厂函数，而不是全局单一 store？
页面上可能同时显示多个 `<FileExplorer />`（例如左右双栏对比或弹窗里的文件选择器）。用 `createFinderStore()` 每次创建独立实例，可以保证不同窗口的状态、选区和导航历史互不影响。

### 2. 为什么拆成 12 个文件，最后在 `createFinderStore.ts` 里拼装？
文件管理器的功能涵盖导航、缓存、选区、目录树、搜索、剪贴板和文件读写，全写在一个文件里会很快超过上千行，既难找代码也容易互相牵连。按职责拆分后：
- `createFinderStore.ts` 只做“总装”和生命周期管理，本身非常薄，适合当成整个目录的索引来读。
- 想看某个具体功能时，直接打开对应的单个文件即可。

### 3. 为什么把状态和 `ctx`（运行上下文）分开？
状态仓库里存放的是**变化后需要通知界面刷新**的数据（定义在 [`state.ts`](./state.ts)）。但还有一些内部运行时对象——例如正在进行的请求控制器（`AbortController`）、搜索防抖定时器、文件监听器的取消函数——它们只用于控制异步流程，不需要触发界面重新渲染。

因此这些对象统一放在普通闭包对象 `ctx`（定义在 [`context.ts`](./context.ts)）里，既方便多个模块共享，也能避免不必要的界面刷新。

### 4. 为什么单独抽了一个 `draft.ts`？
执行重命名、移动、删除等文件写操作时，往往需要同时更新目录缓存、移除子目录记录，并把选中项、展开项和键盘焦点一并修正到新路径。[`draft.ts`](./draft.ts) 把这些容易出错的更新步骤封装成纯函数：先基于当前状态创建一份可变草稿，修改完再一次性提交给 store，既保证状态一致，也方便单独写单元测试。

---

## 整体分层架构

下面的分层架构图展示了从 React 界面到 `store`、再到 `adapter` 数据源的四层配合关系：

![core/store 与 adapter 分层架构图](./architecture.svg)

- **展示层（`@win-explorer/file-explorer`）**：只负责读取状态渲染界面，以及在用户点击/快捷键操作时调用 store 动作，不直接接触底层数据源。
- **状态层（`createFinderStore.ts` / `state.ts` / `context.ts`）**：由 `createFinderStore()` 把初始状态、内部运行上下文 `ctx` 和各组动作总装成一个独立的 Zustand 实例，并负责 `start()` / `destroy()` 生命周期。
- **动作层（9 个子模块）**：按职责拆分文件管理器的各项操作，其中 `navigation`、`tree`、`operations` 依赖 `cache`，`operations` 借助 `draft` 同步更新缓存和选区，`clipboard` 粘贴时转交 `operations`。
- **适配层（`FileSystemAdapter` 与数据源）**：统一封装底层文件读写接口；只要实现 `list()` 等约定方法，就能无缝切换内存演示、后端 HTTP 接口或对象存储/本地硬盘，无需修改上层 store 代码。

---

## 文件清单与职责

可以按“骨架 → 核心异步流程 → 交互与辅助功能”的顺序来读：

| 文件 | 分类 | 主要职责 |
| :--- | :--- | :--- |
| [`createFinderStore.ts`](./createFinderStore.ts) | 骨架 | 总装入口：校验配置、创建 `ctx`、拼装所有状态和动作、探测适配器能力、提供 `start()` 与 `destroy()` |
| [`state.ts`](./state.ts) | 骨架 | 定义完整的 `FinderState` 类型、`DirectoryState` / `LocationCache` 等数据结构，以及创建初始状态的 `createInitialState` |
| [`context.ts`](./context.ts) | 骨架 | 定义内部运行上下文 `StoreContext`，提供读取适配器、读取缓存、暂存延迟刷新等公共辅助函数 |
| [`cache.ts`](./cache.ts) | 核心异步 | 加载目录（`loadDirectory`）、加载分页（`loadMore`）、标记缓存过期并按需重载（`invalidate`），内置请求去重和过期响应丢弃 |
| [`navigation.ts`](./navigation.ts) | 核心异步 | 目录跳转（`navigate`）、前进/后退（`goBack` / `goForward`）、刷新（`refresh`）、切换挂载位置（`setLocation`），以及订阅适配器文件变化监听（`subscribeWatch`） |
| [`operations.ts`](./operations.ts) | 核心异步 | 新建文件/文件夹、重命名、批量移动、批量复制、批量删除、写入文件、上传等所有会改动数据的操作，负责并发控制、冲突处理和错误回调 |
| [`draft.ts`](./draft.ts) | 核心异步 | 供 `operations.ts` 使用的纯函数集合，用来在内存草稿上安全地插入条目、移动子树或移除子树，并同步修正选区与展开态 |
| [`selection.ts`](./selection.ts) | 交互功能 | 单选（`selectSingle`）、多选切换（`toggleSelection`）、Shift 区间连选（`selectRange`）、全选（`selectAll`）、清空选区和键盘焦点管理 |
| [`tree.ts`](./tree.ts) | 交互功能 | 左侧目录树的展开（`expand`）、折叠（`collapse`）与批量设置（`setExpanded`），展开时会自动触发目录加载 |
| [`clipboard.ts`](./clipboard.ts) | 交互功能 | 记录复制或剪切的路径列表，执行 `paste` 时转交给 `operations.ts` 的 `copy` 或 `move` 完成实际操作 |
| [`search.ts`](./search.ts) | 交互功能 | 更新搜索词与清空搜索；如果适配器支持远程搜索则按 `searchDebounceMs` 防抖请求，否则交由界面做本地过滤 |
| [`view.ts`](./view.ts) | 交互功能 | 管理排序方式、是否显示隐藏文件、文件夹置顶等视图设置，以及行内重命名编辑态的开启与关闭 |

---

## 实际是如何运转的？

下面用两个常见操作，看看各个文件是怎么配合的。

### 场景 1：双击打开一个文件夹

1. 界面层调用 `store.getState().navigate("/Documents")`。
2. [`navigation.ts`](./navigation.ts) 里的 `visit` 更新 `currentPath`、把新路径压入 `history` 历史栈，同时清空当前选区、取消正在进行的搜索。
3. 紧接着它调用 [`cache.ts`](./cache.ts) 的 `loadDirectory("/Documents")`。
4. `loadDirectory` 先检查缓存：如果该目录已经加载过且没有过期，直接结束；否则调用 `adapter.list(...)` 拉取文件列表，并在 `ctx.inflight` 里登记这次请求，避免重复拉取。
5. 数据返回后，`commitListing` 把条目写入 `cache[locationId].entries` 和 `directories`，界面层订阅到状态变化后重新渲染文件列表。

### 场景 2：选中文件后按 Ctrl+C / Ctrl+V 粘贴

1. 按下复制时，界面层调用 [`clipboard.ts`](./clipboard.ts) 的 `copyToClipboard(paths)`，把模式（`"copy"`）、源位置 ID 和路径列表写入 `state.clipboard`。
2. 切到目标目录按下粘贴时，界面层调用 `paste()`。
3. [`clipboard.ts`](./clipboard.ts) 读取 `state.clipboard`，确认模式是复制后，直接调用 [`operations.ts`](./operations.ts) 的 `copy(paths, targetDir)`。
4. [`operations.ts`](./operations.ts) 登记一个 `pendingOperations` 记录，按配置的并发数（默认 4）调用 `adapter.copy(...)`。
5. 操作完成后，它通过 [`draft.ts`](./draft.ts) 创建草稿，把新生成的文件条目写进缓存并更新到 store，最后触发 `onOperation` 回调。

---

## 生命周期与使用注意

- **自动启动与手动启动**：默认情况下，`autoLoad` 和 `autoWatch` 都是 `true`，创建 store 后会立刻订阅文件变化并加载初始目录。如果在 React 严格模式下希望把启动时机交给组件挂载后的副作用（例如 `useEffect`），可以把这两个选项设为 `false`，在挂载时调用 `store.start()`。
- **记得调用 `destroy()`**：组件卸载或不再使用该 store 时，务必调用 `store.destroy()`。它会中止尚未完成的加载与搜索请求、清理防抖定时器、取消文件监听，并在 `disposeAdapter` 不为 `false` 时释放适配器资源。
- **多个请求同时发生时不会错乱**：如果用户在某次写操作进行期间，适配器恰好推送了文件变更事件（`adapter.watch`），[`navigation.ts`](./navigation.ts) 会把刷新请求暂存到 `ctx.deferredInvalidations`，等当前盘的写操作全部结束后再统一处理，避免旧数据覆盖刚刚提交的缓存更新。

# 命令表（`commands/`）

这个目录把 LUBAN 版文件管理器的所有操作集中在一张命令表里，供顶部命令栏、右键菜单和键盘快捷键共同调用。阅读本文可以快速理解这里的分层方式、数据如何流转，以及后续怎么新增一条命令。

## 为什么要有统一的命令表

在文件管理器里，同一个动作往往有多个触发入口。比如“删除”可以点命令栏按钮、右键菜单项，也可以按 `Delete` 键；“粘贴”同样有三个入口。

如果每个入口各自写一遍判断和执行逻辑，时间一长很容易出现行为不一致：例如按钮已经灰掉了，但按快捷键还能触发；或者点右键删除会弹确认框，按 `Delete` 却直接把文件删掉了。

把所有操作放进这张命令表之后：

- **可用状态只算一次**：按钮是否禁用、菜单项能否点击、快捷键是否生效，全部共用同一份 `isEnabled` 判断（优先复用 `@win-explorer/core` 的 `finderActions`）。
- **执行流程只有一份**：需要弹确认框、处理同名冲突或弹轻提示的动作，不管从哪个入口触发，走到的都是同一段代码。

## 目录里的文件

| 文件 | 职责 |
| :--- | :--- |
| `types.ts` | 定义命令名联合类型 `ExplorerCommandName`、单条命令接口 `ExplorerCommand`、命令表类型 `ExplorerCommandTable`，以及粘贴同名冲突请求参数 `PasteConflictRequest`。 |
| `useCommandTable.ts` | 组装并缓存整个命令表（由 `ExplorerOperationsProvider` 调用一次）。内部按“直接复用 `core` 动作”“包一层界面交互”“纯界面命令”拆成几个独立小函数，避免把所有异步逻辑塞进同一个大函数里。 |
| `useInlineRename.ts` | 封装列表行内重命名的提交与取消逻辑（`commitRename`、`cancelRename`），导出 `RenameCommitResult` 类型。 |
| `useDialogFolderActions.ts` | 封装目标目录选择弹窗专用的就地新建、重命名与删除文件夹动作（`createFolderInDirectory`、`renameFolderInDirectory`、`deleteFolderInDirectory`）。 |

## 一条命令是如何运转的

以用户在界面上“选中文件后粘贴到存在同名文件的目录”为例：

```mermaid
flowchart LR
  Entry["触发入口<br/>命令栏 / 右键菜单 / Ctrl+V"] --> Cmd["useExplorerCommand('paste')"]
  Cmd --> Guard["guardCoreAction<br/>执行前检查 isEnabled"]
  Guard --> Load["按需加载目标目录"]
  Load --> Check["previewTransferConflicts<br/>检查同名冲突"]
  Check -->|有冲突| Dialog["弹出冲突处理弹窗<br/>等待用户选择"]
  Check -->|无冲突| Verify["重新读取最新剪贴板状态"]
  Dialog --> Verify
  Verify --> Store["调用 store.paste(...)<br/>失败时交给 reportError"]
```

1. **订阅可用态**：命令栏按钮和右键菜单通过 `useExplorerCommand(name, ctx)` 订阅 `command.isEnabled(state, config, ctx)`。当剪贴板为空或当前目录没有写入权限时，对应按钮和菜单项会自动变成禁用状态。
2. **统一守卫**：点击按钮或按下快捷键调用 `command.run(ctx)` 时，`guardCoreAction` 会先再核对一次 `isEnabled`，防止禁用状态下被快捷键误触发。
3. **编排界面交互**：`@win-explorer/core` 不包含弹窗和轻提示。像 `delete`（删除确认）、`paste`（加载目标目录与同名冲突弹窗）、`newFile` / `newFolder`（异常上报）都在各自的构建函数里接上这些交互。
4. **提交到状态仓库并处理结果**：真正的文件增删改交给 `storeApi.getState()` 执行；成功提示走 `notify`，错误提示走统一的 `reportError`（同一错误实例会自动去重，不会重复弹窗）。

## 三类命令与新增方法

`useCommandTable.ts` 里的命令分为三类：

1. **直接复用 `core` 标准动作**（`passthroughAction`）  
   适用于不需要额外弹窗或提示的操作，如 `open`、`rename`、`copy`、`cut`、`clearSelection`。
2. **在 `core` 动作外加上界面流程**（`guardCoreAction` + 独立构建函数）  
   适用于既要复用 `core` 可用性判断、又需要弹窗或错误/结果提示的操作，如 `createCreateAndRenameCommand`、`createDeleteCommand`、`createPasteCommand`。
3. **只在界面层存在的命令**（独立构建函数）  
   `createCopyPathCommand` 复制路径，`createTransferToCommand` 处理复制到和移动到，`createOpenWithCommand` 调用适配器打开文件。`openProperties` 已有命令入口，属性弹窗待接入。

导航、刷新和全选也有独立处理逻辑。后退、前进和上一级会退出标签筛选，标签模式下刷新重新请求筛选结果，全选按屏幕上的条目计算。

标签命令集中在 [tagCommands.ts](./tagCommands.ts)。

- `manageTags` 从侧栏打开标签管理弹窗。右键选择“新建标签”时传入 `newTag: true`，弹窗会增加一行并聚焦名称输入框。
- `assignTags` 根据右键选区和每个条目的 `meta.tagIds` 计算最终标签。只有最终标签相同的条目才会一起提交。传入 `tagId: null` 会清空所选条目的标签。
- `saveTags` 逐项提交删除、修改和新增操作。弹窗记住已经成功的操作，部分失败时可以保留草稿重试。删除当前筛选标签后，组件会退出该筛选。

写入成功后通过 `mutationSeq` 通知标签列表和筛选结果重新读取数据。当前目录直接刷新，其他受影响目录通过 `invalidate` 标记为过期。打标和管理失败分别通过 `assignTags` 和 `saveTags` 上报。

### 新增一条命令的步骤

1. 在 `types.ts` 的 `ExplorerCommandName` 中加上新的命令名。
2. 在 `useCommandTable.ts` 中写一个独立的小函数（例如 `createCopyToCommand(runtime)`）：
   - 如果复用 `core` 动作，用 `guardCoreAction` 或 `passthroughAction` 包装；
   - 如果是纯界面命令，直接返回 `{ isEnabled, run }`。
3. 在 `useCommandTable` 返回的对象里登记这条命令。
4. 在命令栏、右键菜单或 `useExplorerKeyboard` 里按命令名调用，不要再手写重复的判断和执行代码。

> **提示**：如果新命令需要打开弹窗或调用可选扩展能力，把对应的回调放进 `CommandTableDeps`（由 `ExplorerOperationsProvider` 传入），`CommandRuntime` 会自动把它带给各个构建函数。

## 维护时容易踩的坑

- **`isEnabled` 必须是纯函数**：它会直接放进 React 订阅 `useFinderStore((state) => command.isEnabled(...))` 里，每次状态变化都可能重新运行。不要在里面修改状态、发请求或弹窗。
- **异步等待后重新读取最新状态**：在 `await`（比如加载目录、等待用户点确认弹窗）期间，用户可能已经切换目录或清空剪贴板。像 `createPasteCommand` 一样，每次 `await` 之后都要用 `storeApi.getState()` 重新取最新状态再判断，不要继续依赖 `await` 之前的旧快照。
- **不要绕过 `config.onOpen`**：`open` 命令直接复用 `core` 的 `finderActions.open`，它已经按“目录跳转、文件调用 `config.onOpen`”处理完毕，无需在命令表里再单独接收和调用 `openFile`。

## 允许直接调用 store 的例外清单

组件里不得直接调用 `storeApi.getState()` 的 `refresh`、`goBack`、`goForward` 和文件写操作（统一改用 `useExplorerCommand(name).run(ctx)`）。以下场景属于已知例外，允许直接调用：

| 场景 | 位置 | 允许调用的方法 | 原因 |
| :--- | :--- | :--- | :--- |
| 地址栏输入跳转与面包屑点击 | `components/navigation/AddressBar.tsx` | `navigate` | 需要根据用户输入或下拉菜单目标路径直接跳转 |
| 侧栏磁盘卡片点击 | `components/sidebar/SidebarNav.tsx` | `navigate` | 跳转到磁盘卡片指定的 `rootPath` |
| 双击进入目录 | `components/content/ExplorerContent.tsx` | `navigate` | 按双击条目直接进入子目录 |
| 分栏视图展开子列 / 强制重载子列 | `components/content/ColumnsView.tsx` | `loadDirectory` | 加载并缓存子列数据，不改变当前目录路径 |
| 目标目录选择弹窗展开子目录 | `components/dialogs/TransferTargetDialog.tsx` | `loadDirectory` | 懒加载目录树分支，不改变当前目录路径 |
| 排序字段与方向切换 | `CommandBar.tsx`、`DetailsView.tsx`、`ExplorerContextMenu.tsx` | `setSort` | 纯视图排序状态，不触发文件写操作 |
| 搜索框输入与清空 | `components/navigation/SearchBox.tsx` | `setQuery`、`clearSearch` | 防抖搜索输入流 |
| 点击空白区域清空选区 | `IconGridView.tsx`、`ListView.tsx`、`DetailsView.tsx`、`ColumnsView.tsx` | `clearSelection` | 仅清理界面选中态 |

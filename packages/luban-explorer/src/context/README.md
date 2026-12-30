# 上下文层（`context/`）

本目录管理单个 `<LubanFileExplorer />` 实例内部的全部 React Context，让标题栏、命令栏、侧边栏、内容区、预览面板和状态栏可以按需读取数据或触发操作，无需层层传递 `props`。

阅读本文可以了解这里的 Provider 嵌套顺序、为什么按职责拆成多个 Context，以及文件写入后扩展模块如何联动刷新。

> **注意**：本目录属于内部实现。外部宿主只需渲染 `<LubanFileExplorer />`，不要直接引入这里的 Provider 或 Hook。

---

## 整体嵌套结构

每个 `<LubanFileExplorer />` 都会渲染一个 `<FinderProvider>`，它把各层上下文按依赖关系从外到内组装在一起：

```tsx
<ExplorerToastProvider>                     // 1. 容器内轻提示队列（notify 与列表视图拆分）
  <ExplorerErrorProvider>                   // 2. 统一错误出口（依赖 notify）
    <FinderStoreProvider>                   // 3. core store、adapter 与通用变更序号 mutationSeq
      <ExplorerViewProvider>                // 4. 视图模式、面板开关与隐藏文件设置
        <ExplorerDrivesProvider>            // 5. 左侧磁盘容量列表
          <ExplorerTagsProvider>            // 6. 左侧标签列表与标签筛选状态
            <ExplorerEventsProvider>        // 7. 外部事件回调（onOpenFile / onSelectionChange / onNavigate）
              <ExplorerOperationsProvider>  // 8. 统一命令表与确认/冲突弹窗（Commands 与 Dialogs 拆分）
                {children}
              </ExplorerOperationsProvider>
            </ExplorerEventsProvider>
          </ExplorerTagsProvider>
        </ExplorerDrivesProvider>
      </ExplorerViewProvider>
    </FinderStoreProvider>
  </ExplorerErrorProvider>
</ExplorerToastProvider>
```

这个嵌套顺序是有明确依赖约束的，调整时不能随意打乱：

- `ExplorerErrorProvider` 在外层，需要调用 `ExplorerToastProvider` 提供的 `notify` 弹出错误轻提示。
- `FinderStoreProvider` 内部直接调用 `useExplorerError()`，把 core 上报的错误交给 `ExplorerErrorProvider`。
- `ExplorerDrivesProvider` 和 `ExplorerTagsProvider` 需要读取 store、通用变更信号 `mutationSeq` 以及 `reportError`，因此放在 `FinderStoreProvider` 内部。
- `ExplorerOperationsProvider` 组装命令表时需要同时用到 `storeApi`、`notify`、`reportError`、`openFile` 和标签刷新方法，因此位于最内层。

---

## 为什么要拆成这么多独立 Context

在 React 中，只要一个 Context 的 `value` 引用发生变化，所有订阅它的组件都会重新渲染，即使它们没有用到变化的那一个字段。

按**职责和变化频率**拆分之后，各类状态互不影响：

1. **核心数据（`FinderStoreContext`）**：Context 里只放 `store` 实例本身，整个生命周期引用不变。组件通过 `useFinderStore(selector)` 订阅所需字段，只有返回值变化时才更新。
2. **视图布局与扩展数据拆开（`ExplorerViewContext` / `ExplorerDrivesContext` / `ExplorerTagsContext`）**：
   - `ExplorerLayoutContext` 只管视图模式、侧边栏/预览面板开关和隐藏文件开关；
   - `ExplorerDrivesContext` 只管左侧磁盘容量列表；
   - `ExplorerTagsContext` 只管左侧标签列表和当前标签筛选状态。
   这样磁盘或标签在后台加载时，不会牵动命令栏、导航栏等无关组件重新渲染。
3. **写操作与展示态拆开**：
   - `ExplorerToastProvider` 把稳定的 `notify` 方法和经常变化的 `toasts` 列表拆成两个 Context，只有 `ExplorerToastViewport` 会随轻提示增减而重新渲染。
   - `ExplorerOperationsProvider` 把命令表（`ExplorerCommandsContext`）和弹窗状态（`ExplorerDialogsContext`）拆成两个 Context，打开或关闭删除确认框、冲突弹窗时，不会让命令栏和右键菜单重新渲染。
4. **外部事件回调（`ExplorerEventsContext`）**：通过 `ref` 持有最新的 `onOpenFile`、`onSelectionChange`、`onNavigate`，即使宿主每次渲染都传入内联箭头函数，也不会引发子树重新渲染。

---

## 文件写入后，扩展模块如何联动刷新

在 LUBAN 文件管理器里，删除、重命名或粘贴文件之后，除了目录内容需要更新，左侧的“磁盘已用空间”和“标签文件列表”也可能需要重新拉取。

为了不让 core 层写死依赖这些可选扩展，`FinderStoreProvider` 提供了一个通用的 `mutationSeq` 信号：

```mermaid
flowchart LR
  Op["文件操作成功<br/>result.ok.length > 0"] --> Seq["FinderStoreProvider<br/>递增 mutationSeq"]
  Seq --> Drives["ExplorerDrivesProvider<br/>接入 drivesApi 时重拉磁盘容量"]
  Seq --> Tags["ExplorerTagsProvider<br/>接入 tagsApi 时重拉标签与筛选结果"]
```

- core 层的 `onOperation` 回调只要检测到本次有成功条目（`event.result.ok.length > 0`），就递增 `mutationSeq`。
- `ExplorerDrivesProvider` 和 `ExplorerTagsProvider` 各自监听 `useFinderMutationSeq()`。如果宿主没有接入对应的扩展 API，它们什么也不会做；接入后则自动重新拉取最新数据。
- 未来新增其他可选扩展（例如传输列表、收藏夹）时，同样直接订阅 `useFinderMutationSeq()` 即可，不要在组件里额外保存一份临时覆盖状态。

---

## 目录里的文件

| 文件 | 职责 | 常用 Hook / 导出 |
| :--- | :--- | :--- |
| `FinderProvider.tsx` | 按依赖顺序组合全部内部 Provider | `FinderProvider` |
| `FinderStoreContext.tsx` | 创建并管理实例级 `store` 生命周期，提供 `adapter`、`mutationSeq` 与隐藏文件判断 `isLubanHidden` | `useFinderStore`、`useFinderStoreApi`、`useFinderMutationSeq`、`useLubanAdapter` |
| `ExplorerViewContext.tsx` | 管理视图模式、侧栏/预览开关和隐藏文件设置 | `useLubanLayout` |
| `ExplorerDrivesContext.tsx` | 管理左侧磁盘空间扩展数据，随 `mutationSeq` 按需重拉 | `useLubanDrives` |
| `ExplorerTagsContext.tsx` | 管理标签列表与按标签筛选状态，目录切换时自动清空标签筛选，支持 `AbortController` 取消过期请求 | `useLubanTags` |
| `ExplorerEventsContext.tsx` | 通过 `useSelectedItems` 与 store 订阅触发 `onSelectionChange` 和 `onNavigate`，并提供稳定的 `openFile` 调度 | `useFinderOpenFile` |
| `ExplorerToastContext.tsx` | 管理容器内轻提示队列（最多同时显示 3 条，默认 3.5 秒自动消失） | `useExplorerNotify`、`ExplorerToastViewport` |
| `ExplorerOperationsContext.tsx` | 组装统一命令表、行内重命名提交逻辑，以及基于 Promise 的删除确认/同名冲突弹窗状态 | `useExplorerCommand`、`useExplorerCommands`、`useExplorerDialogs` |
| `index.ts` | 目录统一出口，集中再导出内部 Provider 与 Hook | — |

---

## 维护时容易踩的坑

- **不要把异步扩展状态塞回 `ExplorerLayoutContext`**：新增磁盘、标签以外的可选扩展（如 P3 的传输任务）时，应新建独立 Context 文件，避免无关组件跟着重新渲染。
- **异步加载必须处理取消与报错**：像 `ExplorerDrivesContext` 和 `ExplorerTagsContext` 一样，在 `useEffect` 清理函数里设置取消标记或调用 `controller.abort()`，失败时走 `reportError`，不要把错误静默吞掉。
- **命令与弹窗状态不要合并**：凡是会随交互频繁开关的弹窗状态，都应留在 `ExplorerDialogsContext`（或更细的弹窗 Context），避免影响 `useExplorerCommand` 的订阅者。

# 错误处理（`errors/`）

本目录是单个 `<LubanFileExplorer />` 实例的统一错误出口。无论是 `@win-explorer/core` 内部操作失败，还是界面层的命令执行、扩展数据加载出错，都经过这里转换成一致的中文提示，并决定交由宿主处理还是弹出容器内轻提示。

阅读本文可以了解错误是如何流转和去重的，以及新增异步操作时如何补充错误文案。

---

## 目录里的文件

| 文件 | 职责 | 主要导出 |
| :--- | :--- | :--- |
| `ExplorerErrorContext.tsx` | 提供实例级错误上报上下文，负责异常归一化、同实例去重、调用宿主 `onError` 和弹出轻提示 | `ExplorerErrorProvider`、`useExplorerError`、`LubanErrorInfo`、`LubanFileExplorerErrorHandler` |
| `messages.ts` | 定义所有可上报的操作名 `ExplorerErrorOperation`，并把 `FinderError` 和错误码映射为通俗的中文文案 | `ExplorerErrorOperation`、`asFinderError`、`describeErrorReason`、`describeError` |

---

## 一个错误是如何被处理的

```mermaid
flowchart LR
  Source["core store / 命令表 / 扩展模块"] --> Report["reportError(error, info)"]
  Report --> Norm["asFinderError 转为 FinderError"]
  Norm --> Filter{"code === 'aborted'<br/>或已处理过同一实例?"}
  Filter -->|是| Drop["直接忽略"]
  Filter -->|否| Desc["describeError 生成中文文案"]
  Desc --> Host["调用宿主 onError(error, info)"]
  Host --> Check{"宿主返回 false<br/>或属于 INLINE_OPERATIONS?"}
  Check -->|是| End["不再弹轻提示"]
  Check -->|否| Toast["notify('error', message)<br/>弹出容器内错误轻提示"]
```

1. **统一转成 `FinderError`**：无论底层抛出原生 `Error`、字符串还是 `FinderError`，都会先经 `asFinderError` 规范化。
2. **忽略主动取消**：用户切换目录或取消请求产生的 `aborted` 错误不会打扰用户。
3. **同一错误实例自动去重**：`ExplorerErrorProvider` 用 `WeakSet` 记录已经处理过的错误对象。这样即使 core 内部先上报了一次、命令层 `catch` 时又调用了一次 `reportError`，用户也只会看到一次提示。
4. **先交给宿主，再决定是否弹轻提示**：宿主可以通过 `onError(error, info)` 拿到结构化错误和现成的中文 `message`。如果宿主自行展示了弹窗或提示并返回 `false`，内置轻提示会自动隐藏。
5. **原位展示的操作不重复弹轻提示**：`INLINE_OPERATIONS` 中的操作（`list`、`rename`、`tagFilter`、`render`）已经在界面原位给出错误区或输入框校验提示，因此只通知宿主 `onError`，不再额外弹一条轻提示。

---

## 新增一个异步操作时的步骤

当你在命令表、Context 或扩展模块里新增一个可能失败的异步操作时：

1. 在 `messages.ts` 的 `ExplorerErrorOperation` 联合类型中加上新的操作名。
2. 在 `OPERATION_LABELS` 中补充对应的中文前缀（例如 `drivesList: "加载磁盘列表失败"`）。
3. 如果某些“操作 + 错误码”组合需要比通用文案更具体的说明，在 `SPECIFIC_REASONS` 中补充；否则会自动使用 `CODE_REASONS` 里的通用原因。
4. 判断该错误是否已经在界面原位展示了：
   - 如果已在原位展示（例如区域内错误态、输入框下方提示），把操作名加入 `ExplorerErrorContext.tsx` 的 `INLINE_OPERATIONS`；
   - 否则保持默认，自动弹出容器内错误轻提示。
5. 在调用方的 `.catch` 中调用 `reportError(error, { operation, locationId, paths })`。

---

## 维护时容易踩的坑

- **禁止吞掉异常**：不要写 `.catch(() => {})` 或 `.catch(() => setList([]))` 静默忽略失败。即使需要清空列表或恢复局部状态，也要先调用 `reportError` 把错误送进统一出口。
- **重命名等原位提示复用 `describeErrorReason`**：行内重命名输入框下方只需要显示原因（例如“名称不能为空”），不需要带“重命名失败：”前缀，直接调用 `describeErrorReason(asFinderError(error), "rename")` 即可，不要在组件里重复写错误文案。
- **批量操作传入完整 `paths`**：上报批量删除、移动或复制失败时，把全部失败路径传进 `info.paths`；当 `paths.length > 1` 时，轻提示会自动补上数量说明（如 `删除失败（3 个项目）：…`）。

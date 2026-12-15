# 核心引擎缓存同步与多盘隔离机制

本文介绍 `@win-explorer/core` 如何在**用户本地写操作**与**外部实时变更监听（`adapter.watch`）**同时存在时，保持目录缓存、选中状态与多盘切换的准确一致，并澄清这套机制与传统“磁盘任务队列”的区别。

---

## 一、两条同时存在的更新路线

在文件管理器中，目录列表的缓存会受到两条独立路线的影响：

1. **路线一：用户在界面上发起的写操作**（新建、重命名、移动、复制、删除、写入、上传）。
   当适配器调用成功后，`operations.ts` 会先根据返回结果直接更新本地缓存，并同步迁移界面状态——例如把 `/a.txt` 重命名为 `/b.txt` 时，顺手把原来的**选中状态、键盘焦点、目录树展开状态**一起迁移到 `/b.txt`，让用户改完名后光标不丢。
2. **路线二：适配器主动推送的外部变更（`adapter.watch`）**。
   比如另一个窗口、协作者或后台任务往目录里新增或删除了文件，适配器发出“`/` 目录发生变化”的事件，Store 收到后重新调用 `adapter.list()` 拉取最新列表。

---

## 二、为什么需要“延迟刷新”？

如果没有延迟刷新机制，这两条路线在用户自己修改文件时会互相冲突：

- **重命名时误清空选中和焦点**：你把 `/a.txt` 改名为 `/b.txt`，后端刚改完，`watch` 往往比操作本身的响应更早一步推回前端。如果前端立刻重新拉取目录，新列表里已经没有 `/a.txt`，缓存清理逻辑会误以为它被删除了，把选中状态和目录树展开状态全部清空。
- **批量操作引发重复刷新**：你一次删除 10 个文件，每删一个就触发一次 `watch`，前端瞬间连发 10 次目录请求，界面反复闪烁。

因此，`@win-explorer/core` 采用了一套简单直接的协同策略：

> **只要当前盘还有写操作没有结束，收到该盘的 `watch` 变更通知时，先不立刻重新请求目录，而是把目录路径记进该盘的延迟刷新清单里去重；等该盘最后一个写操作结束、本地缓存和选中状态都安全更新后，再把所有受影响的目录合并刷新一次。**

---

## 三、这算不算自己设计了一个“磁盘操作队列”？

**不算。** 准确地说，这里并不是把所有磁盘读写排成一队、逐个串行执行的任务调度队列，而是三个职责分明的小机制配合工作：

| 机制 | 数据结构与位置 | 实际作用 | 它**不是**什么 |
| :--- | :--- | :--- | :--- |
| **单次批量并发池** | `mapWithConcurrency`（[concurrency.ts](../../packages/core/src/core/concurrency.ts)） | 限制单次批量操作（如一次删除 100 个文件）同时发出的请求数（默认 4 并发），防止打爆后端或浏览器 | 不负责把多个独立操作排成串行队列 |
| **进行中操作登记表** | `state.pendingOperations`（[state.ts](../../packages/core/src/core/store/state.ts)） | 记录每个尚未结束的写操作及其所属的 `locationId`，用于界面展示忙碌状态，以及判断某盘是否正在写入 | 不参与调度执行顺序 |
| **按盘延迟刷新清单** | `ctx.deferredInvalidations: Map<locationId, Set<path>>`（[context.ts](../../packages/core/src/core/store/context.ts)） | 某盘正在写文件时，暂存并去重期间收到的 `watch` 变更目录，等本盘写操作全部结束后统一处理 | 不是文件写入队列，只管理**缓存刷新时机** |

用一句话区分：它不是操作系统或下载器那种“排队执行磁盘写入”的任务队列，而是前端缓存层的**按盘刷新合并暂存袋**——只管什么时候刷新缓存，不接管磁盘调度。

---

## 四、多盘隔离的核心规则与运转流程

当一个 `<FileExplorer />` 实例同时挂载多个位置（例如本地盘 A、云盘 B，用户随时可以切换）时，所有异步状态必须严格遵守一条铁律：

> **A 盘的任何异步写操作和变更通知，绝不影响 B 盘的适配器调用、缓存内容或刷新时机；已移除或已更换适配器的盘，不再接收旧操作的缓存回写。**

```mermaid
flowchart TD
    A["用户发起写操作（启动时锁定 locationId 与 adapter）"] --> B["登记到 pendingOperations（携带 locationId）"]
    B --> C["使用锁定的 adapter 按并发上限执行子任务"]
    C --> D{"操作结束时，原盘与适配器是否仍在？"}
    D -- "已被移除或更换" --> E["仅移除 pendingOperations 记录，清空该盘延迟清单，不回写缓存"]
    D -- "仍然有效" --> F["更新该盘 cache（仅当前盘同步更新选中/焦点态）"]
    F --> G{"该盘是否还有其他未结束的写操作？"}
    G -- "有" --> H["把受影响目录放回该盘的 deferredInvalidations"]
    G -- "没有" --> I["合并受影响目录与该盘 deferredInvalidations，调用 invalidate(paths, locationId)"]
    I --> J{"locationId 是否为当前激活盘？"}
    J -- "是" --> K["当前目录与已展开目录立即重拉，其余已缓存目录标记为过期"]
    J -- "否（后台盘）" --> L["该盘受影响的已缓存目录统一标记为过期，下次切回时自动重拉"]
```

### 四个典型边界场景

1. **A 盘写操作期间切到 B 盘，B 盘收到 `watch` 通知**
   `subscribeWatch` 检查的是 `hasPendingOperationsFor(state, "b")`，结果为 `false`。B 盘不受 A 盘影响，立刻重新加载最新列表。
2. **A 盘批量操作中途切到 B 盘**
   `runOperation` 在启动时就已经把 A 盘的 `adapter` 锁定并传给每个子任务。即使操作中途切到 B 盘，剩余子任务依然调用 A 盘适配器，不会错改 B 盘文件。
3. **A 盘在后台完成写操作，稍后用户切回 A 盘**
   A 盘写操作结束时发现用户当前在 B 盘，不会在后台发无用的 `list()` 请求，而是通过 `invalidate(paths, "a")` 将 A 盘受影响目录标记为 `stale: true`。等用户切回 A 盘进入该目录时，`loadDirectory` 检测到 `stale: true` 会自动重新拉取最新数据。
4. **A 盘写操作尚未结束，外部通过 `setLocations` 移除了 A 盘或替换了适配器**
   `setLocations` 会立刻清理 A 盘的延迟刷新清单；等旧操作最终返回时，提交阶段发现原盘已不在或适配器已换，只清理 `pendingOperations` 记录，不再往 `state.cache` 写回孤儿缓存。同时 `createFile` / `createDirectory` 等单条操作仍会正常返回适配器创建出的条目对象，不会误报错误。

---

## 五、相关源码与测试索引

- 状态定义（`PendingOperation.locationId`）：[packages/core/src/core/store/state.ts](../../packages/core/src/core/store/state.ts)
- 运行时上下文与按盘延迟辅助函数：[packages/core/src/core/store/context.ts](../../packages/core/src/core/store/context.ts)
- 支持指定盘的缓存失效与后台盘过期标记：[packages/core/src/core/store/cache.ts](../../packages/core/src/core/store/cache.ts)
- `watch` 订阅与 `setLocations` 清理：[packages/core/src/core/store/navigation.ts](../../packages/core/src/core/store/navigation.ts)
- 适配器锁定与写操作执行管线：[packages/core/src/core/store/operations.ts](../../packages/core/src/core/store/operations.ts)
- 多盘并发、切盘与删盘边界单元测试：[packages/core/tests/core/store/storeEdgeCases.test.ts](../../packages/core/tests/core/store/storeEdgeCases.test.ts)

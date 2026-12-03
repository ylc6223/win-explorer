# 数据 adapter

## 数据源选择

- MemoryAdapter：临时数据与演示，参数见 src/adapters/memory/memoryAdapter.ts。
- createSessionStorageAdapter/createLocalStorageAdapter：浏览器持久化，在浏览器中创建，指定独立 key。
- FileSystemAccessAdapter：先检查 isSupported()；用户手势触发目录选择，再传 `{ root }`，参考 demo 08。
- S3Adapter：使用专用子路径，检查该版本构造参数和 AWS SDK 依赖，不猜测配置字段。
- 自定义后端：实现 FileSystemAdapter；只实现真实支持的方法，方法存在本身就是能力信号。
- readOnlyAdapter：隐藏写方法的只读视图；后端授权由应用后端落实。

## 契约与陷阱

list 是唯一必需方法，接收 path 与可选 `{ signal, cursor }`，返回 `{ items, cursor? }`。下页原样传递 cursor，最后一页省略，避免重复或无限 loadMore。

FileItem 必需 path/name/kind。path 是身份，根 `/`，其余如 `/Documents/a.txt`，无末尾斜杠；kind 为 file/directory。size 为字节，modifiedAt/createdAt 为 epoch 毫秒，后端额外字段放 meta。后端 id 不替代路径。

显式映射和校验后端 JSON；不要仅用类型断言假装未经验证的响应满足契约。用公开 normalizePath/joinPath 等处理路径，用 URL/URLSearchParams 编码请求参数。

精确方法签名以目标版本 FileSystemAdapter 为准：

- move 同时用于重命名，成功返回新路径的 FileItem。
- delete 对目录递归；createFile 遇到已存在路径报 exists；writeFile 创建或覆盖。
- readFile 返回 Blob；writeFile 接受 Blob 或 string。
- search 接收 query 与 `{ path?, signal? }`，path 限定递归范围。不实现 search 时退回目录内过滤，不保证全数据源搜索。
- watch 返回取消订阅函数；通知 `{ type: "changed", path }` 中 path 是变化的目录。
- 将 signal 传给请求，保留取消语义；不将取消或失败转换成成功的空目录。
- 不在 adapter 为 UI 排序，core 负责排序。

错误用 `new FinderError(code, message, { path, cause })`。code 为 not_found、exists、permission、unsupported、aborted、unknown；按实际后端语义映射，不将全部错误归为 unknown。

不要为不支持的操作添加只抛 unsupported 的占位方法，否则会错误启用能力。UI 通过 action/store 写入；后端独立变化时用 watch 或公开刷新方式更新缓存。

## 验证

检查根/深层路径、空目录、取消、分页结束、网络与权限错误、支持的写操作及刷新结果。深入验证可参考仓库 src/adapters/testing/ 的契约测试，但它不是 npm 公开测试工具入口。

权威源码：[types.ts](https://github.com/marimo-team/react-finder/blob/1b6f717c8a3a6460235a5dbc09b629072dd7797a/src/core/types.ts)、[capabilities.ts](https://github.com/marimo-team/react-finder/blob/1b6f717c8a3a6460235a5dbc09b629072dd7797a/src/core/capabilities.ts)、[errors.ts](https://github.com/marimo-team/react-finder/blob/1b6f717c8a3a6460235a5dbc09b629072dd7797a/src/core/errors.ts)。

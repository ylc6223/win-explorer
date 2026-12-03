---
name: react-finder
description: 在 React 项目中接入和定制 @marimo-team/react-finder 文件浏览器，实现列表、网格、表格、目录树、文件选择器、搜索、拖放及后端 adapter。用户指定 react-finder 或该 npm 包时使用；普通上传或其他文件树库不适用。
---

# React Finder 接入

帮助用户在现有应用中使用 react-finder，沿用应用的包管理器、样式和错误展示方式。

## 版本与参考

知识核对于上游提交 `1b6f717c8a3a6460235a5dbc09b629072dd7797a`，package.json 为 0.1.0，核对日期 2026-11-17。先检查目标项目锁文件和已安装类型；不假定上游 main 与 npm 或目标版本一致，存在差异时以目标版本为准。

- 初次接入与基础代码：读 [references/integration.md](references/integration.md)。
- 目录树、表格、选择器、虚拟化、搜索与拖放：读 [references/demo-guide.md](references/demo-guide.md)，只查看对应 demo。
- 数据源、后端契约、错误与分页：读 [references/adapters.md](references/adapters.md)。

## 实施规则

1. 先确定数据源与布局。没有后端时可用明确标注的 MemoryAdapter 演示；已有接口时按真实接口实现 adapter，不虚构服务。
2. 库不提供 CSS；用项目样式响应 data-* 状态。基于 react-aria-components 的组件已经处理选择、键盘和可访问性交互，不另写重复逻辑。
3. Finder 提供上下文；集合的 children 接收 FileItem 并返回 Finder.Item。重命名输入位于该 Item 的 isEditing 分支。
4. adapter/locations 保持稳定身份。模块级可变 demo 实例不应照搬为服务器上的用户共享数据；按应用生命周期惰性初始化。
5. adapter 与 locations 二选一。外部 store 在挂载时确定，初始路径/location、onError、onOperation 传给 createFinderStore；调用方负责外部 store 的生命周期。
6. UI 写操作通过 Finder action 或公开 store actions 完成，保持缓存一致。不要直接调用 adapter 修改文件后假定目录缓存会同步。
7. 使用 npm 公开导出；S3Adapter 仅从 `@marimo-team/react-finder/adapters/s3` 导入。不依赖 src 内部模块。

## 验证与交付

运行目标应用已有的类型检查与相关检查；交互改变时验证本次涉及的目录导航、选择、空/加载/错误状态及新增操作。虚拟化检查实际滚动和条目尺寸；真实 adapter 检查取消、分页、失败反馈和操作后刷新。按需增加验证行为的测试。

汇报改动、验证结果和仍需接入的数据功能；未运行应用时明确说明。不要把静态结构验证说成运行验证。

## 追溯源码

仓库：https://github.com/marimo-team/react-finder 。优先读取已有 checkout，或按需获取对应版本；本 skill 不依赖创建时的本地克隆路径。公开导出见 src/index.ts，adapter 类型见 src/core/types.ts，初始化与生命周期见 src/components/FinderRoot.tsx，组合用法见 demo/demos/registry.ts 与对应示例。

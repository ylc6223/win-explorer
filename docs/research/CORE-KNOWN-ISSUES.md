# Core 已知问题与复核方法

本次记录基于 Core 版本 `2eb8d2a`。五项均已在独立的内存数据上复现，证据为 L3，尚未修复。实验室验证的是 Core 的行为，不能据此断言宿主界面或真实服务器已经出现相同故障。后续进度归入对应的里程碑计划。

## 怎样独立复核

在仓库根目录使用项目指定的 Node 22 和 pnpm，首次运行先安装依赖。命令会重新构建 Core。全量运行打印两组最终状态，指定编号还会列出每一步。

```sh
pnpm core:diagnose
pnpm core:diagnose C03
```

每次都创建独立的 MemoryAdapter 和 Store。PASS 表示满足预期，FAIL 表示观察到偏差，ERROR 表示实验未能得出结论。诊断脚本分别以 0、1、2 表示全部通过、存在偏差、实验异常。当前基线为复现组 5 项 FAIL、对照组 5 项 PASS，因此全量命令返回 1。若构建失败或没有输出场景结果，先排查执行环境。诊断独立于日常 CI。

运行 `pnpm dev`，使用终端显示的 Playground 地址，进入「基础资产 → Core 实验室」（默认 [本地入口](http://localhost:5178/#/core-lab)）。修改 Core 后重新构建并重启开发服务。先点「下一步」，观察文件内容、缓存、Core 可见条目和 Store 字段。点操作记录回看快照。运行完复现组后切到对照组再运行，两个结果会同时保留。切换场景或重置会丢弃本次内存数据。

建议先看 C03。逐步执行到选中 x 时查看 selectedPaths，再点「允许新建返回」。也可在开始前设置延迟，或者在请求等待期间模拟失败。主动注入失败仅用于观察异常，不计入正常复现结论。

[五项共用实验与判定条件](../../apps/playground/src/core-lab/scenarios.ts) · [命令行入口](../../scripts/core-diagnose.mjs) · [页面入口](../../apps/playground/src/pages/CoreLabPage.tsx) · [AI 验证 SOP](../../.agents/skills/bug-investigation/SKILL.md)

## C01　分页上传覆盖同名文件

[upload](../../packages/core/src/core/store/operations.ts) 通过已加载的名称去重，再调用可覆盖的 writeFile。A 中依次创建 a、b，b 内容为 OLD。每页只取一项，上传内容为 NEW 的 b。预期保留 OLD 并另存 NEW。实际 /b 变成 NEW。对照组加载完整目录，/b 保持 OLD，/b (1) 为 NEW。核对内存文件内容，不能只看返回的成功路径。

当前未发现主界面直接调用此上传入口。接入上传前确认仅提供 writeFile 的适配器如何处理同名文件。

## C02　替换数据源后旧剪贴板可能移动新数据源文件

[setLocations](../../packages/core/src/core/store/navigation.ts) 替换适配器后，[paste](../../packages/core/src/core/store/clipboard.ts) 按位置 ID 判断来源。在 A 剪切 /x，再以同 ID 挂载 B，粘贴到 /dir。预期 B 的 /x 留在原位。实际 A 的 /x 未动，B 的 /x 移到了 /dir/x。改用不同 ID 后，Core 拒绝跨位置粘贴。

## C03　异步新建完成后改写其他目录选区

[newFile](../../packages/core/src/actions/actions.ts) 等待创建完成后调用 selectSingle 和 startEditing。预载 /dir，暂缓根目录创建请求，进入 /dir 并选中 x，再放行创建。预期选区和焦点保持 /dir/x，编辑路径为空。实际目录仍为 /dir，选区和编辑路径却指向 /untitled.txt。先完成创建再导航时符合预期。

两套主界面均使用新建命令，建议优先在实际文件列表复核。当前脚本验证 newFile，尚未单独验证 newFolder。

## C04　新数据源仍有旧搜索结果

[setLocations](../../packages/core/src/core/store/navigation.ts) 同 ID 换源后查看 [搜索状态](../../packages/core/src/core/store/search.ts)。先在 A 搜索 old，等结果出现，再挂载仅有 /new 的 B。预期不再保留旧命中。实际缓存只有 /new，search.results 仍含 /old，Core 可见列表为空。换用不同 ID 后不再保留旧命中。本例验证已完成搜索，不覆盖请求晚到。

## C05　删除历史中的较早位置后索引偏移

[setLocations](../../packages/core/src/core/store/navigation.ts) 过滤历史后沿用旧索引并限制上界。依次访问 A、B、C，后退到 B，再移除 A。预期历史为 B、C，索引 0 指向 B，下一项为 C。实际索引 1 指向 C。对照组保留 A，当前记录与实际位置一致。

C02、C04、C05 均涉及动态挂载。当前两个 React 组件通过更换 key 重建实例，未发现直接调用 setLocations 的主界面入口。建议在接入动态挂载或独立发布 Core 前处理。修复后按 SOP 重放相同实验，将稳定断言纳入 Core 正式测试。

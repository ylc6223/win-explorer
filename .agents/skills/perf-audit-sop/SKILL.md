---
name: perf-audit-sop
description: >-
  Win Explorer 交互流畅度与主线程性能测量 SOP。当用户反馈页面卡顿、拖动框选/滚动掉帧、
  需要量化优化前后的帧率与主线程布局/脚本开销、或复测性能回归时使用。
  通过内置 Playwright + Chrome CDP 脚本一键采集 FPS、最慢单帧、强制布局次数与脚本耗时。
---

# Win Explorer 交互性能测量 SOP

本 Skill 将“感觉卡顿”转化为可重复、可对比的客观指标，用于定位渲染瓶颈与验证优化效果。

---

## 一、一键测量命令

运行前如需测试最新代码，先执行 `pnpm -r build`（或直接连运行中的 `pnpm dev`）。

```sh
# 1. 默认：连生产构建预览（自动复用或临时拉起 5178），跑框选全套对比场景
node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs

# 2. 直连正在运行的开发服务（复现 pnpm dev + StrictMode 真实体感）并用有头窗口观察
node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs --url http://127.0.0.1:5178 --headed

# 3. 测滚轮滚动或全部场景，自定义 CPU 节流倍率并输出 JSON
node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs --scenario all --cpu-throttle 4 --json
```

### 支持参数
- `--url <url>`：目标 Playground 地址（默认 `http://127.0.0.1:5178`；服务未启动时自动临时启动 `vite preview` 并在结束后自动关闭）
- `--scenario <marquee|scroll|all>`：测试场景（默认 `marquee`）
- `--headed`：以真实有头 Chrome 窗口运行（默认 headless）
- `--cpu-throttle <n>`：附加 CPU 节流对比倍率（默认 `4`）
- `--json`：额外输出 JSON 结果，便于保存基线或做前后对比

---

## 二、标准测量与排查四步法

### 第 1 步：采集基线数据
1. 先跑默认命令，拿到一组跨视图（详细信息 vs 大图标）、跨材质（Mica vs Solid）、高频 120Hz 事件与 CPU 节流的完整基线。
2. 如用户是在 `pnpm dev` 下体感明显掉帧，额外带 `--headed` 复测一次，确认真实窗口与开发模式放大效应。

### 第 2 步：按指标判读定位瓶颈类型

| 异常指标组合 | 典型根因方向 | 重点排查位置 |
| :--- | :--- | :--- |
| `LayoutCount` 接近甚至超过事件次数 | 连续强制同步回流（Layout Thrashing） | 事件回调内一边改样式/状态，一边读 `getBoundingClientRect()` / `offsetHeight` |
| `ScriptDuration` 高，大图标明显轻于详细信息 | 高频事件触发重组件全量 React 重渲染 | `pointermove` / `scroll` 未按 `requestAnimationFrame` 合帧、高频几何状态放在大列表组件 state 中、缺少行级 `React.memo` |
| Mica 明显慢于 Solid，主线程耗时不高 | GPU 合成或大面积滤镜重绘瓶颈 | 检查大面积 `backdrop-filter: blur(...)`、`box-shadow` 或高频重绘层 |
| 生产包正常，仅 `pnpm dev` 严重掉帧 | React 开发模式 + `StrictMode` 放大了原本就过重的渲染热路径 | 同样优先压低 `LayoutCount` 与单次交互的 React 重渲染范围 |

### 第 3 步：记录报告或输出方案
- 排查完成后，将基线数据、根因与两套优化方案（局部最小修补 vs 系统性根因优化）交由用户拍板，或沉淀到 `docs/research/`。

### 第 4 步：优化后同口径复测
- 代码改动后，使用**完全相同的命令参数**重跑一遍，输出「优化前 vs 优化后」对照表（重点核对 `LayoutCount`、`ScriptDurationMs`、`TaskDurationMs`、`minWindowFps` 与 `maxMs`），并运行单测与 E2E 确保无功能回归。

---

## 三、注意事项与避坑清单
1. **不要只看 headless 下的 rAF FPS**：Headless 模式无真实屏幕合成器，rAF 可能依然接近 60 FPS，必须结合 CDP 主线程指标（`LayoutCount`、`RecalcStyleCount`、`ScriptDurationMs`、`TaskDurationMs`）综合判断。
2. **浏览器启动方式**：本机优先使用 `{ channel: "chrome" }`，避免未安装 Playwright 内置 `chrome-headless-shell` 导致启动失败。
3. **沙箱环境说明**：脚本需要访问本机 `127.0.0.1:5178` 并拉起 Chrome，需在允许本地网络与浏览器启动的环境下执行。

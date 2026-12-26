---
name: luban-visual-alignment-sop
description: >-
  LUBAN 版文件管理器的自动化视觉对齐与像素找茬 SOP。当需要让 LUBAN 界面高保真对齐 Figma 产品稿基准截图、
  替换并核对设计稿专属图标、排查 UI 与设计稿不符的问题、或执行 P1~P3 里程碑视觉验收时使用。
  通过 scripts/measure/luban-visual-audit.mts 自动生成三联对比图与 7 区域差异报告，
  由 AI 自主循环修复客观视觉偏差。
---

# LUBAN 视觉对齐自动化 SOP

本 Skill 用于将 LUBAN 版（`@win-explorer/luban-explorer` 与 `@win-explorer/ui/luban`）的 UI 还原流程固化为“拉基准 → 导图标 → 跑体检 → 看三联图 → 修差异 → 再复测”的可重复闭环。

---

## 一、标准命令与产物

运行前先确保最新代码已构建（`pnpm build`），然后执行：

```sh
# 按里程碑范围体检（支持 p1 / p2 / p3 / all）
pnpm visual:audit:luban --scope p1

# 仅复测指定画板
pnpm visual:audit:luban --only A01-default,B05-details
```

脚本会自动检测本地 `5178` 端口（未启动时临时拉起 `vite preview` 并在结束后关闭），以 1:1 尺寸截取 `#/luban-compare` 中渲染的真实 `<LubanFileExplorer />`，并与 `docs/measurements/luban-figma/screenshots/` 做像素比对，在 `test-results/luban-visual-audit/<scope>/` 下产出：

- `SUMMARY.md`：按 **标题栏 / 侧边栏 / 路径搜索栏 / 命令栏 / 内容区 / 预览面板 / 状态栏** 7 个区域统计差异率及相对上一轮变化；
- `report.json`：机器可读的完整差异数据；
- `<stem>/triptych.png`：**横排三联对比图**（左：Figma 基准图｜中：Web 真实组件｜右：红色差异热力图）。

---

## 二、AI 自主闭环四步法（最大 3 轮）

### 第 1 步：跑体检并定位高差异区域
1. 运行 `pnpm visual:audit:luban --scope <scope>`；
2. 读取 `test-results/luban-visual-audit/<scope>/SUMMARY.md`，挑选当前里程碑范围内差异率最高的 2~3 个区域。

### 第 2 步：看三联图并区分 A / B 两类问题
直接打开对应的 `<stem>/triptych.png`，将差异拆分为两类：

| 分类 | 定义与典型例子 | 处理方式 |
| :--- | :--- | :--- |
| **A 类（客观可自修）** | 图标仍非 Figma 设计稿原图、区域宽高/间距/留白/行高偏差、圆角与边框粗细/有无不对、底色/文字色/强调蓝/选中态/悬停态偏差、文字截断或元素错位 | **直接修复**：对照 `docs/measurements/luban-figma/metrics.json` 与 Figma MCP 的 `get_design_context` / 图层属性修改代码 |
| **B 类（明确放过 / 需人工拍板）** | ① 跨平台字体渲染差异（如未安装 `HarmonyOS Sans SC` 时的笔画微差）；② 归属后续里程碑尚未实现的区域；③ 演示数据差异与通用架构取舍 | **记录为 B 类例外**，不强刷 `0%` 像素差异 |

### 第 3 步：修完即全量复测
1. 严格在 `packages/ui/src/icons/luban/`、`packages/ui/src/components/luban/`、`packages/ui/src/styles/luban/` 和 `packages/luban-explorer/` 内修复；
2. 跑通 `pnpm build`、`pnpm typecheck`、`pnpm test`、`pnpm exec biome check packages apps`；
3. 重跑 `pnpm visual:audit:luban --scope <scope>`，核对目标区域差异率是否下降、且未改坏其他画板（尤其同时检查 `A01-default`、`A05-preview-detail`、`B05-details` 与 `I01-embedded`）。

### 第 4 步：收敛与汇报
满足以下任一条件即停止自动循环：
- 当前里程碑内所有可识别的 A 类差异已修完；
- 连续两轮降幅均 `< 0.3%`；
- 达到单次 3 轮上限。

汇报内容包含：修复前后区域差异率对比、本次具体修了什么、剩余 B 类例外清单与三联图路径。

---

## 三、红线约束
- **严禁在 LUBAN 代码中引入 Win11 图标或 `@fluentui/react-icons`**（`tests/boundaries.test.ts` 会自动拦截）；
- **严禁混用 Win11 的 `--we-*` 变量、`we:` 类名或修改 `packages/file-explorer/` 与 `packages/ui/src/components/ui/`**；
- **严禁为了压低差异率而在组件本体写死演示业务文案**（如具体用户名、网络共享路径或写死“WebApp Pro”）。

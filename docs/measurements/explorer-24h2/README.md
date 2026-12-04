# Windows 11 资源管理器基准截图清单（最简版）

> 目的：为 Web 复刻提供像素级对照基准。截图放入本目录的 `screenshots/`，后续由脚本自动提取尺寸与颜色，并用于 Playground 叠图对比。

---

## 一、准备（约 10 分钟，只做一次）

### 1. 系统设置
| 项目 | 设置 |
|---|---|
| 系统版本 | Windows 11 24H2（记下 `winver` 显示的 Build 号，填到文末） |
| 显示缩放 | **100%**（设置 → 系统 → 屏幕 → 缩放） |
| 分辨率 | ≥ 1920×1080 |
| 主题 | 浅色；强调色保持默认（自动 / 默认蓝） |
| 透明效果 | 开启（设置 → 个性化 → 颜色） |
| 紧凑视图 | **关闭**（文件夹选项 → 查看 → “减小项之间的间距（紧凑视图）”不勾选） |
| 系统语言 | 简体中文 |

### 2. 创建统一的测试目录
在 PowerShell 中运行，生成与 Web 端 Mock 数据一致的测试文件夹：

```powershell
$root = "$env:USERPROFILE\Desktop\WE-Test"
New-Item -ItemType Directory -Force -Path $root | Out-Null
"文档","图片","项目资料\2026\设计稿\终版","空文件夹" | ForEach-Object {
  New-Item -ItemType Directory -Force -Path (Join-Path $root $_) | Out-Null
}
@{
  "需求说明.docx"=20KB; "预算表.xlsx"=48KB; "汇报.pptx"=1MB; "说明.txt"=2KB;
  "截图.png"=300KB; "照片.jpg"=2MB; "安装包.zip"=15MB; "会议录音.mp3"=4MB;
  "演示视频.mp4"=30MB; "这是一个非常非常长的文件名用于测试换行与截断效果.pdf"=512KB
}.GetEnumerator() | ForEach-Object {
  $f = Join-Path $root $_.Key
  $fs = [IO.File]::Create($f); $fs.SetLength($_.Value); $fs.Close()
}
```

### 3. 固定窗口尺寸（每次截图前运行一次）
打开 `WE-Test` 文件夹后运行，把资源管理器窗口固定为 **1280×800**：

```powershell
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W { [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string t);
[DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r); }
"@
[W]::MoveWindow([W]::FindWindow("CabinetWClass", $null), 100, 100, 1280, 800, $true)
```

### 4. 截图方法
- **普通截图**：`Win + Shift + S` → 选择“窗口”模式 → 点击资源管理器窗口。
- **需要悬停、菜单或拖拽的截图**：打开“截图工具”应用 → 设置 **延时 5 秒** → 点“新建”后摆好状态等待截图（用“窗口”或“全屏”模式）。
- 一律保存为 **PNG**，按下表的文件名命名。

---

## 二、截图清单（浅色 15 张 + 深色 4 张 + 紧凑 2 张）

### 浅色主题（15 张）

| 文件名 | 画面 | 怎么摆 |
|---|---|---|
| `01-details.png` | 详细信息视图，无选中 | 进入 `WE-Test`，查看 → 详细信息；鼠标移出窗口 |
| `02-details-select-hover.png` | 选中 1 项 + 悬停另 1 项 | 单击“预算表.xlsx”，延时截图期间把鼠标停在“汇报.pptx”上 |
| `03-details-inactive.png` | 多选 + 窗口失焦 | Ctrl 选中 3 个文件，然后单击桌面让窗口失去焦点 |
| `04-large-icons.png` | 大图标视图 | 查看 → 大图标；单击选中那个超长文件名的 PDF |
| `05-navpane-deep.png` | 导航窗格展开多级 | 左侧导航逐级展开到 `项目资料\2026\设计稿\终版`，鼠标悬停在“设计稿”上（延时截图） |
| `06-address-edit.png` | 地址栏编辑态 | 单击地址栏右侧空白处，进入文本编辑状态 |
| `07-breadcrumb-dropdown.png` | 面包屑下拉 | 进入“终版”文件夹，点击地址栏中“2026”后面的 `>` 箭头（延时、全屏模式） |
| `08-new-menu.png` | “新建”下拉菜单 | 点击命令栏“新建”（延时、全屏模式） |
| `09-context-menu.png` | 右键菜单 + 子菜单 | 右键“说明.txt”，鼠标停在“打开方式”上展开子菜单（延时、全屏模式） |
| `10-rename.png` | 重命名编辑态 | 选中“需求说明.docx”，按 F2 |
| `11-marquee.png` | 框选矩形 | 在文件列表空白处按住鼠标拖出选框，延时截图期间保持按住不放 |
| `12-tabs.png` | 多标签页 | Ctrl+T 新建到共 3 个标签，鼠标悬停在第 2 个标签上（延时） |
| `13-narrow.png` | 窄窗口 | 把窗口拖窄到约 700px 宽，命令栏出现“...”溢出按钮 |
| `14-details-pane.png` | 详细信息窗格 | 选中“照片.jpg”，按 `Alt + Shift + P` 打开详细信息窗格 |
| `15-empty.png` | 空文件夹 | 进入“空文件夹” |

### 深色主题（4 张）
切换到深色主题后，重拍 01、05、09、12，文件名加 `dark-` 前缀：
`dark-01-details.png`、`dark-05-navpane-deep.png`、`dark-09-context-menu.png`、`dark-12-tabs.png`

### 紧凑视图（2 张）
切回浅色主题并**开启**紧凑视图，重拍 01、05，文件名加 `compact-` 前缀：
`compact-01-details.png`、`compact-05-navpane-deep.png`

---

## 三、完成后

1. 把全部截图放进 `docs/measurements/explorer-24h2/screenshots/`。
2. 在下面填写环境信息：

```text
Build 号：Windows 11 26H2，10.0.26300.9974（经确认允许本轮使用）
截图日期：2026-12-03
是否为虚拟机（Parallels / VMware / 实体机）：VMware
显示环境：2560×1600，简体中文，采集时资源管理器窗口有效 DPI 为 96（100%）
```

实时调整缩放后，`WindowMetrics\AppliedDPI` 仍返回会话原值 144。PNG 尺寸和窗口 DPI 均按当前显示设置取得，JSON 同时记录 `Dpi` 和 `RegistryAppliedDpi`。

在满足上表条件的交互式 PowerShell 窗口中，从仓库根目录运行 `./scripts/capture/capture-explorer.ps1`。可用 `-Only` 指定一组待重拍的文件名（省略扩展名）。按已确认的版本例外复拍本轮时，传入 `-AllowDifferentWindowsVersion`。

截图与同名 `uia/*.json` 一一对应。控件的 `BoundingRectangle` 以窗口可见边界左上角为原点。全屏 PNG 的坐标可用 JSON 中的 `Window` 和 `Image` 原点换算。原生导航树通过 MSAA 暴露的项目用 `Source: MSAA` 标记。

自检备注：浅色 12-tabs.png 已确认光标位于第二个标签页内，但截图中的悬停底色难以与标题栏背景区分。深色对应截图的悬停底色可辨。深层导航图保留原生窗格宽度，部分名称被截断，完整名称可查同名 JSON。

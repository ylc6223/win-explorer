import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../", import.meta.url));
const BASE_URL = process.env.EXPLORER_E2E_URL ?? "http://127.0.0.1:5178";
const EXPLORER_URL = new URL("#/explorer", BASE_URL).href;
const COMPARE_URL = new URL("#/compare", BASE_URL).href;

async function isServerAlive(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensurePreviewServer(baseUrl) {
  if (await isServerAlive(baseUrl)) {
    return null;
  }
  const parsed = new URL(baseUrl);
  const port = parsed.port || "5178";
  const host = parsed.hostname || "127.0.0.1";
  const distIndex = join(root, "apps", "playground", "dist", "index.html");
  if (!existsSync(distIndex)) {
    throw new Error(
      `未检测到运行中的 Playground 服务 (${baseUrl})，且尚未构建 apps/playground/dist。请先运行 pnpm build。`
    );
  }

  const child = spawn(
    "pnpm",
    [
      "--filter",
      "@win-explorer/playground",
      "exec",
      "vite",
      "preview",
      "--host",
      host,
      "--port",
      port,
      "--strictPort",
    ],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  let stderr = "";
  child.stderr?.on("data", (chunk) => {
    stderr += String(chunk);
  });

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`临时预览服务启动失败（退出码 ${child.exitCode}）：${stderr.trim()}`);
    }
    if (await isServerAlive(baseUrl)) {
      return async () => {
        child.kill("SIGTERM");
        await new Promise((resolve) => {
          const timer = setTimeout(() => {
            child.kill("SIGKILL");
            resolve();
          }, 3000);
          child.once("exit", () => {
            clearTimeout(timer);
            resolve();
          });
        });
      };
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  child.kill("SIGKILL");
  throw new Error(`等待临时预览服务就绪超时 (${baseUrl})：${stderr.trim()}`);
}

async function launchBrowser() {
  const requestedChannel = process.env.EXPLORER_E2E_CHANNEL;
  try {
    return await chromium.launch({ channel: requestedChannel });
  } catch (error) {
    if (
      !requestedChannel &&
      error instanceof Error &&
      error.message.includes("Executable doesn't exist")
    ) {
      return await chromium.launch({ channel: "chrome" });
    }
    throw error;
  }
}

describe("M4 导航与搜索交互对照 E2E（目录树、侧栏调宽、地址栏编辑、面包屑下拉、搜索、窄屏溢出）", () => {
  let stopServer = null;
  let browser = null;
  let context = null;
  let page = null;

  const explorer = () => page.locator(".we-explorer:visible").first();
  const sidebar = () => explorer().locator('[data-slot="sidebar-nav"]');
  const treeItem = (path) => sidebar().locator(`[role="treeitem"][data-tree-path="${path}"]`);
  const rowByName = (name) =>
    explorer().locator('table[aria-label="文件列表"] tbody tr', { hasText: name }).first();

  before(async () => {
    stopServer = await ensurePreviewServer(BASE_URL);
    browser = await launchBrowser();
  });

  after(async () => {
    await context?.close();
    await browser?.close();
    await stopServer?.();
  });

  beforeEach(async () => {
    await context?.close();
    context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    page = await context.newPage();
    await page.goto(EXPLORER_URL, { waitUntil: "networkidle" });
    await explorer().locator('table[aria-label="文件列表"] tbody tr').first().waitFor();
  });

  it("NAV-01/02/03/04：左侧目录树默认展开根目录、点击箭头懒加载不改当前路径、深层导航自动展开与键盘导航", async () => {
    // 1. 根目录默认展开，只列出文件夹不列出普通文件
    await treeItem("/").waitFor();
    assert.equal(await treeItem("/").getAttribute("aria-expanded"), "true");
    assert.equal(await treeItem("/").getAttribute("aria-selected"), "true");
    await treeItem("/文档").waitFor();
    assert.equal(await treeItem("/示例01-季度复盘报告.docx").count(), 0);

    // 2. 点击“文档”的展开箭头，懒加载并显示“历史归档”，但不改变当前路径
    await sidebar().getByRole("button", { name: "展开 文档" }).click();
    await treeItem("/文档/历史归档").waitFor();
    assert.equal(await treeItem("/").getAttribute("aria-selected"), "true");
    await rowByName("示例01-季度复盘报告.docx").waitFor();

    // 3. 点击“历史归档”行，切换主视图并高亮该节点
    await treeItem("/文档/历史归档").locator("> div").first().click();
    await rowByName("v0.1需求草案.md").waitFor();
    assert.equal(await treeItem("/文档/历史归档").getAttribute("aria-selected"), "true");

    // 4. 回到根目录后，从主视图双击进入 /图片/截图，左侧目录树自动展开祖先并高亮
    await treeItem("/").locator("> div").first().click();
    await rowByName("图片").dblclick();
    await rowByName("截图").dblclick();
    await rowByName("目录树效果.png").waitFor();
    await treeItem("/图片/截图").waitFor();
    assert.equal(await treeItem("/图片").getAttribute("aria-expanded"), "true");
    assert.equal(await treeItem("/图片/截图").getAttribute("aria-selected"), "true");

    // 5. 侧栏键盘导航：ArrowLeft 返回父级“图片”，Home 回到根目录“此电脑”
    await sidebar().focus();
    await page.keyboard.press("ArrowLeft");
    await rowByName("Win11浅色壁纸.png").waitFor();
    assert.equal(await treeItem("/图片").getAttribute("aria-selected"), "true");

    await page.keyboard.press("Home");
    await rowByName("示例01-季度复盘报告.docx").waitFor();
    assert.equal(await treeItem("/").getAttribute("aria-selected"), "true");
  });

  it("NAV-05：侧栏右边缘拖拽调宽受最小边界约束，双击分隔线恢复默认宽度", async () => {
    const resizer = explorer().locator('[data-slot="sidebar-resizer"]');
    const initialBox = await sidebar().boundingBox();
    const resizerBox = await resizer.boundingBox();
    assert.ok(initialBox && resizerBox);

    const startX = resizerBox.x + resizerBox.width / 2;
    const startY = resizerBox.y + resizerBox.height / 2;

    // 向右拖动 100px
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 100, startY, { steps: 6 });
    await page.mouse.up();

    const widenedBox = await sidebar().boundingBox();
    assert.ok(widenedBox);
    assert.ok(
      widenedBox.width >= initialBox.width + 80,
      `预期侧栏加宽约 100px，实际从 ${initialBox.width} 变为 ${widenedBox.width}`
    );

    // 大幅向左拖动，断言不会小于最小宽度 120px
    const nextResizerBox = await resizer.boundingBox();
    assert.ok(nextResizerBox);
    await page.mouse.move(nextResizerBox.x + nextResizerBox.width / 2, startY);
    await page.mouse.down();
    await page.mouse.move(nextResizerBox.x - 260, startY, { steps: 6 });
    await page.mouse.up();

    const minBox = await sidebar().boundingBox();
    assert.ok(minBox);
    assert.ok(
      minBox.width >= 119 && minBox.width <= 125,
      `预期侧栏受最小宽度 120px 约束，实际为 ${minBox.width}`
    );

    // 双击分隔线恢复默认宽度 154px
    await resizer.dblclick();
    const resetBox = await sidebar().boundingBox();
    assert.ok(resetBox);
    assert.ok(
      Math.abs(resetBox.width - initialBox.width) <= 2,
      `预期双击恢复默认宽度 ${initialBox.width}，实际为 ${resetBox.width}`
    );
  });

  it("NAV-06/07/08：地址栏编辑态支持空白点击与快捷键，支持路径校验、反斜杠规范化与 Esc 取消", async () => {
    // 1. 点击地址栏右侧空白区进入编辑态
    const nav = explorer().getByRole("navigation", { name: "地址栏" });
    const navBox = await nav.boundingBox();
    assert.ok(navBox);
    await page.mouse.click(navBox.x + navBox.width - 24, navBox.y + navBox.height / 2);

    const input = explorer().getByRole("textbox", { name: "地址栏路径输入" });
    await input.waitFor();
    assert.equal(await input.inputValue(), "/");

    // 2. 输入不存在路径按 Enter，保留输入与焦点并弹出容器内错误轻提示
    await input.fill("/不存在的路径");
    await input.press("Enter");
    await explorer().locator('[data-slot="win-toast-item"]').waitFor();
    assert.equal(await input.inputValue(), "/不存在的路径");
    await rowByName("示例01-季度复盘报告.docx").waitFor();

    // 3. 输入带反斜杠的有效路径按 Enter，规范化并跳转
    await input.fill("\\文档\\历史归档");
    await input.press("Enter");
    await input.waitFor({ state: "detached" });
    await rowByName("v0.1需求草案.md").waitFor();

    // 4. Alt+D 再次进入编辑态，按 Esc 取消并恢复面包屑
    await explorer().locator('[data-slot="explorer-content"]').focus();
    await page.keyboard.press("Alt+d");
    await input.waitFor();
    assert.equal(await input.inputValue(), "/文档/历史归档");
    await input.press("Escape");
    await input.waitFor({ state: "detached" });
    await nav.waitFor();
  });

  it("NAV-09：面包屑箭头下拉展示子目录并加粗当前分支", async () => {
    // 1. 先进入 /文档/历史归档
    await rowByName("文档").dblclick();
    await rowByName("历史归档").dblclick();
    await rowByName("v0.1需求草案.md").waitFor();

    // 2. 点击“此电脑”后的 > 箭头，验证“文档”加粗并可直接跳转“图片”
    await explorer().getByRole("button", { name: "展开 此电脑" }).click();
    const docsMenuItem = page.getByRole("menuitem", { name: "文档" });
    await docsMenuItem.waitFor();
    assert.ok(
      (await docsMenuItem.getAttribute("class"))?.includes("we:font-semibold"),
      "当前路径所在的分支项应加粗显示"
    );
    await page.getByRole("menuitem", { name: "图片" }).click();
    await rowByName("Win11浅色壁纸.png").waitFor();

    // 宽窗口中也要能通过深层目录的箭头跳转。
    await page.goto(COMPARE_URL, { waitUntil: "networkidle" });
    await page.locator("#compare-reference").selectOption("07-breadcrumb-dropdown.png");
    const compareExplorer = page.locator(".compare-canvas .we-explorer").first();
    await compareExplorer.getByText("此文件夹为空。").waitFor();

    await compareExplorer.getByRole("button", { name: "展开 2026" }).click();
    await page.getByRole("menuitem", { name: "设计稿" }).click();
    await compareExplorer.locator("tbody tr", { hasText: "终版" }).waitFor();
  });

  it("NAV-10：在固定窄窗口进入五层目录，可以从更多路径跳回根目录", async () => {
    await page.goto(COMPARE_URL, { waitUntil: "networkidle" });
    await page.locator("#compare-reference").selectOption("13-narrow.png");
    const host = page.locator(".compare-canvas .we-explorer").first();
    await host.locator("tbody tr", { hasText: "项目资料" }).waitFor();
    await host.locator('[data-slot="explorer-content"]').focus();
    await page.keyboard.press("Alt+d");
    const input = host.getByRole("textbox", { name: "地址栏路径输入" });
    await input.fill("/WE-Test/项目资料/2026/设计稿/终版");
    await input.press("Enter");
    await host.getByText("此文件夹为空。").waitFor();

    const nav = host.getByRole("navigation", { name: "地址栏" });
    await nav.getByRole("button", { name: "终版", exact: true }).waitFor();
    await nav.getByRole("button", { name: "更多路径" }).click();
    await page.getByRole("menuitem", { name: "此电脑" }).click();
    await host.locator("tbody tr", { hasText: "WE-Test" }).waitFor();
  });

  it("NAV-10：连续拉伸窗口时保留当前目录，拉宽后恢复完整路径", async () => {
    const nav = explorer().getByRole("navigation", { name: "地址栏" });
    const more = nav.getByRole("button", { name: "更多路径" });
    const edge = await page.locator('[data-direction="e"]').boundingBox();
    assert.ok(edge);
    const x = edge.x + edge.width / 2;
    const y = edge.y + edge.height / 2;
    const drag = async (from, to) => {
      await page.mouse.move(from, y);
      await page.mouse.down();
      await page.mouse.move(to, y, { steps: 12 });
      await page.mouse.up();
    };

    await drag(x, x - 780);
    await rowByName("文档").dblclick();
    await rowByName("历史归档").dblclick();
    await rowByName("v0.1需求草案.md").waitFor();
    const current = nav.getByRole("button", { name: "历史归档", exact: true });
    await more.waitFor();
    assert.deepEqual(await nav.locator("[data-we-crumb-id]").allTextContents(), ["历史归档"]);
    assert.ok(await current.locator("span").evaluate((el) => el.scrollWidth <= el.clientWidth));

    await drag(x - 780, x);
    await more.waitFor({ state: "detached" });
    assert.deepEqual(await nav.locator("[data-we-crumb-id]").allTextContents(), [
      "此电脑",
      "文档",
      "历史归档",
    ]);
    await drag(x, x - 780);
    await more.click();
    assert.deepEqual(await page.getByRole("menuitem").allTextContents(), ["此电脑", "文档"]);
    await page.getByRole("menuitem", { name: "文档" }).click();
    await rowByName("季度预算表.xlsx").waitFor();
  });

  it("NAV-11/12：顶部搜索框支持 Ctrl/Cmd+F 聚焦、防抖搜索、无结果提示、Esc 清空与切换目录自动退出", async () => {
    const searchInput = explorer().getByRole("textbox", { name: "搜索" });
    await explorer().locator('[data-slot="explorer-content"]').focus();

    // 1. Ctrl/Cmd+F 聚焦搜索框
    await page.keyboard.press("ControlOrMeta+f");
    assert.equal(await searchInput.evaluate((el) => document.activeElement === el), true);

    // 2. 输入关键词防抖搜索，显示匹配文件并同步状态栏
    await searchInput.fill("季度预算");
    await rowByName("季度预算表.xlsx").waitFor();
    await explorer().locator("footer").getByText("1 个项目").waitFor();

    // 3. 输入无匹配关键词，显示空结果文案
    await searchInput.fill("完全不存在的关键字xyz999");
    await explorer().getByText("没有与搜索条件匹配的项。").waitFor();

    // 4. 按 Esc 清空搜索并恢复根目录列表
    await searchInput.press("Escape");
    assert.equal(await searchInput.inputValue(), "");
    await rowByName("示例01-季度复盘报告.docx").waitFor();

    // 5. 再次搜索后点击目录树切换目录，搜索自动清空
    await searchInput.fill("季度预算");
    await rowByName("季度预算表.xlsx").waitFor();
    await treeItem("/图片").locator("> div").first().click();
    await rowByName("Win11浅色壁纸.png").waitFor();
    assert.equal(await searchInput.inputValue(), "");
  });

  it("NAV-14：窄容器下命令栏自动收纳进 ... 更多菜单且操作可用，拉宽后自动还原", async () => {
    // 将视口收窄到 620px，确保命令栏放不下全部按钮
    await page.setViewportSize({ width: 620, height: 780 });

    const commandBar = explorer().locator('[data-slot="command-bar"]');
    const moreBtn = commandBar.getByRole("button", { name: "查看更多" });

    // 等待溢出收纳生效：“查看”按钮不再直接挂在命令栏中，“查看更多”变为可用
    await page.waitForFunction(() => {
      const bar = document.querySelector('.we-explorer [data-slot="command-bar"]');
      if (!bar) return false;
      const viewBtn = bar.querySelector('button[title="查看"]');
      const overflowBtn = bar.querySelector('button[aria-label="查看更多"]');
      return !viewBtn && overflowBtn && !overflowBtn.hasAttribute("disabled");
    });

    // 验证导航栏和命令栏均无横向溢出
    const overflowMetrics = await explorer().evaluate((el) => {
      const bar = el.querySelector('[data-slot="command-bar"]');
      const navRow = bar?.previousElementSibling;
      return {
        commandOverflow: bar ? bar.scrollWidth - bar.clientWidth : 0,
        navOverflow: navRow ? navRow.scrollWidth - navRow.clientWidth : 0,
      };
    });
    assert.ok(
      overflowMetrics.commandOverflow <= 1,
      `命令栏不应横向溢出: ${overflowMetrics.commandOverflow}`
    );
    assert.ok(
      overflowMetrics.navOverflow <= 1,
      `导航栏不应横向溢出: ${overflowMetrics.navOverflow}`
    );

    // 点击“查看更多”并通过收纳的“查看”子菜单切换为大图标视图
    await moreBtn.click();
    const viewSubTrigger = page.getByRole("menuitem", { name: "查看" });
    await viewSubTrigger.waitFor();
    await viewSubTrigger.hover();
    const largeIconsItem = page.getByRole("menuitemradio", { name: "大图标" });
    await largeIconsItem.waitFor();
    const largeIconsBox = await largeIconsItem.boundingBox();
    assert.ok(largeIconsBox);
    await page.mouse.move(
      largeIconsBox.x + largeIconsBox.width / 2,
      largeIconsBox.y + largeIconsBox.height / 2,
      { steps: 5 }
    );
    await page.mouse.click(
      largeIconsBox.x + largeIconsBox.width / 2,
      largeIconsBox.y + largeIconsBox.height / 2
    );
    await explorer().locator('ul[data-slot="large-icons-list"]').waitFor();

    // 将视口恢复宽屏，确认“查看”按钮自动还原回命令栏
    await page.setViewportSize({ width: 1440, height: 900 });
    await commandBar.locator('button[title="查看"]').waitFor();
  });

  it("WIN-01：八方向拉伸固定对边，移动后最大化再还原保留原位置和大小", async () => {
    const frame = page.locator('[data-slot="win-window-frame"]');
    const grip = (direction) => frame.locator(`[data-direction="${direction}"]`);
    const initial = await frame.boundingBox();
    assert.ok(initial);
    assert.equal(initial.width, 1280);
    assert.equal(initial.height, 800);

    for (const direction of ["n", "s", "w", "e", "nw", "se", "ne", "sw"]) {
      const before = await frame.boundingBox();
      const handle = await grip(direction).boundingBox();
      assert.ok(before && handle, `缺少 ${direction} 感应区`);
      const x = handle.x + handle.width / 2;
      const y = handle.y + handle.height / 2;
      const dx = direction.includes("w") ? 24 : -24;
      const dy = direction.includes("n") ? 18 : -18;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 3 });
      await page.mouse.up();
      assert.deepEqual(
        await frame.boundingBox(),
        {
          x: before.x + (direction.includes("w") ? 24 : 0),
          y: before.y + (direction.includes("n") ? 18 : 0),
          width: before.width - (/[ew]/.test(direction) ? 24 : 0),
          height: before.height - (/[ns]/.test(direction) ? 18 : 0),
        },
        `${direction} 拉伸方向或固定边错误`
      );
    }

    const beforeMove = await frame.boundingBox();
    assert.ok(beforeMove);
    const x = beforeMove.x + beforeMove.width / 2;
    const y = beforeMove.y + 20;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 45, y + 32, { steps: 4 });
    await page.mouse.up();
    const moved = { ...beforeMove, x: beforeMove.x - 45, y: beforeMove.y + 32 };
    assert.deepEqual(await frame.boundingBox(), moved);
    await frame.getByRole("button", { name: "最大化" }).click();
    assert.equal(await frame.locator('[data-slot="win-window-resize-handle"]').count(), 0);
    await frame.getByRole("button", { name: "向下还原" }).click();
    assert.deepEqual(await frame.boundingBox(), moved);
    assert.equal(await frame.locator('[data-slot="win-window-resize-handle"]').count(), 8);
  });

  it("WIN-02：拉到最小尺寸时实时收纳命令，Esc 取消后松手不再改变窗口", async () => {
    const frame = page.locator('[data-slot="win-window-frame"]');
    const start = await frame.boundingBox();
    assert.ok(start);
    await page.mouse.move(start.x + 6, start.y + 6);
    await page.mouse.down();
    await page.mouse.move(start.x + 910, start.y + 550, { steps: 8 });
    const more = frame.getByRole("button", { name: "查看更多" });
    await frame.locator('button[title="查看"]').waitFor({ state: "detached" });
    assert.ok(await more.isEnabled());
    assert.deepEqual(await frame.boundingBox(), {
      x: start.x + start.width - 500,
      y: start.y + start.height - 320,
      width: 500,
      height: 320,
    });
    await page.keyboard.press("Escape");
    await page.mouse.move(start.x + 600, start.y + 400);
    await page.mouse.up();
    await frame.locator('button[title="查看"]').waitFor();
    assert.deepEqual(await frame.boundingBox(), start);
  });

  it("WIN-03：小桌面上调整另一条边，桌面恢复后仍满足最小宽高", async () => {
    const frame = page.locator('[data-slot="win-window-frame"]');
    const waitForSize = (axis, minimum, small) =>
      page.waitForFunction(
        ({ axis, minimum, small }) => {
          const el = document.querySelector('[data-slot="win-window-frame"]');
          if (!el) return false;
          const size = el.getBoundingClientRect()[axis];
          return small ? size < minimum : size >= minimum;
        },
        { axis, minimum, small }
      );
    for (const { viewport, direction, axis, minimum } of [
      { viewport: { width: 480, height: 780 }, direction: "s", axis: "width", minimum: 500 },
      { viewport: { width: 900, height: 340 }, direction: "e", axis: "height", minimum: 320 },
    ]) {
      await page.setViewportSize(viewport);
      await waitForSize(axis, minimum, true);
      const before = await frame.boundingBox();
      const grip = await frame.locator(`[data-direction="${direction}"]`).boundingBox();
      assert.ok(before && grip);
      const x = grip.x + grip.width / 2;
      // 从表头所在高度拖动右边，确保固定表头不会挡住拉伸感应区。
      const row = direction === "e" ? await frame.locator("thead").boundingBox() : grip;
      assert.ok(row);
      const y = row.y + row.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (direction === "e" ? 48 : 0), y - (direction === "s" ? 48 : 0));
      await page.mouse.up();
      const adjusted = await frame.boundingBox();
      assert.ok(adjusted);
      const other = axis === "width" ? "height" : "width";
      assert.equal(adjusted[other], before[other] + (direction === "e" ? 48 : -48));
      await page.setViewportSize({ width: 1440, height: 900 });
      await waitForSize(axis, minimum, false);
      const restored = await frame.boundingBox();
      assert.ok(restored);
      assert.equal(restored[axis], minimum);
      assert.equal(restored[other], adjusted[other]);
    }
  });

  it("WIN-04：拉宽侧栏再缩窄窗口时自动保护文件区，拉宽窗口后恢复原设定宽度", async () => {
    const frame = page.locator('[data-slot="win-window-frame"]');
    const resizer = explorer().locator('[data-slot="sidebar-resizer"]');

    const initialResizer = await resizer.boundingBox();
    assert.ok(initialResizer);
    const rStartX = initialResizer.x + initialResizer.width / 2;
    const rStartY = initialResizer.y + initialResizer.height / 2;

    // 1. 在 1280px 宽窗口下把侧栏拉宽约 220px
    await page.mouse.move(rStartX, rStartY);
    await page.mouse.down();
    await page.mouse.move(rStartX + 220, rStartY, { steps: 6 });
    await page.mouse.up();
    const widenedSidebar = await sidebar().boundingBox();
    assert.ok(widenedSidebar && widenedSidebar.width >= 350);

    // 2. 从右下角把窗口缩到最小 500x320，等待侧栏收紧到容器一半以内
    const se = await frame.locator('[data-direction="se"]').boundingBox();
    assert.ok(se);
    await page.mouse.move(se.x + se.width / 2, se.y + se.height / 2);
    await page.mouse.down();
    await page.mouse.move(se.x - 850, se.y - 550, { steps: 10 });
    await page.mouse.up();

    await page.waitForFunction(() => {
      const side = document.querySelector('.we-explorer [data-slot="sidebar-nav"]');
      const main = document.querySelector(".we-explorer main");
      if (!side || !main) return false;
      const sideW = side.getBoundingClientRect().width;
      const mainW = main.getBoundingClientRect().width;
      return sideW <= 252 && mainW >= 240;
    });

    // 确认 500x320 下文件区可正常双击进入子目录，且详细信息视图可横向滚动
    const scrollable = await explorer()
      .locator('[data-slot="details-viewport"]')
      .evaluate((el) => el.scrollWidth > el.clientWidth);
    assert.equal(scrollable, true);
    await rowByName("文档").dblclick();
    await rowByName("季度预算表.xlsx").waitFor();

    // 3. 重新把窗口拉宽回 1280x800，确认侧栏恢复到原先拉宽后的宽度
    const se2 = await frame.locator('[data-direction="se"]').boundingBox();
    assert.ok(se2);
    await page.mouse.move(se2.x + se2.width / 2, se2.y + se2.height / 2);
    await page.mouse.down();
    await page.mouse.move(se2.x + 780, se2.y + 480, { steps: 10 });
    await page.mouse.up();

    await page.waitForFunction((expectedWidth) => {
      const side = document.querySelector('.we-explorer [data-slot="sidebar-nav"]');
      return side ? Math.abs(side.getBoundingClientRect().width - expectedWidth) <= 2 : false;
    }, widenedSidebar.width);

    // 4. 再次缩到 500x320 后从受限宽度往左缩窄 50px，拉宽后应保持新设置的宽度
    const se3 = await frame.locator('[data-direction="se"]').boundingBox();
    assert.ok(se3);
    await page.mouse.move(se3.x + se3.width / 2, se3.y + se3.height / 2);
    await page.mouse.down();
    await page.mouse.move(se3.x - 850, se3.y - 550, { steps: 10 });
    await page.mouse.up();
    await page.waitForFunction(() => {
      const side = document.querySelector('.we-explorer [data-slot="sidebar-nav"]');
      return side ? side.getBoundingClientRect().width <= 252 : false;
    });

    const narrowResizer = await resizer.boundingBox();
    assert.ok(narrowResizer);
    const nrX = narrowResizer.x + narrowResizer.width / 2;
    const nrY = narrowResizer.y + narrowResizer.height / 2;
    await page.mouse.move(nrX, nrY);
    await page.mouse.down();
    await page.mouse.move(nrX - 50, nrY, { steps: 4 });
    await page.mouse.up();
    const adjustedSidebar = await sidebar().boundingBox();
    assert.ok(adjustedSidebar && adjustedSidebar.width >= 190 && adjustedSidebar.width <= 205);

    const se4 = await frame.locator('[data-direction="se"]').boundingBox();
    assert.ok(se4);
    await page.mouse.move(se4.x + se4.width / 2, se4.y + se4.height / 2);
    await page.mouse.down();
    await page.mouse.move(se4.x + 780, se4.y + 480, { steps: 10 });
    await page.mouse.up();
    await page.waitForFunction((expectedWidth) => {
      const side = document.querySelector('.we-explorer [data-slot="sidebar-nav"]');
      return side ? Math.abs(side.getBoundingClientRect().width - expectedWidth) <= 2 : false;
    }, adjustedSidebar.width);
  });

  it("WIN-05：最小尺寸 500x320 下搜索、命令栏、状态栏、两种视图与右键浮层均可用且无溢出", async () => {
    const frame = page.locator('[data-slot="win-window-frame"]');
    const se = await frame.locator('[data-direction="se"]').boundingBox();
    assert.ok(se);
    await page.mouse.move(se.x + se.width / 2, se.y + se.height / 2);
    await page.mouse.down();
    await page.mouse.move(se.x - 850, se.y - 550, { steps: 10 });
    await page.mouse.up();

    // 等待命令栏收纳生效
    await frame.locator('button[title="查看"]').waitFor({ state: "detached" });

    // 1. 全选后核查导航栏、命令栏、状态栏无横向溢出，状态栏保持单行且视图按钮完整可见
    await explorer().locator('[data-slot="explorer-content"]').focus();
    await page.keyboard.press("ControlOrMeta+a");
    const layoutMetrics = await explorer().evaluate((el) => {
      const header = el.querySelector("header");
      const navRow = header?.children[0];
      const cmdBar = el.querySelector('[data-slot="command-bar"]');
      const footer = el.querySelector("footer");
      const footerRect = footer?.getBoundingClientRect();
      const footerButtons = Array.from(footer?.querySelectorAll("button") ?? []).map((b) =>
        b.getBoundingClientRect()
      );
      return {
        navOverflow: navRow ? navRow.scrollWidth - navRow.clientWidth : -1,
        cmdOverflow: cmdBar ? cmdBar.scrollWidth - cmdBar.clientWidth : -1,
        footerOverflow: footer ? footer.scrollWidth - footer.clientWidth : -1,
        footerHeight: footerRect?.height ?? 0,
        footerButtonsVisible:
          Boolean(footerRect) &&
          footerButtons.length === 2 &&
          footerButtons.every(
            (b) => b.left >= footerRect.left && b.right <= footerRect.right + 1 && b.width >= 20
          ),
      };
    });
    assert.ok(layoutMetrics.navOverflow <= 1, `导航栏溢出: ${layoutMetrics.navOverflow}`);
    assert.ok(layoutMetrics.cmdOverflow <= 1, `命令栏溢出: ${layoutMetrics.cmdOverflow}`);
    assert.ok(layoutMetrics.footerOverflow <= 1, `状态栏溢出: ${layoutMetrics.footerOverflow}`);
    assert.ok(layoutMetrics.footerHeight <= 28, `状态栏不应折行: ${layoutMetrics.footerHeight}`);
    assert.equal(layoutMetrics.footerButtonsVisible, true);

    // 2. 搜索框输入与清空在窄窗口下正常可用
    const searchInput = explorer().getByRole("textbox", { name: "搜索" });
    await searchInput.fill("季度预算");
    await rowByName("季度预算表.xlsx").waitFor();
    await explorer().getByRole("button", { name: "清空搜索" }).click();
    await rowByName("示例01-季度复盘报告.docx").waitFor();

    // 3. 命令栏“查看更多”与二级子菜单在窄矮窗口内可见且可点击
    await explorer().getByRole("button", { name: "查看更多" }).click();
    await page.getByRole("menuitem", { name: "排序" }).hover();
    const sortByDate = page.getByRole("menuitemradio", { name: "修改日期" });
    await sortByDate.waitFor();
    const subBox = await page.locator('[data-slot="win-dropdown-menu-sub-content"]').boundingBox();
    assert.ok(subBox && subBox.x >= 0 && subBox.y >= 0 && subBox.y + subBox.height <= 900);
    await sortByDate.click();

    // 4. 通过状态栏切换大图标视图，确认无横向溢出，并测试空白处右键菜单与二级子菜单
    await explorer().locator("footer").getByRole("button", { name: "大图标" }).click();
    await explorer().locator('ul[data-slot="large-icons-list"]').waitFor();
    const largeOverflowX = await explorer()
      .locator('[data-slot="large-icons-viewport"]')
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    assert.ok(largeOverflowX <= 1, `大图标视图不应横向溢出: ${largeOverflowX}`);

    // 进入文件较少的“图片”目录验证空白处右键菜单及切换回详细信息视图
    await treeItem("/图片").locator("> div").first().click();
    await explorer().locator('ul[data-slot="large-icons-list"] li').first().waitFor();
    const largeVp = await explorer().locator('[data-slot="large-icons-viewport"]').boundingBox();
    assert.ok(largeVp);
    await page.mouse.click(largeVp.x + largeVp.width - 12, largeVp.y + largeVp.height - 12, {
      button: "right",
    });
    const ctxBox = await page.locator('[data-slot="win-context-menu-content"]').boundingBox();
    assert.ok(ctxBox && ctxBox.x >= 0 && ctxBox.y >= 0 && ctxBox.y + ctxBox.height <= 900);
    await page.getByRole("menuitem", { name: "查看" }).hover();
    await page.getByRole("menuitemradio", { name: "详细信息" }).click();
    await explorer().locator('table[aria-label="文件列表"]').waitFor();

    // 5. 拉宽窗口回 1280x800 后，命令栏按钮恢复
    const se2 = await frame.locator('[data-direction="se"]').boundingBox();
    assert.ok(se2);
    await page.mouse.move(se2.x + se2.width / 2, se2.y + se2.height / 2);
    await page.mouse.down();
    await page.mouse.move(se2.x + 780, se2.y + 480, { steps: 10 });
    await page.mouse.up();
    await frame.locator('button[title="查看"]').waitFor();
  });
});

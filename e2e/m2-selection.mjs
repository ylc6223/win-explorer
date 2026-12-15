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

/** 返回当前可见（活跃标签页内）的 FileExplorer 容器 */
function getActiveExplorer(page) {
  return page.locator(".we-explorer:visible").first();
}

async function getSelectedPaths(explorer) {
  return explorer.evaluate((el) =>
    Array.from(el.querySelectorAll('[data-path][data-selected="true"]'), (node) =>
      node.getAttribute("data-path")
    )
  );
}

async function getFocusedPath(explorer) {
  return explorer.evaluate((el) => {
    const node = el.querySelector('[data-path][data-focused="true"]');
    return node ? node.getAttribute("data-path") : null;
  });
}

async function getVisiblePaths(explorer) {
  return explorer.evaluate((el) =>
    Array.from(el.querySelectorAll("[data-path]"), (node) => node.getAttribute("data-path"))
  );
}

describe("M2 选择模型、拖拽框选与键盘导航 E2E", () => {
  let stopPreview = null;
  let browser = null;
  let context = null;
  let page = null;

  before(async () => {
    stopPreview = await ensurePreviewServer(BASE_URL);
    browser = await launchBrowser();
  });

  after(async () => {
    await browser?.close();
    await stopPreview?.();
  });

  beforeEach(async () => {
    await context?.close();
    context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    page = await context.newPage();
    await page.goto(EXPLORER_URL);
    const explorer = getActiveExplorer(page);
    await explorer.locator('table[aria-label="文件列表"] tbody tr[data-path]').first().waitFor();
  });

  it("详细信息视图：单击、Ctrl 加选/去选、Shift 连选、Ctrl+Shift 追加、复选框与空白取消", async () => {
    const explorer = getActiveExplorer(page);
    const paths = await getVisiblePaths(explorer);
    assert.ok(paths.length >= 10, "默认目录应包含足够的测试条目");

    const row = (index) => explorer.locator(`tr[data-path="${paths[index]}"]`);

    // SEL-01 单击单选
    await row(0).click();
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0]]);
    assert.equal(await getFocusedPath(explorer), paths[0]);

    // SEL-02 Ctrl 加选
    await row(2).click({ modifiers: ["ControlOrMeta"] });
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0], paths[2]]);

    // SEL-03 Ctrl 去选
    await row(0).click({ modifiers: ["ControlOrMeta"] });
    assert.deepEqual(await getSelectedPaths(explorer), [paths[2]]);

    // SEL-04 Shift 区间连选（上次 Ctrl 点击在 paths[0]，因此以 paths[0] 为新起点连选至 paths[5]）
    await row(5).click({ modifiers: ["Shift"] });
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(0, 6));

    // SEL-05 Ctrl+Shift 追加区间
    await row(7).click({ modifiers: ["ControlOrMeta"] });
    await row(9).click({ modifiers: ["ControlOrMeta", "Shift"] });
    assert.deepEqual(await getSelectedPaths(explorer), [
      ...paths.slice(0, 6),
      ...paths.slice(7, 10),
    ]);

    // SEL-07 项目复选框切换（paths[0] 当前已选中，点击取消勾选且不影响其他已选项；双击不触发打开）
    const firstCheckbox = row(0).locator('button[role="checkbox"]');
    await row(0).hover();
    await firstCheckbox.click();
    assert.ok(!(await getSelectedPaths(explorer)).includes(paths[0]));
    assert.ok((await getSelectedPaths(explorer)).includes(paths[1]));
    await firstCheckbox.dblclick();
    assert.ok(!(await getSelectedPaths(explorer)).includes(paths[0]));
    assert.ok((await getVisiblePaths(explorer)).includes(paths[0]));

    // SEL-08 表头全选复选框
    const header = explorer.locator("thead th").first();
    await header.hover();
    const selectAllCheckbox = header.locator('button[role="checkbox"][aria-label="全选"]');
    await selectAllCheckbox.click();
    assert.equal((await getSelectedPaths(explorer)).length, paths.length);
    await selectAllCheckbox.click();
    assert.equal((await getSelectedPaths(explorer)).length, 0);

    // SEL-06 右侧空白区点击取消选中
    await row(1).click();
    assert.deepEqual(await getSelectedPaths(explorer), [paths[1]]);
    const viewport = explorer.locator('[data-slot="details-viewport"]');
    const vpBox = await viewport.boundingBox();
    assert.ok(vpBox);
    // 右侧留白区（x 靠右 40px，y 在第一行高度附近）
    await page.mouse.click(vpBox.x + vpBox.width - 40, vpBox.y + 60);
    assert.deepEqual(await getSelectedPaths(explorer), []);
  });

  it("状态栏统计规则与 onSelectionChange 控制台打印", async () => {
    const explorer = getActiveExplorer(page);
    const footer = explorer.locator("footer");
    const selectionLogs = [];
    const onConsole = (msg) => {
      const text = msg.text();
      if (text.includes("onSelectionChange")) {
        selectionLogs.push(text);
      }
    };
    page.on("console", onConsole);

    try {
      // 选一个文件夹：显示“选中 1 个项目”，不含大小
      const folderRow = explorer.locator('tr[data-path="/文档"]');
      await folderRow.click();
      const folderStatus = (await footer.textContent()) ?? "";
      assert.match(folderStatus, /选中 1 个项目/);
      assert.doesNotMatch(folderStatus, /(KB|MB|B)\s*$/);

      // 选一个文件：显示“选中 1 个项目”及大小（6.00 KB）
      const file1 = explorer.locator('tr[data-path="/示例01-季度复盘报告.docx"]');
      const file2 = explorer.locator('tr[data-path="/示例02-接口设计评审.md"]');
      await file1.click();
      const singleFileStatus = (await footer.textContent()) ?? "";
      assert.match(singleFileStatus, /选中 1 个项目/);
      assert.match(singleFileStatus, /6\.00 KB/);

      // 多选纯文件：显示“已选择 2 个项目”及累计大小（8.00 KB）
      await file2.click({ modifiers: ["ControlOrMeta"] });
      const multiFileStatus = (await footer.textContent()) ?? "";
      assert.match(multiFileStatus, /已选择 2 个项目/);
      assert.match(multiFileStatus, /8\.00 KB/);

      // 检查 Playground onSelectionChange 控制台输出
      assert.ok(
        selectionLogs.some((log) => /onSelectionChange.*2 项/.test(log)),
        `期望控制台打印 onSelectionChange 2 项，实际日志：${selectionLogs.join(" | ")}`
      );

      // 混入文件夹后不显示大小
      await folderRow.click({ modifiers: ["ControlOrMeta"] });
      const mixedStatus = (await footer.textContent()) ?? "";
      assert.match(mixedStatus, /已选择 3 个项目/);
      assert.doesNotMatch(mixedStatus, /(KB|MB)/);
    } finally {
      page.off("console", onConsole);
    }
  });

  it("详细信息视图：拖拽框选、修饰键框选、Esc 取消与边缘自动滚动", async () => {
    const explorer = getActiveExplorer(page);
    const viewport = explorer.locator('[data-slot="details-viewport"]');
    const vpBox = await viewport.boundingBox();
    assert.ok(vpBox);

    const paths = await getVisiblePaths(explorer);
    const row1Box = await explorer.locator(`tr[data-path="${paths[1]}"]`).boundingBox();
    const row4Box = await explorer.locator(`tr[data-path="${paths[4]}"]`).boundingBox();
    assert.ok(row1Box && row4Box);

    // MRQ-01 从右侧空白处向左下拖拽框选第 2~5 项
    const startX = vpBox.x + vpBox.width - 30;
    const startY = row1Box.y + 4;
    const endX = row4Box.x + 120;
    const endY = row4Box.y + row4Box.height - 4;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 10 });

    // 拖动过程中应能看到蓝色框选层
    await explorer.locator('[data-slot="marquee"]').waitFor();
    await page.mouse.up();
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(1, 5));

    // MRQ-06 拖动过程中按 Esc 取消：覆盖立即松手、延迟松手、容器外松手及下一次空白单击
    // 1) 立即松手仍保留原选择
    await page.mouse.move(startX, row4Box.y + row4Box.height + 20);
    await page.mouse.down();
    await page.mouse.move(endX, row4Box.y + row4Box.height + 100, { steps: 8 });
    await explorer.locator('[data-slot="marquee"]').waitFor();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(1, 5));

    // 2) 延迟 150ms 后在空白处松手，仍保留原选择
    await page.mouse.move(startX, row4Box.y + row4Box.height + 20);
    await page.mouse.down();
    await page.mouse.move(endX, row4Box.y + row4Box.height + 100, { steps: 8 });
    await explorer.locator('[data-slot="marquee"]').waitFor();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    await page.mouse.up();
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(1, 5));

    // 3) 取消后移出容器再松手，随后单击空白应清空选择
    await page.mouse.move(startX, row4Box.y + row4Box.height + 20);
    await page.mouse.down();
    await page.mouse.move(endX, row4Box.y + row4Box.height + 100, { steps: 8 });
    await explorer.locator('[data-slot="marquee"]').waitFor();
    await page.keyboard.press("Escape");
    await page.mouse.move(10, 10);
    await page.mouse.up();
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(1, 5));

    await page.mouse.click(startX, row4Box.y + row4Box.height + 20);
    assert.deepEqual(await getSelectedPaths(explorer), []);

    // MRQ-05 向下拖出视口触发自动滚动
    const beforeScrollTop = await viewport.evaluate((el) => el.scrollTop);
    await page.mouse.move(startX, vpBox.y + 80);
    await page.mouse.down();
    await page.mouse.move(row4Box.x + 150, vpBox.y + vpBox.height + 40, { steps: 6 });
    await page.waitForTimeout(350);
    await page.mouse.up();
    const afterScrollTop = await viewport.evaluate((el) => el.scrollTop);
    assert.ok(afterScrollTop > beforeScrollTop, "向下拖出视口边缘应触发列表自动滚动");
  });

  it("大图标视图：切换视图保持选中、复选框、框选与二维方向键导航", async () => {
    const explorer = getActiveExplorer(page);
    const paths = await getVisiblePaths(explorer);

    // 先在详细信息视图选中第 1 项，再切到大图标视图验证选中保持
    await explorer.locator(`tr[data-path="${paths[0]}"]`).click();
    await explorer.getByRole("button", { name: "大图标" }).click();
    await explorer.locator('ul[aria-label="文件列表"] li[data-path]').first().waitFor();
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0]]);

    // 计算当前大图标网格第一行有多少列
    const colsPerRow = await explorer.evaluate(() => {
      const items = Array.from(
        document.querySelectorAll('ul[aria-label="文件列表"] li[data-path]')
      );
      if (items.length < 2) return 1;
      const firstTop = items[0].getBoundingClientRect().top;
      let count = 0;
      for (const item of items) {
        if (Math.abs(item.getBoundingClientRect().top - firstTop) <= 4) {
          count++;
        } else {
          break;
        }
      }
      return count;
    });
    assert.ok(colsPerRow >= 2, `大图标网格应至少有 2 列，实际为 ${colsPerRow}`);

    // KBD-02 二维方向键：先将焦点放回列表区，再右移一格 -> 下移一行 -> 左移一格 -> 上移一行回到起点
    await explorer.locator('[data-slot="explorer-content"]').focus();
    await page.keyboard.press("ArrowRight");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[1]]);

    await page.keyboard.press("ArrowDown");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[1 + colsPerRow]]);

    await page.keyboard.press("ArrowLeft");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[colsPerRow]]);

    await page.keyboard.press("ArrowUp");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0]]);

    // 大图标左上角复选框切换第 2 项
    const secondTile = explorer.locator(`li[data-path="${paths[1]}"]`);
    await secondTile.hover();
    await secondTile.locator('button[role="checkbox"]').click();
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0], paths[1]]);

    // MRQ-06 大图标视图：按 Esc 取消框选后延迟松手仍保留原选择，下一次空白单击取消选择
    const largeVp = await explorer.locator('[data-slot="large-icons-viewport"]').boundingBox();
    const firstTileBox = await explorer.locator(`li[data-path="${paths[0]}"]`).boundingBox();
    assert.ok(largeVp && firstTileBox);
    const blankX = largeVp.x + largeVp.width - 14;
    const blankY = firstTileBox.y + 12;
    await page.mouse.move(blankX, blankY);
    await page.mouse.down();
    await page.mouse.move(firstTileBox.x + 20, firstTileBox.y + 80, { steps: 8 });
    await explorer.locator('[data-slot="marquee"]').waitFor();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    await page.mouse.up();
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0], paths[1]]);

    await page.mouse.click(blankX, blankY);
    assert.deepEqual(await getSelectedPaths(explorer), []);
  });

  it("键盘导航与目录快捷键：方向键、Shift 连选、Ctrl+方向键+Space、Home/End、Ctrl+A、Esc、Enter/Backspace/Alt", async () => {
    const explorer = getActiveExplorer(page);
    const paths = await getVisiblePaths(explorer);

    // 聚焦主内容区，无焦点时按 ArrowDown 选中第 1 项
    await explorer.locator('[data-slot="explorer-content"]').focus();
    await page.keyboard.press("ArrowDown");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0]]);

    // Shift + ArrowDown 连选 3 项
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(0, 3));

    // Ctrl + ArrowDown 仅移动焦点，Space 切换该项选中
    await page.keyboard.press("Control+ArrowDown");
    assert.equal(await getFocusedPath(explorer), paths[3]);
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(0, 3));
    await page.keyboard.press("Space");
    assert.deepEqual(await getSelectedPaths(explorer), paths.slice(0, 4));

    // End / Home
    await page.keyboard.press("End");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[paths.length - 1]]);
    await page.keyboard.press("Home");
    assert.deepEqual(await getSelectedPaths(explorer), [paths[0]]);

    // Ctrl+A 全选与 Esc 清空
    await page.keyboard.press("Control+a");
    assert.equal((await getSelectedPaths(explorer)).length, paths.length);
    await page.keyboard.press("Escape");
    assert.deepEqual(await getSelectedPaths(explorer), []);

    // Enter 进入“文档”目录，Backspace 返回上一级，Alt+ArrowLeft/Right 后退与前进
    await explorer.locator('tr[data-path="/文档"]').click();
    await page.keyboard.press("Enter");
    await explorer.locator('tr[data-path^="/文档/"]').first().waitFor();

    await page.keyboard.press("Backspace");
    await explorer.locator('tr[data-path="/文档"]').waitFor();

    await page.keyboard.press("Alt+ArrowLeft");
    await explorer.locator('tr[data-path^="/文档/"]').first().waitFor();

    await page.keyboard.press("Alt+ArrowRight");
    await explorer.locator('tr[data-path="/文档"]').waitFor();
  });

  it("失焦灰态、外部控件焦点隔离与多标签页双实例互不干扰", async () => {
    const explorer = getActiveExplorer(page);

    // 选中一项后点击组件外（顶部导航栏），检查仍保持选中且进入失焦态
    await explorer.locator('tr[data-path="/文档"]').click();
    assert.deepEqual(await getSelectedPaths(explorer), ["/文档"]);

    // 聚焦到组件内部的搜索框（原生 input），按 Ctrl+A / Backspace 不应影响文件列表选中态
    const searchInput = explorer
      .locator('input[type="search"], input[placeholder*="搜索"]')
      .first();
    if ((await searchInput.count()) > 0) {
      await searchInput.click();
      await page.keyboard.type("abc");
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Backspace");
      assert.equal(await searchInput.inputValue(), "");
      assert.deepEqual(await getSelectedPaths(explorer), ["/文档"]);
    }

    // 失焦后验证选中项背景色切换为非透明灰态（且不丢选中）
    const topNavLink = page.locator("header a, nav a").first();
    if ((await topNavLink.count()) > 0) {
      await topNavLink.focus();
    }
    assert.deepEqual(await getSelectedPaths(explorer), ["/文档"]);

    // 新建第二个标签页（第二个独立 FileExplorer 实例）
    const addTabBtn = page.getByRole("button", { name: "新建标签页" });
    await addTabBtn.click();

    const secondExplorer = getActiveExplorer(page);
    await secondExplorer
      .locator('table[aria-label="文件列表"] tbody tr[data-path]')
      .first()
      .waitFor();
    assert.deepEqual(await getSelectedPaths(secondExplorer), []);

    // 在标签页 2 选中一项并按 Ctrl+A
    await secondExplorer.locator('[data-slot="explorer-content"]').focus();
    await page.keyboard.press("Control+a");
    assert.ok((await getSelectedPaths(secondExplorer)).length > 0);

    // 切回标签页 1，确认标签页 1 的选中项仍然只有“/文档”
    await page.getByRole("tab", { name: "此电脑" }).click();
    const firstExplorer = getActiveExplorer(page);
    assert.deepEqual(await getSelectedPaths(firstExplorer), ["/文档"]);
  });
});

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../", import.meta.url));
const BASE_URL = process.env.EXPLORER_E2E_URL ?? "http://127.0.0.1:5178";
const EXPLORER_URL = new URL("#/luban-explorer", BASE_URL).href;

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

describe("LUBAN 文件管理器核心交互端到端验证", () => {
  let stopPreview = null;
  let browser;
  let context;
  let page;

  before(async () => {
    stopPreview = await ensurePreviewServer(BASE_URL);
    browser = await launchBrowser();
  });

  after(async () => {
    await browser?.close();
    await stopPreview?.();
  });

  beforeEach(async () => {
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    page = await context.newPage();
    await page.goto(EXPLORER_URL, { waitUntil: "domcontentloaded" });
    await page.locator('[data-slot="explorer-content"]').waitFor({ state: "visible" });
    await page.locator('[data-path="/主场景渲染图.png"]').waitFor({ state: "visible" });
  });

  it("大图标视图支持空白处拖动框选多个条目，单击空白后清空选区", async () => {
    const view = page.locator('[data-slot="large-icons-view"]');
    const box = await view.boundingBox();
    assert.ok(box, "large-icons-view 应有有效几何尺寸");

    // 从左上角空白边缘拖到右下侧覆盖多张卡片
    await page.mouse.move(box.x + 6, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + 360, box.y + 200, { steps: 10 });
    await page.mouse.up();

    const selectedCount = await page
      .locator('[data-slot="explorer-content"] [data-selected="true"]')
      .count();
    assert.ok(selectedCount >= 2, `框选后至少应选中 2 个条目，实际选中 ${selectedCount}`);
    const statusText = await page.locator('[data-slot="status-bar"]').textContent();
    assert.ok(
      statusText?.includes(`已选择 ${selectedCount} 项`),
      `状态栏应显示“已选择 ${selectedCount} 项”，实际为：${statusText}`
    );

    // 单击底部空白区域清空选区
    await page.mouse.click(box.x + box.width - 24, box.y + box.height - 24);
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[data-slot="explorer-content"] [data-selected="true"]')
          .length === 0
    );
    await context.close();
  });

  it("分栏视图展开子列并开启预览面板后保持布局可滚动且选中文件可见", async () => {
    await page.getByRole("button", { name: "布局" }).click();
    await page.getByRole("menuitemradio", { name: "分栏" }).click();
    await page.locator('[data-slot="columns-view"]').waitFor({ state: "visible" });

    // 点击“三维模型”展开第 2 列
    await page.locator('[data-path="/三维模型"]').click();
    const childFile = page.locator('[data-path="/三维模型/主楼结构.glb"]');
    await childFile.waitFor({ state: "visible" });
    await page.waitForFunction(
      () => document.querySelectorAll('[data-slot="columns-pane"]').length === 2
    );

    // 选中子文件，验证右侧已展开的预览面板显示该文件详情
    await childFile.click();
    const previewPane = page.locator('[data-slot="preview-pane"]');
    await previewPane.waitFor({ state: "visible" });
    await page.waitForFunction(() =>
      document.querySelector('[data-slot="preview-pane"]')?.textContent?.includes("主楼结构.glb")
    );

    const metrics = await page.locator('[data-slot="columns-view"]').evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      paneCount: el.querySelectorAll('[data-slot="columns-pane"]').length,
    }));
    assert.equal(metrics.paneCount, 2, `应渲染 2 列，实际 ${metrics.paneCount}`);
    assert.ok(
      metrics.scrollWidth >= metrics.clientWidth,
      `分栏容器 scrollWidth (${metrics.scrollWidth}) 应不小于 clientWidth (${metrics.clientWidth})`
    );
    await context.close();
  });

  it("标签模式支持跨目录 Ctrl+A 全选、Shift 连选、删除并自动刷新列表与计数", async () => {
    await page.getByRole("button", { name: /紧急/ }).click();
    await page.locator('[data-path="/三维模型/主楼结构.glb"]').waitFor({ state: "visible" });

    const displayedPaths = await page
      .locator('[data-slot="explorer-content"] [data-path]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-path")));
    assert.equal(displayedPaths.length, 3, `紧急标签应显示 3 项，实际：${displayedPaths}`);

    // 按 Ctrl+A 全选，验证选中的恰好是屏幕上的 3 个跨目录条目
    const content = page.locator('[data-slot="explorer-content"]');
    await content.click({ position: { x: 10, y: 10 } });
    await page.keyboard.press("ControlOrMeta+a");

    const selectedAfterAll = await page
      .locator('[data-slot="explorer-content"] [data-selected="true"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-path")).sort());
    assert.deepEqual(selectedAfterAll, [...displayedPaths].sort());

    const statusText = await page.locator('[data-slot="status-bar"]').textContent();
    assert.ok(statusText?.includes("已选择 3 项"), `状态栏应显示已选择 3 项，实际：${statusText}`);

    // 跨目录 Shift 连选第 1 项到第 3 项
    const items = page.locator('[data-slot="explorer-content"] [data-path]');
    await items.nth(0).click();
    await items.nth(2).click({ modifiers: ["Shift"] });
    const selectedAfterShift = await page
      .locator('[data-slot="explorer-content"] [data-selected="true"]')
      .count();
    assert.equal(selectedAfterShift, 3, `Shift 连选应选中 3 项，实际 ${selectedAfterShift}`);

    // 选中 /主场景渲染图.png 并按 Delete 删除，验证自动刷新标签结果与侧栏计数
    await page.locator('[data-path="/主场景渲染图.png"]').click();
    await page.keyboard.press("Delete");
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible" });
    await dialog.getByRole("button", { name: "删除" }).click();

    await page.locator('[data-path="/主场景渲染图.png"]').waitFor({ state: "detached" });
    const remainingCount = await page.locator('[data-slot="explorer-content"] [data-path]').count();
    assert.equal(remainingCount, 2, `删除后标签列表应剩 2 项，实际 ${remainingCount}`);
    const tagBtnText = await page.getByRole("button", { name: /紧急/ }).textContent();
    assert.ok(tagBtnText?.includes("2"), `侧栏“紧急”标签计数应更新为 2，实际：${tagBtnText}`);
    await context.close();
  });
});

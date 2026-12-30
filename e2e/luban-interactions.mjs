import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { chromium } from "playwright";
import { ensurePreviewServer } from "../scripts/lib/preview-server.mjs";

const BASE_URL = process.env.EXPLORER_E2E_URL ?? "http://127.0.0.1:5178";
const EXPLORER_URL = new URL("#/luban-explorer", BASE_URL).href;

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

  it("分栏子目录打标后重新打开菜单能读到新标签", async () => {
    await page.getByRole("button", { name: "布局" }).click();
    await page.getByRole("menuitemradio", { name: "分栏" }).click();
    await page.locator('[data-path="/三维模型"]').click();
    const child = page.locator('[data-path="/三维模型/主楼结构.glb"]');
    async function openTags() {
      await child.click({ button: "right" });
      await page.getByRole("menuitem", { name: "标签…" }).hover();
    }
    await openTags();
    await page.getByRole("menuitemcheckbox", { name: "待处理" }).click();
    await page.locator('[data-slot="tag-item"]', { hasText: "待处理3" }).waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await openTags();
    await page
      .locator('[role="menuitemcheckbox"][aria-checked="true"]', { hasText: "待处理" })
      .waitFor();
    await context.close();
  });

  it("右键新建标签时名称框获得焦点，取消后保持文件原有标签", async () => {
    await page.locator('[data-path="/主场景渲染图.png"]').click({ button: "right" });
    const trigger = page.getByRole("menuitem", { name: "标签…" });
    await trigger.hover();
    assert.equal(await trigger.locator('span[style*="background-color"]').count(), 1);
    await page.getByRole("menuitem", { name: /新建标签/ }).click();
    const dialog = page.getByRole("dialog", { name: "标签管理" });
    await dialog.waitFor();
    await page.waitForFunction(
      () => document.activeElement?.hasAttribute("data-new-tag"),
      undefined,
      { timeout: 3000 }
    );
    await page.keyboard.type("Draft");
    await dialog.getByRole("button", { name: "取消" }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await page.getByText("Draft").count(), 0);
    assert.equal(await page.locator('[data-slot="tag-item"]', { hasText: "紧急3" }).count(), 1);
    await context.close();
  });

  it("标签色板浮在列表上方，不挤动行或弹窗，Esc 和选色后焦点回到对应入口", async () => {
    await page.getByRole("button", { name: "所有标签" }).click();
    const manager = page.getByRole("dialog", { name: "标签管理" });
    const palette = page.getByRole("dialog", { name: "选择颜色" });
    const bucket = manager.getByRole("button", { name: "修改颜色 紧急" });
    const dot = manager.getByRole("button", { name: "选择第1个标签颜色" });
    const geometry = () =>
      Promise.all([
        manager.boundingBox(),
        manager.getByLabel("标签名称 2").boundingBox(),
        manager.getByLabel("标签名称 5").boundingBox(),
        manager.getByRole("button", { name: "保存" }).boundingBox(),
      ]);
    const before = await geometry();
    await bucket.click();
    await palette.waitFor();
    const swatches = await palette
      .locator("button[aria-pressed] > span")
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
    assert.deepEqual(swatches, [
      "rgb(199, 29, 29)",
      "rgb(227, 183, 9)",
      "rgb(11, 150, 43)",
      "rgb(83, 43, 226)",
      "rgb(71, 85, 105)",
      "rgb(16, 88, 238)",
    ]);
    assert.deepEqual(await geometry(), before);
    assert.equal(
      await palette.getByRole("button", { pressed: true }).getAttribute("aria-label"),
      "红色"
    );
    await page.keyboard.press("Escape");
    await palette.waitFor({ state: "hidden" });
    await bucket.and(page.locator(":focus")).waitFor({ timeout: 3000 });
    await dot.click();
    await palette.getByRole("button", { name: "绿色" }).click();
    await palette.waitFor({ state: "hidden" });
    await dot.and(page.locator(":focus")).waitFor({ timeout: 3000 });
    assert.deepEqual(await geometry(), before);
    await bucket.click();
    assert.equal(
      await palette.getByRole("button", { pressed: true }).getAttribute("aria-label"),
      "绿色"
    );
    await manager.getByLabel("标签名称 1").click();
    await palette.waitFor({ state: "hidden" });
    assert.deepEqual(await geometry(), before);
    await context.close();
  });

  it("调色盘支持拖动和直接输入，取消保留原色，保存后再打开显示自定义色", async () => {
    const open = page.getByRole("button", { name: "所有标签" });
    await open.click();
    const manager = page.getByRole("dialog", { name: "标签管理" });
    const picker = page.getByRole("dialog", { name: "选择颜色" });
    const trigger = manager.getByRole("button", { name: "修改颜色 紧急" });
    const hex = picker.getByLabel("HEX 色值");
    await trigger.click();
    assert.equal(await hex.inputValue(), "#C71D1D");
    const hue = picker.locator(".react-colorful__hue");
    await hue.click({ position: { x: 100, y: 5 } });
    const beforeDrag = await hex.inputValue();
    assert.notEqual(beforeDrag, "#C71D1D");
    const rect = await picker.locator(".react-colorful__saturation").boundingBox();
    assert.ok(rect);
    await page.mouse.move(rect.x + 80, rect.y + 20);
    await page.mouse.down();
    await page.mouse.move(rect.x + 155, rect.y + 76, { steps: 4 });
    await page.mouse.up();
    assert.notEqual(await hex.inputValue(), beforeDrag);
    await page.keyboard.press("Escape");
    await trigger.click();
    assert.equal(await hex.inputValue(), "#C71D1D");
    await hex.fill("xy");
    assert.match(await picker.getByRole("alert").innerText(), /十六进制/);
    assert.ok(await picker.getByRole("button", { name: "确定" }).isDisabled());
    await hex.fill("12abef");
    const green = picker.getByLabel("G", { exact: true });
    assert.equal(await green.inputValue(), "171");
    await green.fill("64");
    assert.equal(await hex.inputValue(), "#1240EF");
    await green.press("Enter");
    await picker.waitFor({ state: "hidden" });
    await manager.getByRole("button", { name: "保存" }).click();
    await manager.waitFor({ state: "hidden" });
    await open.click();
    await trigger.click();
    assert.equal(await hex.inputValue(), "#1240EF");
    await context.close();
  });

  it("管理标签后在右键菜单连续打标、取消和清空，侧栏同步计数", async () => {
    await page.getByRole("button", { name: "所有标签" }).click();
    const dialog = page.getByRole("dialog", { name: "标签管理" });
    await dialog.getByRole("button", { name: /新标签/ }).click();
    await dialog.getByRole("textbox").last().fill("待复核");
    await dialog.getByRole("button", { name: "保存" }).click();
    const counter = page.getByRole("button", { name: /待复核/ });
    await counter.waitFor();
    await page.locator('[data-path="/主场景渲染图.png"]').click({ button: "right" });
    await page.getByRole("menuitem", { name: "标签…" }).hover();
    const tag = page.getByRole("menuitemcheckbox", { name: "待复核" });
    const urgent = page.getByRole("menuitemcheckbox", { name: "紧急" });
    await tag.click();
    await page.locator('[data-slot="tag-item"]', { hasText: "待复核1" }).waitFor();
    assert.equal(await urgent.getAttribute("aria-checked"), "true");
    assert.equal(await tag.getAttribute("aria-checked"), "true");
    await tag.click();
    await page.locator('[data-slot="tag-item"]', { hasText: "待复核0" }).waitFor();
    await page.getByRole("menuitem", { name: "清空此文件标签" }).click();
    await page.locator('[data-slot="tag-item"]', { hasText: "紧急2" }).waitFor();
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

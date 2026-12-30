import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { chromium } from "playwright";
import { ensurePreviewServer } from "../scripts/lib/preview-server.mjs";

const BASE_URL = process.env.EXPLORER_E2E_URL ?? "http://127.0.0.1:5178";
const EXPLORER_URL = new URL("#/explorer", BASE_URL).href;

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

describe("M3 文件操作交互对照 E2E（命令栏、右键菜单、改名、剪贴板、删除确认）", () => {
  let stopServer = null;
  let browser = null;
  let context = null;
  let page = null;

  const explorer = () => page.locator(".we-explorer:visible").first();
  const rowByName = (name) =>
    explorer().locator(`table[aria-label="文件列表"] tbody tr`, { hasText: name }).first();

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

  it("OPS-01/07/08：命令栏新建文件夹自动进入原地重命名，支持非法名称拦截与回车保存", async () => {
    await explorer().getByRole("button", { name: "新建" }).click();
    await page.getByRole("menuitem", { name: "文件夹" }).click();

    const input = explorer().getByRole("textbox", { name: "重命名" });
    await input.waitFor();
    assert.equal(await input.inputValue(), "新建文件夹");

    // 非法名称应被拦截并显示错误提示
    await input.fill("非法:目录");
    await input.press("Enter");
    await explorer().locator('[data-slot="inline-rename-error"]').waitFor();

    // 改为合法名称并回车保存
    await input.fill("M3测试目录");
    await input.press("Enter");
    await rowByName("M3测试目录").waitFor();
  });

  it("OPS-04/05/06：条目右键与空白处右键菜单正常工作，且支持二级子菜单切换视图", async () => {
    // 1. 右键未选中条目自动单选并弹出顶部快捷操作条
    const row = rowByName("示例01-季度复盘报告.docx");
    await row.click({ button: "right" });

    const menu = page.locator('[data-slot="win-context-menu-content"]');
    await menu.waitFor();
    assert.equal(await row.getAttribute("data-selected"), "true");
    await menu.getByRole("menuitem", { name: "复制文件地址" }).click();
    await explorer().locator('[data-slot="win-toast-item"]').waitFor();

    // 2. 右键列表右侧空白区，通过二级子菜单切换为大图标视图
    const viewport = explorer().locator('[data-slot="details-viewport"]');
    const box = await viewport.boundingBox();
    assert.ok(box);
    await page.mouse.click(box.x + 650, box.y + 80, { button: "right" });

    const blankMenu = page.locator('[data-slot="win-context-menu-content"]');
    await blankMenu.waitFor();
    await blankMenu.getByRole("menuitem", { name: "查看" }).hover();
    const largeIconsItem = page.getByRole("menuitemradio", { name: "大图标" });
    await largeIconsItem.waitFor();
    await largeIconsItem.click();
    await explorer().locator('ul[data-slot="large-icons-list"]').waitFor();
  });

  it("OPS-09：Delete 键弹出删除确认弹窗，取消保留、确认删除并弹出容器内轻提示", async () => {
    const row = rowByName("示例01-季度复盘报告.docx");
    await row.click();
    await page.keyboard.press("Delete");

    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "取消" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await rowByName("示例01-季度复盘报告.docx").count(), 1);

    await page.keyboard.press("Delete");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "删除" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await rowByName("示例01-季度复盘报告.docx").count(), 0);
    await explorer().locator('[data-slot="win-toast-item"]').waitFor();
  });

  it("OPS-10：剪切条目半透明反馈，跨目录粘贴同名冲突可选择保留两者", async () => {
    // 先复制“示例01-季度复盘报告.docx”到“空文件夹”中制造一次同名环境
    const targetRow = rowByName("示例01-季度复盘报告.docx");
    await targetRow.click();
    await page.keyboard.press("ControlOrMeta+c");

    await rowByName("空文件夹").dblclick();
    await explorer().getByText("此文件夹为空。").waitFor();
    await page.keyboard.press("ControlOrMeta+v");
    await rowByName("示例01-季度复盘报告.docx").waitFor();

    // 返回上一级，剪切原“示例01-季度复盘报告.docx”
    await page.keyboard.press("Backspace");
    await rowByName("示例01-季度复盘报告.docx").waitFor();
    await rowByName("示例01-季度复盘报告.docx").click();
    await page.keyboard.press("ControlOrMeta+x");
    assert.equal(await rowByName("示例01-季度复盘报告.docx").getAttribute("data-cut"), "true");

    // 进入“空文件夹”粘贴，触发同名冲突弹窗并选择“保留两者”
    await rowByName("空文件夹").dblclick();
    await rowByName("示例01-季度复盘报告.docx").waitFor();
    await page.keyboard.press("ControlOrMeta+v");

    const conflictDialog = page.getByRole("dialog");
    await conflictDialog.waitFor();
    await conflictDialog.getByText("保留两者").click();
    await conflictDialog.waitFor({ state: "detached" });
    await rowByName("示例01-季度复盘报告 (1).docx").waitFor();
  });
});

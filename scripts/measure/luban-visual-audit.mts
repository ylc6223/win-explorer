import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright";
import { ensurePreviewServer } from "../lib/preview-server.mjs";
import { type Image, cropImage, decodePng, encodePng, readPng } from "./pixels.mts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const referenceDir = join(root, "docs", "measurements", "luban-figma");
const screenshotsDir = join(referenceDir, "screenshots");
const metricsPath = join(referenceDir, "metrics.json");

type RegionKey =
  | "titleBar"
  | "sidebar"
  | "navigation"
  | "command"
  | "content"
  | "preview"
  | "status";

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ScreenMeta {
  file: string;
  nodeId: string;
  title: string;
  scope: string;
  layoutMode: "window" | "embedded";
  viewMode: string;
  previewOpen: boolean;
  width: number;
  height: number;
}

interface LubanMetrics {
  canvas: {
    window: { width: number; height: number };
    embedded: { width: number; height: number; explorerBox: Box };
  };
  regions: Record<RegionKey | "contentWithPreview", Box>;
  screens: ScreenMeta[];
}

const REGION_LABELS: Record<RegionKey, string> = {
  titleBar: "标题栏",
  sidebar: "侧边栏",
  navigation: "路径搜索栏",
  command: "命令栏",
  content: "内容区",
  preview: "预览面板",
  status: "状态栏",
};

interface CliOptions {
  scope: string;
  only: string[];
  url: string;
  interactions: boolean;
}

function parseCliArgs(argv: string[]): CliOptions {
  let scope = "p1";
  let only: string[] = [];
  let url = process.env.LUBAN_VISUAL_URL ?? "http://127.0.0.1:5178";
  let interactions = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--scope" && argv[i + 1]) {
      scope = argv[++i];
    } else if (arg.startsWith("--scope=")) {
      scope = arg.slice("--scope=".length);
    } else if (arg === "--only" && argv[i + 1]) {
      only = argv[++i]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg.startsWith("--only=")) {
      only = arg
        .slice("--only=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === "--url" && argv[i + 1]) {
      url = argv[++i];
    } else if (arg.startsWith("--url=")) {
      url = arg.slice("--url=".length);
    } else if (arg === "--interactions") {
      interactions = true;
    }
  }

  return { scope, only, url, interactions };
}

function buildRegionsForScreen(
  screen: ScreenMeta,
  metrics: LubanMetrics
): Partial<Record<RegionKey, Box>> {
  if (screen.layoutMode === "embedded") {
    const box = metrics.canvas.embedded.explorerBox;
    const navH = 44;
    const cmdH = 48;
    const statusH = 32;
    return {
      navigation: { x: 0, y: 0, width: box.width, height: navH },
      command: { x: 0, y: navH, width: box.width, height: cmdH },
      content: {
        x: 0,
        y: navH + cmdH,
        width: box.width,
        height: box.height - navH - cmdH - statusH,
      },
      status: { x: 0, y: box.height - statusH, width: box.width, height: statusH },
    };
  }

  const r = metrics.regions;
  const result: Partial<Record<RegionKey, Box>> = {
    titleBar: r.titleBar,
    sidebar: r.sidebar,
    navigation: r.navigation,
    command: r.command,
    content: screen.previewOpen ? r.contentWithPreview : r.content,
    status: r.status,
  };
  if (screen.previewOpen) {
    result.preview = r.preview;
  }
  return result;
}

function createTriptych(left: Image, middle: Image, right: Image): Image {
  const gap = 8;
  const width = left.width + middle.width + right.width + gap * 2;
  const height = left.height;
  const data = Buffer.alloc(width * height * 4, 229);

  for (let y = 0; y < height; y++) {
    const rowDst = y * width * 4;
    const rowSrc = y * left.width * 4;
    left.data.copy(data, rowDst, rowSrc, rowSrc + left.width * 4);
    middle.data.copy(data, rowDst + (left.width + gap) * 4, rowSrc, rowSrc + middle.width * 4);
    right.data.copy(
      data,
      rowDst + (left.width + middle.width + gap * 2) * 4,
      rowSrc,
      rowSrc + right.width * 4
    );
  }
  return { width, height, data };
}

interface ScreenReport {
  file: string;
  stem: string;
  title: string;
  overallDiffPct: number;
  regions: Partial<Record<RegionKey, number>>;
}

interface AuditReport {
  scope: string;
  generatedAt: string;
  screens: ScreenReport[];
}

function formatPct(pct: number, prev?: number): string {
  const base = `${pct.toFixed(2)}%`;
  if (prev === undefined) return base;
  const delta = pct - prev;
  if (Math.abs(delta) < 0.01) return base;
  return `${base} (${delta > 0 ? "+" : ""}${delta.toFixed(2)}%)`;
}

async function prepareInteractiveScreen(page: import("playwright").Page, stem: string) {
  if (stem === "E02-tag-manager" || stem === "E02-A-tag-color") {
    await page.locator('button[aria-label="操作"]').click();
    await page.getByRole("menuitemcheckbox", { name: "显示隐藏文件" }).click();
    await page.keyboard.press("Escape");
    await page.locator('[data-path$="/汽车模型.ldb"]').first().click();
    await page.getByRole("button", { name: "所有标签" }).click();
    await page.getByRole("dialog", { name: "标签管理" }).waitFor();
    if (stem === "E02-A-tag-color") {
      await page.getByRole("button", { name: "修改颜色 紧急" }).click();
      await page.getByRole("dialog", { name: "选择颜色" }).waitFor();
      await page.mouse.move(0, 0);
    }
  } else if (stem === "A05-preview-detail") {
    // 开启显示隐藏文件、选中 汽车模型.ldb 并保持操作菜单展开
    const actionsBtn = page.locator('button[aria-label="操作"]');
    await actionsBtn.click();
    const toggleItem = page.locator('[role="menuitemcheckbox"]', { hasText: "显示隐藏文件" });
    await toggleItem.waitFor({ state: "visible", timeout: 5000 });
    await toggleItem.click();
    await page.waitForTimeout(150);

    const modelItem = page.locator('[data-path$="/汽车模型.ldb"]');
    if ((await modelItem.count()) > 0) {
      await modelItem.first().click();
      await page.waitForTimeout(120);
    }

    const menuVisible = await page.locator('[data-slot="luban-dropdown-menu-content"]').isVisible();
    if (!menuVisible) {
      await actionsBtn.click();
      await page.locator('[data-slot="luban-dropdown-menu-content"]').waitFor({ state: "visible" });
    }
    await page.waitForTimeout(150);
  } else if (stem === "A07-rename") {
    const modelItem = page.locator('[data-path$="/汽车模型.ldb"]');
    if ((await modelItem.count()) > 0) {
      await modelItem.first().click();
    } else {
      await page.locator("[data-path]").last().click();
    }
    await page.waitForTimeout(100);
    await page.locator('[data-slot="explorer-content"]').press("F2");
    await page.locator('input[aria-label="重命名"]').waitFor({ state: "visible", timeout: 5000 });
    await page.waitForTimeout(120);
  } else if (stem === "C02-new-menu") {
    await page.locator('button[aria-label="更多新建选项"]').click();
    await page
      .locator('[data-slot="luban-dropdown-menu-content"]')
      .waitFor({ state: "visible", timeout: 5000 });
    await page.waitForTimeout(120);
  }
}

async function captureInteractionsGallery(
  page: import("playwright").Page,
  url: string,
  outDir: string
) {
  const galleryDir = join(outDir, "interactions");
  mkdirSync(galleryDir, { recursive: true });
  const canvas = page.locator('[data-slot="luban-compare-canvas"]');

  const loadBase = async (screenFile = "A01-default.png") => {
    await page.keyboard.press("Escape").catch(() => {});
    await page.evaluate(() => {
      document.body.style.pointerEvents = "";
    });
    const targetUrl = `${url}/#/luban-compare?screen=${encodeURIComponent(screenFile)}&capture=1`;
    if (page.url() === targetUrl) {
      await page.reload({ waitUntil: "networkidle" });
    } else {
      await page.goto(targetUrl, { waitUntil: "networkidle" });
    }
    await canvas.waitFor({ state: "visible", timeout: 15000 });
    await page.locator("[data-path]").first().waitFor({ state: "visible", timeout: 10000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForTimeout(180);
  };

  const snap = async (filename: string) => {
    const buf = await canvas.screenshot({ animations: "disabled", caret: "hide", scale: "css" });
    writeFileSync(join(galleryDir, filename), buf);
  };

  const entries: Array<{ file: string; label: string }> = [];

  // 1. 悬停态
  await loadBase("A01-default.png");
  await page.locator("[data-path]").first().hover();
  await page.waitForTimeout(120);
  await snap("01-hover.png");
  entries.push({ file: "01-hover.png", label: "中图标项悬停态" });

  // 2. 多选 2 项选中态
  await loadBase("A01-default.png");
  await page.locator("[data-path]").nth(0).click();
  await page
    .locator("[data-path]")
    .nth(1)
    .click({ modifiers: ["ControlOrMeta"] });
  await page.waitForTimeout(120);
  await snap("02-selected.png");
  entries.push({ file: "02-selected.png", label: "多选 2 项选中态（中性灰底 + 灰描边）" });

  // 3. 剪切半透明态
  await loadBase("A01-default.png");
  await page.locator("[data-path]").nth(0).click();
  await page.locator('[data-slot="explorer-content"]').press("ControlOrMeta+x");
  await page.waitForTimeout(120);
  await snap("03-cut.png");
  entries.push({ file: "03-cut.png", label: "Ctrl+X 剪切半透明态" });

  // 4. 框选矩形
  await loadBase("A01-default.png");
  const viewBox = await page.locator('[data-slot="medium-icons-view"]').boundingBox();
  if (viewBox) {
    await page.mouse.move(viewBox.x + 8, viewBox.y + 8);
    await page.mouse.down();
    await page.mouse.move(viewBox.x + 210, viewBox.y + 120, { steps: 6 });
    await page.waitForTimeout(120);
    await snap("04-marquee.png");
    await page.mouse.up();
    entries.push({ file: "04-marquee.png", label: "空白处拖动框选矩形" });
  }

  // 5. 条目右键菜单（含顶部快捷图标条）
  await loadBase("A01-default.png");
  await page.locator("[data-path]").nth(0).click({ button: "right" });
  await page.locator('[data-slot="luban-context-menu-content"]').waitFor({ state: "visible" });
  await page.waitForTimeout(120);
  await snap("05-context-menu-item.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  entries.push({ file: "05-context-menu-item.png", label: "条目右键菜单（顶部快捷图标条）" });

  // 6. 空白处右键菜单
  await loadBase("A01-default.png");
  const blankBox = await page.locator('[data-slot="medium-icons-view"]').boundingBox();
  if (blankBox) {
    await page.mouse.click(blankBox.x + 560, blankBox.y + 240, { button: "right" });
    await page.locator('[data-slot="luban-context-menu-content"]').waitFor({ state: "visible" });
    await page.waitForTimeout(120);
    await snap("06-context-menu-blank.png");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    entries.push({ file: "06-context-menu-blank.png", label: "空白处右键菜单" });
  }

  // 7. 排序下拉菜单
  await loadBase("A01-default.png");
  await page.locator('button[aria-label="排序"]').click();
  await page.locator('[data-slot="luban-dropdown-menu-content"]').waitFor({ state: "visible" });
  await page.waitForTimeout(120);
  await snap("07-sort-menu.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  entries.push({ file: "07-sort-menu.png", label: "排序下拉菜单（激活灰底 + 箭头翻转 + 对勾）" });

  // 8. 布局下拉菜单
  await loadBase("A01-default.png");
  await page.locator('button[aria-label="布局"]').click();
  await page.locator('[data-slot="luban-dropdown-menu-content"]').waitFor({ state: "visible" });
  await page.waitForTimeout(120);
  await snap("08-layout-menu.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  entries.push({ file: "08-layout-menu.png", label: "布局下拉菜单（视图图标 + 蓝字激活态）" });

  // 9. 删除确认弹窗
  await loadBase("A01-default.png");
  await page.locator("[data-path]").nth(0).click();
  await page
    .locator("[data-path]")
    .nth(1)
    .click({ modifiers: ["ControlOrMeta"] });
  await page.locator('[data-slot="explorer-content"]').press("Delete");
  await page.locator('[data-slot="luban-dialog-content"]').waitFor({ state: "visible" });
  await page.waitForTimeout(120);
  await snap("09-delete-dialog.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  entries.push({ file: "09-delete-dialog.png", label: "Delete 删除确认弹窗" });

  // 10. 复制粘贴同名冲突弹窗（同目录复制会直接生成副本，故在子目录新建同名文件夹后粘贴回上级目录触发）
  await loadBase("A01-default.png");
  await page.locator('[data-path="/User/huangfusen/install"]').dblclick();
  await page
    .locator('[data-path="/User/huangfusen/install/setup.exe"]')
    .waitFor({ state: "visible", timeout: 10000 });
  await page
    .locator('button[aria-label="新建文件夹"], button:has-text("新建文件夹")')
    .first()
    .click();
  const renameInput = page.locator('input[aria-label="重命名"]');
  await renameInput.waitFor({ state: "visible", timeout: 5000 });
  await renameInput.fill("LUBAN-Report");
  await renameInput.press("Enter");
  await page
    .locator('[data-path="/User/huangfusen/install/LUBAN-Report"]')
    .waitFor({ state: "visible", timeout: 10000 });
  await page.locator('[data-path="/User/huangfusen/install/LUBAN-Report"]').click();
  await page.locator('[data-slot="explorer-content"]').press("ControlOrMeta+c");
  await page.waitForTimeout(80);
  await page.getByRole("button", { name: "huangfusen" }).click();
  await page
    .locator('[data-path="/User/huangfusen/LUBAN-Report"]')
    .waitFor({ state: "visible", timeout: 10000 });
  await page.locator('[data-slot="explorer-content"]').press("ControlOrMeta+v");
  await page.locator('[data-slot="luban-dialog-content"]').waitFor({ state: "visible" });
  await page.waitForTimeout(120);
  await snap("10-conflict-dialog.png");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  entries.push({ file: "10-conflict-dialog.png", label: "粘贴同名冲突处理弹窗" });

  const indexLines = [
    "# LUBAN 交互态实拍走查索引",
    "",
    `生成时间：${new Date().toISOString()}`,
    "",
    "| 文件 | 交互场景 |",
    "| :--- | :--- |",
    ...entries.map((item) => `| \`${item.file}\` | ${item.label} |`),
    "",
  ];
  const indexPath = join(galleryDir, "INDEX.md");
  writeFileSync(indexPath, indexLines.join("\n"));
  console.log(indexLines.join("\n"));
  console.log(`\n交互态实拍已写入：${galleryDir}`);
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const metrics = JSON.parse(readFileSync(metricsPath, "utf8")) as LubanMetrics;

  const selected = metrics.screens.filter((screen) => {
    if (opts.only.length > 0) {
      const stem = screen.file.replace(/\.png$/i, "");
      return opts.only.includes(stem) || opts.only.includes(screen.file);
    }
    return opts.scope === "all" || screen.scope === opts.scope;
  });

  if (!opts.interactions && selected.length === 0) {
    throw new Error(`未找到匹配的基准画板（scope=${opts.scope}, only=${opts.only.join(",")}）`);
  }

  const outDir = join(root, "test-results", "luban-visual-audit", opts.scope);
  mkdirSync(outDir, { recursive: true });

  const prevReportPath = join(outDir, "report.json");
  const prevReport = existsSync(prevReportPath)
    ? (JSON.parse(readFileSync(prevReportPath, "utf8")) as AuditReport)
    : null;

  const stopPreview = await ensurePreviewServer(opts.url, { root });
  let browser: Awaited<ReturnType<typeof chromium.launch>>;
  try {
    browser = await chromium.launch({ channel: "chrome" });
  } catch {
    browser = await chromium.launch();
  }

  try {
    const page = await browser.newPage({
      viewport: { width: 1680, height: 1120 },
      deviceScaleFactor: 1,
    });

    if (opts.interactions) {
      await captureInteractionsGallery(page, opts.url, outDir);
      return;
    }

    const reports: ScreenReport[] = [];

    for (const screen of selected) {
      const stem = screen.file.replace(/\.png$/i, "");
      const screenOutDir = join(outDir, stem);
      mkdirSync(screenOutDir, { recursive: true });

      // 弹窗相对视口居中，截取弹窗画板时让视口与设计稿同尺寸。
      await page.setViewportSize(
        stem === "E02-tag-manager" || stem === "E02-A-tag-color"
          ? { width: screen.width, height: screen.height }
          : { width: 1680, height: 1120 }
      );
      const targetUrl = `${opts.url}/#/luban-compare?screen=${encodeURIComponent(screen.file)}&capture=1`;
      await page.goto(targetUrl, { waitUntil: "networkidle" });

      const canvas = page.locator('[data-slot="luban-compare-canvas"]');
      await canvas.waitFor({ state: "visible", timeout: 15000 });
      await page
        .locator("[data-path]")
        .first()
        .waitFor({ state: "visible", timeout: 10000 })
        .catch(() => {});
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await page.waitForTimeout(150);
      await prepareInteractiveScreen(page, stem);
      await page.waitForTimeout(100);

      const webBuf = await canvas.screenshot({
        animations: "disabled",
        caret: "hide",
        scale: "css",
      });
      const webImg = decodePng(webBuf);
      const rawRefImg = readPng(join(screenshotsDir, screen.file));
      const refImg =
        screen.layoutMode === "embedded"
          ? cropImage(
              rawRefImg,
              metrics.canvas.embedded.explorerBox.x,
              metrics.canvas.embedded.explorerBox.y,
              metrics.canvas.embedded.explorerBox.width,
              metrics.canvas.embedded.explorerBox.height
            )
          : rawRefImg;

      if (webImg.width !== refImg.width || webImg.height !== refImg.height) {
        throw new Error(
          `${screen.file} 尺寸不一致：Web ${webImg.width}×${webImg.height} vs Figma ${refImg.width}×${refImg.height}`
        );
      }

      const diffData = Buffer.alloc(refImg.width * refImg.height * 4);
      const diffCount = pixelmatch(
        refImg.data,
        webImg.data,
        diffData,
        refImg.width,
        refImg.height,
        {
          threshold: 0.1,
          includeAA: true,
        }
      );
      const overallDiffPct = (diffCount / (refImg.width * refImg.height)) * 100;

      const regionBoxes = buildRegionsForScreen(screen, metrics);
      const regions: Partial<Record<RegionKey, number>> = {};
      for (const [key, box] of Object.entries(regionBoxes) as [RegionKey, Box][]) {
        const refCrop = cropImage(refImg, box.x, box.y, box.width, box.height);
        const webCrop = cropImage(webImg, box.x, box.y, box.width, box.height);
        const regDiff = pixelmatch(refCrop.data, webCrop.data, undefined, box.width, box.height, {
          threshold: 0.1,
          includeAA: true,
        });
        regions[key] = (regDiff / (box.width * box.height)) * 100;
      }

      const diffImg: Image = { width: refImg.width, height: refImg.height, data: diffData };
      const triptych = createTriptych(refImg, webImg, diffImg);
      writeFileSync(join(screenOutDir, "web.png"), webBuf);
      writeFileSync(join(screenOutDir, "triptych.png"), encodePng(triptych));

      reports.push({
        file: screen.file,
        stem,
        title: screen.title,
        overallDiffPct,
        regions,
      });
    }

    const report: AuditReport = {
      scope: opts.scope,
      generatedAt: new Date().toISOString(),
      screens: reports,
    };
    writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2));

    const prevMap = new Map(prevReport?.screens.map((s) => [s.file, s]) ?? []);
    const hotRegions: Array<{ screen: string; region: RegionKey; pct: number }> = [];

    const lines: string[] = [
      `# LUBAN 视觉对齐审计报告（scope: ${opts.scope}）`,
      "",
      `生成时间：${report.generatedAt}`,
      "",
      "| 画板 | 整图 | 标题栏 | 侧边栏 | 路径搜索栏 | 命令栏 | 内容区 | 预览面板 | 状态栏 |",
      "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ];

    for (const s of reports) {
      const prev = prevMap.get(s.file);
      const cell = (k: RegionKey) =>
        s.regions[k] === undefined ? "-" : formatPct(s.regions[k], prev?.regions[k]);
      lines.push(
        `| ${s.stem} | ${formatPct(s.overallDiffPct, prev?.overallDiffPct)} | ${cell("titleBar")} | ${cell("sidebar")} | ${cell("navigation")} | ${cell("command")} | ${cell("content")} | ${cell("preview")} | ${cell("status")} |`
      );
      for (const [k, pct] of Object.entries(s.regions) as [RegionKey, number][]) {
        hotRegions.push({ screen: s.stem, region: k, pct });
      }
    }

    hotRegions.sort((a, b) => b.pct - a.pct);
    lines.push("", "## 高差异热区 Top 10", "");
    for (const item of hotRegions.slice(0, 10)) {
      lines.push(
        `- **${item.screen} / ${REGION_LABELS[item.region]}**：${item.pct.toFixed(2)}%（\`${item.screen}/triptych.png\`）`
      );
    }
    lines.push("");

    const summaryPath = join(outDir, "SUMMARY.md");
    writeFileSync(summaryPath, lines.join("\n"));
    console.log(lines.join("\n"));
    console.log(`\n报告已写入：${summaryPath}`);
  } finally {
    await browser.close();
    await stopPreview?.();
  }
}

await main();

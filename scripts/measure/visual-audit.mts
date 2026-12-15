import { type ChildProcess, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { platform, release } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import pixelmatch from "pixelmatch";
import { type Locator, type Page, chromium } from "playwright";
import { type Image, cropImage, decodePng, encodePng } from "./pixels.mts";
import {
  type Box,
  type NativeCapture,
  REGIONS,
  type Region,
  nativeRegions,
  nativeTextMask,
} from "./visual-native.mts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const referenceDir = join(root, "docs", "measurements", "explorer-24h2");
const screenshots = join(referenceDir, "screenshots");

const SCOPES: Record<string, readonly string[] | "all"> = {
  m1: [
    "01-details.png",
    "compact-01-details.png",
    "dark-01-details.png",
    "04-large-icons.png",
    "15-empty.png",
  ],
  m2: ["02-details-select-hover.png", "03-details-inactive.png", "11-marquee.png"],
  m3: ["08-new-menu.png", "09-context-menu.png", "dark-09-context-menu.png", "10-rename.png"],
  m4: [
    "05-navpane-deep.png",
    "compact-05-navpane-deep.png",
    "dark-05-navpane-deep.png",
    "06-address-edit.png",
    "07-breadcrumb-dropdown.png",
    "13-narrow.png",
  ],
  all: "all",
};

const REGION_LABELS: Record<Region, string> = {
  navigation: "导航栏",
  command: "命令栏",
  sidebar: "侧边栏",
  content: "内容区",
  status: "状态栏",
};

const dpr = 1;
const viewport = { width: 1680, height: 1120 };
const matchOptions = { threshold: 0.1, includeAA: true };
const hideTextCss = `${[
  ".compare-canvas .we-explorer",
  ".compare-canvas .we-explorer *",
  ".compare-canvas .we-explorer ::before",
  ".compare-canvas .we-explorer ::after",
  ".compare-canvas .we-explorer ::placeholder",
].join(", ")} { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }`;
const screenshotOptions = { animations: "disabled", caret: "hide", scale: "css" } as const;

interface CliOptions {
  scope: string;
  only: string[];
  url: string;
}

function parseCliArgs(argv: string[]): CliOptions {
  let scope = "m1";
  let only: string[] = [];
  let url = process.env.EXPLORER_VISUAL_URL ?? "http://127.0.0.1:5178";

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
    }
  }

  return { scope, only, url };
}

function json<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
}

function sha256(buffer: Buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function inferWebTextMask(original: Image, hidden: Image) {
  if (original.width !== hidden.width || original.height !== hidden.height) {
    throw new Error("Web 文字隐藏前后的画布尺寸不一致。");
  }
  const originalPixels = new Uint32Array(
    original.data.buffer,
    original.data.byteOffset,
    original.width * original.height
  );
  const hiddenPixels = new Uint32Array(
    hidden.data.buffer,
    hidden.data.byteOffset,
    hidden.width * hidden.height
  );
  return Uint8Array.from(originalPixels, (pixel, i) => Number(pixel !== hiddenPixels[i]));
}

function compareBoxes(
  native: Image,
  web: Image,
  nativeMask: Uint8Array,
  webMask: Uint8Array,
  nativeBox: Box,
  webBox: Box,
  writeDiff = false
) {
  const width = Math.min(
    nativeBox.width,
    webBox.width,
    native.width - nativeBox.x,
    web.width - webBox.x
  );
  const height = Math.min(
    nativeBox.height,
    webBox.height,
    native.height - nativeBox.y,
    web.height - webBox.y
  );
  if (
    width <= 0 ||
    height <= 0 ||
    nativeBox.x < 0 ||
    nativeBox.y < 0 ||
    webBox.x < 0 ||
    webBox.y < 0
  ) {
    return null;
  }

  const a = cropImage(native, nativeBox.x, nativeBox.y, width, height);
  const b = cropImage(web, webBox.x, webBox.y, width, height);
  const mask = new Uint8Array(width * height);
  let maskedPixels = 0;
  let nativeTextPixels = 0;
  let webTextPixels = 0;
  for (let y = 0; y < height; y++) {
    const nativeOffset = (nativeBox.y + y) * native.width + nativeBox.x;
    const webOffset = (webBox.y + y) * web.width + webBox.x;
    for (let x = 0; x < width; x++) {
      const nativeText = nativeMask[nativeOffset + x];
      const webText = webMask[webOffset + x];
      nativeTextPixels += nativeText;
      webTextPixels += webText;
      const text = nativeText | webText;
      mask[y * width + x] = text;
      maskedPixels += text;
    }
  }

  const diff = writeDiff ? Buffer.alloc(width * height * 4) : null;
  const differingPixels = pixelmatch(a.data, b.data, diff, width, height, {
    ...matchOptions,
    ignoreMask: mask,
    alpha: 0.2,
  });
  if (diff) {
    for (let index = 0; index < mask.length; index++) {
      if (mask[index]) diff.writeUInt32BE(0xb4cdedff, index * 4);
    }
  }
  const comparedPixels = mask.length - maskedPixels;
  return {
    width,
    height,
    nativeOrigin: [nativeBox.x, nativeBox.y],
    webOrigin: [webBox.x, webBox.y],
    nativeTextPixels,
    webTextPixels,
    maskedPixels,
    comparedPixels,
    differingPixels,
    differencePercent: comparedPixels ? (differingPixels / comparedPixels) * 100 : null,
    diff: diff ? { width, height, data: diff } : null,
    croppedNative: a,
    croppedWeb: b,
  };
}

/** 将真机、Web、差异热力图横向拼为三联对比图，中间用 4px 分割线隔开 */
function composeTriptych(left: Image, middle: Image, right: Image): Image {
  const divider = 4;
  const height = Math.min(left.height, middle.height, right.height);
  const totalWidth = left.width + divider + middle.width + divider + right.width;
  const data = Buffer.alloc(totalWidth * height * 4);

  // 先用深灰色填满底板（作为分割线颜色）
  for (let i = 0; i < totalWidth * height; i++) {
    data.writeUInt32BE(0x64748bff, i * 4);
  }

  const blit = (src: Image, destX: number) => {
    const rowBytes = src.width * 4;
    for (let y = 0; y < height; y++) {
      const srcOffset = y * rowBytes;
      const destOffset = (y * totalWidth + destX) * 4;
      src.data.copy(data, destOffset, srcOffset, srcOffset + rowBytes);
    }
  };

  blit(left, 0);
  blit(middle, left.width + divider);
  blit(right, left.width + divider + middle.width + divider);

  return { width: totalWidth, height, data };
}

async function webRegions(explorer: Locator): Promise<Record<Region, Box | undefined>> {
  return explorer.evaluate((element) => {
    const origin = element.getBoundingClientRect();
    const bounds = (target: Element | null | undefined) => {
      if (!target) return undefined;
      const box = target.getBoundingClientRect();
      const x = Math.round(box.left - origin.left);
      const y = Math.round(box.top - origin.top);
      return {
        x,
        y,
        width: Math.round(box.right - origin.left) - x,
        height: Math.round(box.bottom - origin.top) - y,
      };
    };
    const nav = element.querySelector("nav")?.parentElement;
    return {
      navigation: bounds(nav),
      command: bounds(nav?.nextElementSibling),
      sidebar: bounds(element.querySelector("aside")),
      content: bounds(element.querySelector("main")),
      status: bounds(element.querySelector("footer")),
    };
  });
}

async function isServerAlive(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

/** 若本地未启动预览服务，自动拉起 playground 的 vite preview 并在结束后关闭 */
async function ensurePreviewServer(baseUrl: string): Promise<(() => Promise<void>) | null> {
  if (await isServerAlive(baseUrl)) {
    return null;
  }
  const parsed = new URL(baseUrl);
  const port = parsed.port || "5178";
  const host = parsed.hostname || "127.0.0.1";
  const distIndex = join(root, "apps", "playground", "dist", "index.html");
  if (!existsSync(distIndex)) {
    throw new Error(
      `未检测到运行中的 Playground 服务 (${baseUrl})，且尚未构建 apps/playground/dist。请先运行 pnpm -r build。`
    );
  }

  console.log(`未检测到运行中的服务，自动启动临时预览服务 ${baseUrl} ...`);
  const child: ChildProcess = spawn(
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
        await new Promise<void>((resolve) => {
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

async function selectCompareCase(page: Page, filename: string) {
  await page.locator("#compare-reference").selectOption(filename);
  const name = filename.replace(/^(dark|compact)-/, "");
  const mode =
    name === "04-large-icons.png"
      ? "icons"
      : /^(05-navpane-deep|07-breadcrumb-dropdown|12-tabs|15-empty)\.png$/.test(name)
        ? "empty"
        : "details";

  await page.waitForFunction(
    ({ filename, mode }) => {
      if (document.querySelector(".compare-filename")?.textContent !== filename) return false;
      const explorer = document.querySelector<HTMLElement>(".compare-canvas .we-explorer");
      if (
        explorer?.dataset.theme !== (filename.startsWith("dark-") ? "win11-dark" : "win11-light") ||
        explorer?.dataset.density !== (filename.startsWith("compact-") ? "compact" : "normal")
      ) {
        return false;
      }
      switch (mode) {
        case "icons":
          return explorer.querySelectorAll('ul[aria-label="文件列表"] li').length === 14;
        case "empty":
          return explorer.querySelector("output")?.textContent?.includes("此文件夹为空。") === true;
        default:
          return explorer.querySelectorAll('table[aria-label="文件列表"] tbody tr').length === 14;
      }
    },
    { filename, mode },
    { timeout: 10_000 }
  );
}

async function prepareCaseInteraction(
  page: Page,
  explorer: Locator,
  filename: string
): Promise<() => Promise<void>> {
  const detailsRow = (path: string) =>
    explorer.locator(`table[aria-label="文件列表"] tbody tr[data-path="${path}"]`);

  // 每次进入新用例前先确保鼠标未按下且不在列表项上悬停
  await page.mouse.move(0, 0);

  if (filename === "02-details-select-hover.png") {
    // 复现单选“预算表.xlsx”（带键盘焦点框）+ 悬停“汇报.pptx”
    await detailsRow("/WE-Test/演示视频.mp4").click();
    await page.keyboard.press("ArrowDown");
    await detailsRow("/WE-Test/汇报.pptx").hover();
    return async () => {
      await page.mouse.move(0, 0);
      await page.keyboard.press("Escape");
    };
  }

  if (filename === "03-details-inactive.png") {
    // 复现多选“汇报.pptx / 说明.txt / 预算表.xlsx”后组件失焦的灰色选中态
    await detailsRow("/WE-Test/汇报.pptx").click();
    await detailsRow("/WE-Test/说明.txt").click({ modifiers: ["ControlOrMeta"] });
    await detailsRow("/WE-Test/预算表.xlsx").click({ modifiers: ["ControlOrMeta"] });
    await page.locator(".compare-heading").click();
    await page.mouse.move(0, 0);
    return async () => {
      await explorer.locator("main").click({ position: { x: 1000, y: 500 } });
      await page.mouse.move(0, 0);
    };
  }

  if (filename === "11-marquee.png") {
    // 复现从右侧空白处拖至“照片.jpg”行的实时框选（命中 6 项）
    const box = await explorer.boundingBox();
    if (!box) {
      throw new Error("无法获取 .we-explorer 边界框以执行框选。");
    }
    await page.mouse.move(box.x + 1160, box.y + 336);
    await page.mouse.down();
    await page.mouse.move(box.x + 175, box.y + 485, { steps: 12 });
    return async () => {
      await page.mouse.up();
      await page.mouse.move(0, 0);
      await page.keyboard.press("Escape");
    };
  }

  if (filename === "08-new-menu.png") {
    // 复现点击命令栏“新建”按钮弹出下拉菜单
    await explorer.getByRole("button", { name: "新建" }).click();
    await page.locator('[data-slot="win-dropdown-menu-content"]').waitFor();
    return async () => {
      await page.keyboard.press("Escape");
    };
  }

  if (filename === "09-context-menu.png" || filename === "dark-09-context-menu.png") {
    // 复现右键点击“说明.txt”弹出 Win11 上下文菜单
    await detailsRow("/WE-Test/说明.txt").click({ button: "right" });
    await page.locator('[data-slot="win-context-menu-content"]').waitFor();
    return async () => {
      await page.keyboard.press("Escape");
    };
  }

  if (filename === "10-rename.png") {
    // 复现选中“需求说明.docx”后按 F2 进入原地重命名状态
    await detailsRow("/WE-Test/需求说明.docx").click();
    await page.keyboard.press("F2");
    await explorer.getByRole("textbox", { name: "重命名" }).waitFor();
    return async () => {
      await page.keyboard.press("Escape");
    };
  }

  if (filename === "06-address-edit.png") {
    // 复现点击地址栏右侧空白区进入路径编辑状态
    const nav = explorer.getByRole("navigation", { name: "地址栏" });
    const navBox = await nav.boundingBox();
    if (!navBox) {
      throw new Error("无法获取地址栏边界框以进入编辑状态。");
    }
    await page.mouse.click(navBox.x + navBox.width - 24, navBox.y + navBox.height / 2);
    await explorer.getByRole("textbox", { name: "地址栏路径输入" }).waitFor();
    return async () => {
      await page.keyboard.press("Escape");
    };
  }

  if (filename === "07-breadcrumb-dropdown.png") {
    // 复现点击“2026”后的 > 箭头展开子目录菜单，等待菜单项加载完成
    await explorer.getByRole("button", { name: "展开 2026" }).click();
    await page.getByRole("menuitem", { name: "设计稿" }).waitFor();
    return async () => {
      await page.keyboard.press("Escape");
    };
  }

  return async () => {};
}

interface RegionScore {
  width: number;
  height: number;
  differencePercent: number | null;
  differingPixels: number;
  comparedPixels: number;
}

interface CaseReport {
  filename: string;
  stem: string;
  alignedDifferencePercent: number | null;
  regions: Record<Region, RegionScore | null>;
  triptychPath: string;
}

function resolveCandidates(allPngs: string[], cli: CliOptions): { label: string; files: string[] } {
  if (cli.only.length > 0) {
    const normalized = cli.only.map((item) => (item.endsWith(".png") ? item : `${item}.png`));
    const files = normalized.filter((name) => allPngs.includes(name));
    if (files.length === 0) {
      throw new Error(`--only 未匹配到任何基准截图：${cli.only.join(", ")}`);
    }
    return { label: "custom", files };
  }

  const preset = SCOPES[cli.scope];
  if (!preset) {
    throw new Error(`不支持的 --scope=${cli.scope}，可选值：${Object.keys(SCOPES).join(" / ")}`);
  }
  if (preset === "all") {
    return { label: "all", files: allPngs };
  }
  const files = preset.filter((name) => allPngs.includes(name));
  return { label: cli.scope, files };
}

function formatPercent(value: number | null | undefined): string {
  return typeof value === "number" ? `${value.toFixed(2)}%` : "-";
}

function buildSummaryMarkdown(
  scopeLabel: string,
  cases: CaseReport[],
  previousReport: { cases?: CaseReport[] } | null
): string {
  const prevByFile = new Map(previousReport?.cases?.map((c) => [c.filename, c]) ?? []);
  const lines: string[] = [
    `# 视觉对齐检查报告（scope: \`${scopeLabel}\`）`,
    "",
    "> 以下所有对比均基于真实 `<FileExplorer />`（`#/compare` 1:1 渲染），已按导航栏顶部对齐（排除真机系统标签栏 38px 错位），并遮罩跨平台字体差异。",
    "",
    "## 一、分用例区域差异率总表",
    "",
    "| 基准截图 | 对齐总差异 | 导航栏 | 命令栏 | 侧边栏 | 内容区 | 状态栏 | 三联对比图 |",
    "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |",
  ];

  const hotspots: { filename: string; region: Region; percent: number }[] = [];

  for (const item of cases) {
    const prev = prevByFile.get(item.filename);
    const delta =
      typeof item.alignedDifferencePercent === "number" &&
      typeof prev?.alignedDifferencePercent === "number"
        ? item.alignedDifferencePercent - prev.alignedDifferencePercent
        : null;
    const deltaStr =
      delta === null || Math.abs(delta) < 0.01
        ? ""
        : delta < 0
          ? ` (${delta.toFixed(2)}%)`
          : ` (+${delta.toFixed(2)}%)`;

    const cols = REGIONS.map((region) => {
      const score = item.regions[region];
      if (score && typeof score.differencePercent === "number") {
        hotspots.push({ filename: item.filename, region, percent: score.differencePercent });
      }
      return formatPercent(score?.differencePercent);
    });

    lines.push(
      `| \`${item.filename}\` | **${formatPercent(item.alignedDifferencePercent)}**${deltaStr} | ${cols.join(" | ")} | \`${item.stem}/triptych.png\` |`
    );
  }

  hotspots.sort((a, b) => b.percent - a.percent);
  lines.push("", "## 二、高差异热区排行（优先排查）", "");
  for (const spot of hotspots.slice(0, 10)) {
    lines.push(
      `- **${spot.percent.toFixed(2)}%** — \`${spot.filename}\` · ${REGION_LABELS[spot.region]}（\`${spot.region}\`）`
    );
  }

  lines.push(
    "",
    "## 三、下一步（AI 自动化视觉检查流程）",
    "",
    "1. 按上方高差异热区顺序打开对应 `<stem>/triptych.png`（左：真机｜中：Web｜右：红色差异图）；",
    "2. 将差异分为「A 类客观可自修（底色、边框、间距、尺寸、对齐）」与「B 类需用户拍板（字体、图标素材、架构取舍、后续里程碑占位）」；",
    "3. 自动修复 A 类问题并复跑 `pnpm visual:audit`，确认差异下降后再将剩余 B 类清单交由用户确认。",
    ""
  );

  return lines.join("\n");
}

async function run() {
  const cli = parseCliArgs(process.argv.slice(2));
  const allPngs = readdirSync(screenshots)
    .filter((name) => name.endsWith(".png"))
    .sort();
  if (!allPngs.length) throw new Error("基准截图目录为空。");

  const { label, files: candidates } = resolveCandidates(allPngs, cli);
  const outputRoot = join(root, "test-results", "visual-audit", label);
  const reportPath = join(outputRoot, "report.json");
  const previousReport = existsSync(reportPath) ? json<{ cases?: CaseReport[] }>(reportPath) : null;

  const stopPreview = await ensurePreviewServer(cli.url);
  const targetUrl = new URL("#/compare", cli.url);
  const requestedChannel = process.env.EXPLORER_VISUAL_CHANNEL;
  let actualChannel = requestedChannel ?? "chromium";
  let browser: Awaited<ReturnType<typeof chromium.launch>>;
  try {
    browser = await chromium.launch({ channel: requestedChannel });
  } catch (error) {
    if (
      !requestedChannel &&
      error instanceof Error &&
      error.message.includes("Executable doesn't exist")
    ) {
      console.log("未找到 Playwright 内置 Chromium，自动回退使用系统 Chrome ...");
      actualChannel = "chrome";
      browser = await chromium.launch({ channel: "chrome" });
    } else {
      await stopPreview?.();
      throw error;
    }
  }
  const reports: CaseReport[] = [];
  let browserVersion = "";

  try {
    browserVersion = browser.version();
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: dpr,
      reducedMotion: "reduce",
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(targetUrl.href);
    await page.locator("#compare-reference").waitFor();

    // 切到“叠图对比” + “1:1 原尺寸” + 关闭“显示叠层”，干净截取 1:1 真实 FileExplorer
    await page.getByRole("button", { name: "叠图对比" }).click();
    await page.getByRole("button", { name: "1:1 原尺寸" }).click();
    await page.getByRole("switch", { name: "显示叠层" }).click();

    const explorer = page.locator(".compare-canvas .we-explorer");
    mkdirSync(outputRoot, { recursive: true });

    for (const filename of candidates) {
      const stem = basename(filename, ".png");
      const sourcePath = join(screenshots, filename);
      const metadata = json<NativeCapture>(join(referenceDir, "uia", `${stem}.json`));
      const original = readFileSync(sourcePath);
      const originalSha256 = sha256(original);
      const fullNative = decodePng(original);
      const { Window: w, Image: i } = metadata;
      const nativeCapture = cropImage(fullNative, w.X - i.X, w.Y - i.Y, w.Width, w.Height);
      const nativeMask = nativeTextMask(metadata, nativeCapture, filename);
      const nativeBoxes = nativeRegions(metadata);

      await selectCompareCase(page, filename);
      await page.mouse.move(0, 0);
      await explorer.evaluate(async (element) => {
        await document.fonts.ready;
        await Promise.all(Array.from(element.querySelectorAll("img"), (image) => image.decode()));
      });

      const cleanupInteraction = await prepareCaseInteraction(page, explorer, filename);
      let liveRegions: Record<Region, Box | undefined>;
      let webPng: Buffer;
      let webMaskedPng: Buffer;
      try {
        liveRegions = await webRegions(explorer);
        webPng = await explorer.screenshot(screenshotOptions);
        webMaskedPng = await explorer.screenshot({ ...screenshotOptions, style: hideTextCss });
      } finally {
        await cleanupInteraction();
      }
      const webImage = decodePng(webPng);
      const webMasked = decodePng(webMaskedPng);
      const webMask = inferWebTextMask(webImage, webMasked);

      // 以真机导航栏顶部作为对齐起点（跳过真机顶部系统标签栏），使三联图横向严丝合缝对齐
      const nativeTopOffset = nativeBoxes.navigation?.y ?? 0;
      const alignedHeight = Math.min(nativeCapture.height - nativeTopOffset, webImage.height);
      const alignedWidth = Math.min(nativeCapture.width, webImage.width);
      const alignedResult = compareBoxes(
        nativeCapture,
        webImage,
        nativeMask,
        webMask,
        { x: 0, y: nativeTopOffset, width: alignedWidth, height: alignedHeight },
        { x: 0, y: 0, width: alignedWidth, height: alignedHeight },
        true
      );
      if (!alignedResult?.diff) {
        throw new Error(`${filename} 无法生成对齐对比图。`);
      }

      const regions = Object.fromEntries(
        REGIONS.map((name) => {
          const nativeBox = nativeBoxes[name];
          const webBox = liveRegions[name];
          const res =
            nativeBox && webBox
              ? compareBoxes(nativeCapture, webImage, nativeMask, webMask, nativeBox, webBox)
              : null;
          if (!res) return [name, null];
          return [
            name,
            {
              width: res.width,
              height: res.height,
              differencePercent: res.differencePercent,
              differingPixels: res.differingPixels,
              comparedPixels: res.comparedPixels,
            },
          ];
        })
      ) as Record<Region, RegionScore | null>;

      const caseDir = join(outputRoot, stem);
      mkdirSync(caseDir, { recursive: true });
      const triptych = composeTriptych(
        alignedResult.croppedNative,
        alignedResult.croppedWeb,
        alignedResult.diff
      );
      const triptychPath = join(caseDir, "triptych.png");
      writeFileSync(join(caseDir, "native.png"), encodePng(alignedResult.croppedNative));
      writeFileSync(join(caseDir, "web.png"), encodePng(alignedResult.croppedWeb));
      writeFileSync(join(caseDir, "diff.png"), encodePng(alignedResult.diff));
      writeFileSync(triptychPath, encodePng(triptych));

      if (sha256(readFileSync(sourcePath)) !== originalSha256) {
        throw new Error(`${filename} 原件发生变化。`);
      }

      reports.push({
        filename,
        stem,
        alignedDifferencePercent: alignedResult.differencePercent,
        regions,
        triptychPath,
      });
      console.log(
        `${filename.padEnd(28)} 对齐总差异=${formatPercent(alignedResult.differencePercent)} | 导航=${formatPercent(regions.navigation?.differencePercent)} 命令=${formatPercent(regions.command?.differencePercent)} 侧栏=${formatPercent(regions.sidebar?.differencePercent)} 内容=${formatPercent(regions.content?.differencePercent)} 状态=${formatPercent(regions.status?.differencePercent)}`
      );
    }

    if (errors.length) throw new Error(`Playground 脚本错误：${errors.join(" | ")}`);
  } finally {
    await browser.close();
    await stopPreview?.();
  }

  writeFileSync(
    reportPath,
    `${JSON.stringify(
      {
        scope: label,
        url: targetUrl.href,
        platform: `${platform()} ${release()}`,
        browserChannel: actualChannel,
        browserVersion,
        deviceScaleFactor: dpr,
        generatedAt: new Date().toISOString(),
        cases: reports,
      },
      null,
      2
    )}\n`
  );

  const summaryPath = join(outputRoot, "SUMMARY.md");
  writeFileSync(summaryPath, buildSummaryMarkdown(label, reports, previousReport));
  console.log(`\n检查报告已生成：${summaryPath}`);
}

await run();

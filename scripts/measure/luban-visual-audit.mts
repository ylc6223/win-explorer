import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright";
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
}

function parseCliArgs(argv: string[]): CliOptions {
  let scope = "p1";
  let only: string[] = [];
  let url = process.env.LUBAN_VISUAL_URL ?? "http://127.0.0.1:5178";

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

async function isServerUp(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "GET" });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensurePreviewServer(url: string): Promise<ChildProcess | null> {
  if (await isServerUp(url)) return null;

  const parsed = new URL(url);
  const port = parsed.port || "5178";
  const host = parsed.hostname || "127.0.0.1";
  const child = spawn(
    "pnpm",
    [
      "--filter",
      "@win-explorer/playground",
      "preview",
      "--",
      "--host",
      host,
      "--port",
      port,
      "--strictPort",
    ],
    { cwd: root, stdio: "ignore" }
  );

  for (let i = 0; i < 60; i++) {
    if (await isServerUp(url)) return child;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill("SIGTERM");
  throw new Error(`无法在 ${url} 启动 Playground 预览服务`);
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

  if (selected.length === 0) {
    throw new Error(`未找到匹配的基准画板（scope=${opts.scope}, only=${opts.only.join(",")}）`);
  }

  const outDir = join(root, "test-results", "luban-visual-audit", opts.scope);
  mkdirSync(outDir, { recursive: true });

  const prevReportPath = join(outDir, "report.json");
  const prevReport = existsSync(prevReportPath)
    ? (JSON.parse(readFileSync(prevReportPath, "utf8")) as AuditReport)
    : null;

  const server = await ensurePreviewServer(opts.url);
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

    const reports: ScreenReport[] = [];

    for (const screen of selected) {
      const stem = screen.file.replace(/\.png$/i, "");
      const screenOutDir = join(outDir, stem);
      mkdirSync(screenOutDir, { recursive: true });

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
      await page.waitForTimeout(200);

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
    if (server) server.kill("SIGTERM");
  }
}

await main();

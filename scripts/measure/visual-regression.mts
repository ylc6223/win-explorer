import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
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
  boxOf,
  nativeRegions,
  nativeTextMask,
} from "./visual-native.mts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const referenceDir = join(root, "docs", "measurements", "explorer-24h2");
const screenshots = join(referenceDir, "screenshots");
const results = join(root, "test-results", "explorer-visual");

const dpr = 1;
const viewport = { width: 1680, height: 1120 };
const options = { threshold: 0.1, includeAA: true };
const hideText = `${[
  ".measure-canvas .we-explorer",
  ".measure-canvas .we-explorer *",
  ".measure-canvas .we-explorer ::before",
  ".measure-canvas .we-explorer ::after",
  ".measure-canvas .we-explorer ::placeholder",
].join(", ")} { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }`;
const screenshotOptions = { animations: "disabled", caret: "hide", scale: "css" } as const;

function json<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
}

function sha256(buffer: Buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function whole(image: Image): Box {
  return { x: 0, y: 0, width: image.width, height: image.height };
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

function compare(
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
    ...options,
    ignoreMask: mask,
    alpha: 0.18,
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
  };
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

async function selectCase(page: Page, filename: string) {
  await page.locator("#measure-reference").selectOption(filename);
  const name = filename.replace(/^(dark|compact)-/, "");
  const mode =
    name === "04-large-icons.png"
      ? "icons"
      : /^(05-navpane-deep|07-breadcrumb-dropdown|12-tabs|15-empty)\.png$/.test(name)
        ? "empty"
        : "details";
  await page.waitForFunction(
    ({ filename, mode }) => {
      if (document.querySelector(".measure-filename")?.textContent !== filename) return false;
      const explorer = document.querySelector<HTMLElement>(".measure-canvas .we-explorer");
      if (
        explorer?.dataset.theme !== (filename.startsWith("dark-") ? "win11-dark" : "win11-light") ||
        explorer?.dataset.density !== (filename.startsWith("compact-") ? "compact" : "normal")
      ) {
        return false;
      }
      switch (mode) {
        case "icons":
          return explorer.querySelectorAll(".measure-fixture-icons li").length === 14;
        case "empty":
          return explorer
            .querySelector(".measure-fixture-message")
            ?.textContent?.includes("此文件夹为空。");
        default:
          return explorer.querySelectorAll(".measure-fixture-table tbody tr").length === 14;
      }
    },
    { filename, mode },
    { timeout: 10000 }
  );
}

async function run() {
  const candidates = readdirSync(screenshots)
    .filter((name) => name.endsWith(".png"))
    .sort();
  if (!candidates.length) throw new Error("阶段 0 截图目录为空。");

  const base = process.env.EXPLORER_VISUAL_URL ?? "http://127.0.0.1:5178";
  const url = new URL("#/measure", base);
  const channel = process.env.EXPLORER_VISUAL_CHANNEL;
  const browser = await chromium.launch({ channel });
  const reports = [];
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
    await page.goto(url.href);
    await page.locator("#measure-reference").waitFor();
    if ((await page.evaluate(() => window.devicePixelRatio)) !== dpr) {
      throw new Error("实际 devicePixelRatio 不为 1。");
    }
    const choices = await page
      .locator("#measure-reference option")
      .evaluateAll((options) =>
        options.map((element) => (element as HTMLOptionElement).value).sort()
      );
    if (choices.join("\n") !== candidates.join("\n")) {
      throw new Error("Playground 的可选基准与阶段 0 截图清单不一致。");
    }
    await page.getByRole("switch", { name: "显示叠层" }).click();
    const explorer = page.locator(".measure-canvas .we-explorer");
    mkdirSync(results, { recursive: true });

    for (const filename of candidates) {
      const stem = basename(filename, ".png");
      const sourcePath = join(screenshots, filename);
      const metadata = json<NativeCapture>(join(referenceDir, "uia", `${stem}.json`));
      const original = readFileSync(sourcePath);
      const originalSha256 = sha256(original);
      const fullNative = decodePng(original);
      const { Window: w, Image: i } = metadata;
      if (metadata.Dpi !== 96 || fullNative.width !== i.Width || fullNative.height !== i.Height) {
        throw new Error(`${filename} 的实际 PNG 尺寸或 DPI 与控件树不一致。`);
      }
      const nativeCapture = cropImage(fullNative, w.X - i.X, w.Y - i.Y, w.Width, w.Height);
      const nativeMask = nativeTextMask(metadata, nativeCapture, filename);

      await selectCase(page, filename);
      await page.mouse.move(0, 0);
      await explorer.evaluate(async (element) => {
        await document.fonts.ready;
        await Promise.all(Array.from(element.querySelectorAll("img"), (image) => image.decode()));
      });
      const liveRegions = await webRegions(explorer);
      const webPng = await explorer.screenshot(screenshotOptions);
      const webImage = decodePng(webPng);
      const webMasked = decodePng(
        await explorer.screenshot({ ...screenshotOptions, style: hideText })
      );
      if (webImage.width !== 1280 || webImage.height !== 800) {
        throw new Error(`${filename} 的 Web 画布不是 1280 × 800。`);
      }
      const webMask = inferWebTextMask(webImage, webMasked);

      const all = compare(
        nativeCapture,
        webImage,
        nativeMask,
        webMask,
        whole(nativeCapture),
        whole(webImage),
        true
      );
      if (!all?.diff || all.nativeTextPixels === 0 || all.webTextPixels === 0) {
        throw new Error(`${filename} 缺少有效的全图比较或文字遮罩。`);
      }
      const { diff, ...overall } = all;
      const nativeBoxes = nativeRegions(metadata);
      const regions = Object.fromEntries(
        REGIONS.map((name) => {
          const nativeBox = nativeBoxes[name];
          const webBox = liveRegions[name];
          const result =
            nativeBox && webBox
              ? compare(nativeCapture, webImage, nativeMask, webMask, nativeBox, webBox)
              : null;
          if (!result) return [name, null];
          const { diff: _unused, ...score } = result;
          return [name, score];
        })
      );

      const output = join(results, stem);
      mkdirSync(output, { recursive: true });
      writeFileSync(join(output, "web.png"), webPng);
      writeFileSync(join(output, "diff.png"), encodePng(diff));
      if (sha256(readFileSync(sourcePath)) !== originalSha256)
        throw new Error(`${filename} 原件发生变化。`);
      reports.push({
        filename,
        originalSha256,
        nativeWindow: boxOf(w),
        nativeImageOffset: [w.X - i.X, w.Y - i.Y],
        nativeDisplayVersion: metadata.DisplayVersion,
        nativeBuild: metadata.Build,
        overall,
        regions,
      });
      console.log(filename, `${overall.differencePercent?.toFixed(2)}%`);
    }
    if (errors.length) throw new Error(`Playground 脚本错误：${errors.join(" | ")}`);
  } finally {
    await browser.close();
  }
  for (const row of reports) {
    if (sha256(readFileSync(join(screenshots, row.filename))) !== row.originalSha256) {
      throw new Error(`${row.filename} 原件发生变化。`);
    }
  }

  const { devDependencies } = json<{ devDependencies: Record<string, string> }>(
    join(root, "package.json")
  );
  writeFileSync(
    join(results, "report.json"),
    `${JSON.stringify(
      {
        url: url.href,
        platform: `${platform()} ${release()}`,
        browserChannel: channel ?? "chromium",
        browserVersion,
        playwright: devDependencies.playwright,
        pixelmatch: devDependencies.pixelmatch,
        deviceScaleFactor: dpr,
        viewport,
        options,
        cases: reports,
      },
      null,
      2
    )}\n`
  );
  console.log(`结果目录：${results}`);
}

await run();

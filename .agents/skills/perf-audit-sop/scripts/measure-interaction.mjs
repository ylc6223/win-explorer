#!/usr/bin/env node
/**
 * Win Explorer 交互帧率与主线程性能测量脚本（Playwright + Chrome CDP）。
 *
 * 用法示例：
 *   node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs
 *   node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs --scenario all --headed
 *   node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs --url http://127.0.0.1:5178 --cpu-throttle 4 --json
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = resolve(scriptDir, "../../../..");
const require = createRequire(join(repoRoot, "package.json"));
const { chromium } = require("playwright");

function parseArgs(argv) {
  const opts = {
    url: process.env.EXPLORER_E2E_URL ?? "http://127.0.0.1:5178",
    scenario: "marquee",
    headed: false,
    cpuThrottle: 4,
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) {
      opts.url = argv[++i];
    } else if (arg === "--scenario" && argv[i + 1]) {
      opts.scenario = argv[++i];
    } else if (arg === "--headed") {
      opts.headed = true;
    } else if (arg === "--cpu-throttle" && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (Number.isFinite(parsed) && parsed >= 1) {
        opts.cpuThrottle = parsed;
      }
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "用法: node .agents/skills/perf-audit-sop/scripts/measure-interaction.mjs [选项]",
          "  --url <url>           目标 Playground 地址（默认 http://127.0.0.1:5178）",
          "  --scenario <name>     测试场景: marquee | scroll | all（默认 marquee）",
          "  --headed              以真实有头 Chrome 窗口运行（默认 headless）",
          "  --cpu-throttle <n>    附加 CPU 节流对比倍率（默认 4）",
          "  --json                在末尾额外打印完整 JSON 结果",
        ].join("\n")
      );
      process.exit(0);
    }
  }

  if (!["marquee", "scroll", "all"].includes(opts.scenario)) {
    throw new Error(`不支持的 --scenario 参数: ${opts.scenario}（可选 marquee | scroll | all）`);
  }
  return opts;
}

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
    return { reused: true, stop: null };
  }
  const parsed = new URL(baseUrl);
  const port = parsed.port || "5178";
  const host = parsed.hostname || "127.0.0.1";
  const distIndex = join(repoRoot, "apps", "playground", "dist", "index.html");
  if (!existsSync(distIndex)) {
    throw new Error(
      `未检测到运行中的 Playground 服务 (${baseUrl})，且尚未构建 apps/playground/dist。请先运行 pnpm -r build。`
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
    { cwd: repoRoot, stdio: ["ignore", "pipe", "pipe"] }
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
      return {
        reused: false,
        stop: async () => {
          child.kill("SIGTERM");
          await new Promise((done) => {
            const timer = setTimeout(() => {
              child.kill("SIGKILL");
              done();
            }, 3000);
            child.once("exit", () => {
              clearTimeout(timer);
              done();
            });
          });
        },
      };
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  child.kill("SIGKILL");
  throw new Error(`临时预览服务启动超时 (${baseUrl})`);
}

async function launchBrowser(headed) {
  try {
    return await chromium.launch({ channel: "chrome", headless: !headed });
  } catch {
    return await chromium.launch({ headless: !headed });
  }
}

function summarizeFrames(deltas) {
  if (deltas.length === 0) {
    return {
      frames: 0,
      avgFps: 0,
      minWindowFps: 0,
      p95Ms: 0,
      maxMs: 0,
      over20: 0,
      over33: 0,
      over50: 0,
      over100: 0,
    };
  }
  const sorted = [...deltas].sort((a, b) => a - b);
  const totalMs = deltas.reduce((a, b) => a + b, 0);
  const avgFps = (deltas.length * 1000) / totalMs;
  const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const maxMs = sorted[sorted.length - 1];

  const timestamps = [];
  let acc = 0;
  for (const d of deltas) {
    acc += d;
    timestamps.push(acc);
  }
  let minWindowFps = Number.POSITIVE_INFINITY;
  for (let t = 500; t <= acc; t += 100) {
    let count = 0;
    for (const ts of timestamps) {
      if (ts > t - 500 && ts <= t) count++;
    }
    const fps = (count * 1000) / 500;
    if (fps < minWindowFps) minWindowFps = fps;
  }
  if (!Number.isFinite(minWindowFps)) minWindowFps = avgFps;

  return {
    frames: deltas.length,
    avgFps: Number(avgFps.toFixed(1)),
    minWindowFps: Number(minWindowFps.toFixed(1)),
    p95Ms: Number(p95Ms.toFixed(1)),
    maxMs: Number(maxMs.toFixed(1)),
    over20: deltas.filter((d) => d > 20).length,
    over33: deltas.filter((d) => d > 33.3).length,
    over50: deltas.filter((d) => d > 50).length,
    over100: deltas.filter((d) => d > 100).length,
  };
}

function toMetricMap(metrics) {
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

function diffMetrics(before, after) {
  return {
    layoutCount: Math.round((after.LayoutCount ?? 0) - (before.LayoutCount ?? 0)),
    recalcStyleCount: Math.round((after.RecalcStyleCount ?? 0) - (before.RecalcStyleCount ?? 0)),
    layoutDurationMs: Number((((after.LayoutDuration ?? 0) - (before.LayoutDuration ?? 0)) * 1000).toFixed(1)),
    recalcStyleDurationMs: Number(
      (((after.RecalcStyleDuration ?? 0) - (before.RecalcStyleDuration ?? 0)) * 1000).toFixed(1)
    ),
    scriptDurationMs: Number((((after.ScriptDuration ?? 0) - (before.ScriptDuration ?? 0)) * 1000).toFixed(1)),
    taskDurationMs: Number((((after.TaskDuration ?? 0) - (before.TaskDuration ?? 0)) * 1000).toFixed(1)),
  };
}

async function switchView(page, viewName) {
  await page.getByRole("button", { name: "查看", exact: true }).click();
  await page.getByRole("menuitemradio", { name: viewName, exact: true }).click();
  const selector =
    viewName === "大图标" ? '[data-slot="large-icons-viewport"]' : '[data-slot="details-viewport"]';
  await page.locator(selector).first().waitFor();
  await page.waitForTimeout(250);
}

async function ensureMaterial(page, targetMaterial) {
  const btn = page.getByRole("button", { name: /^材质：/ });
  const text = (await btn.textContent()) ?? "";
  if (!text.includes(targetMaterial)) {
    await btn.click();
    await page.waitForTimeout(200);
  }
}

async function measureMarquee(page, cdp, label, viewportSelector) {
  const viewport = page.locator(viewportSelector).first();
  const box = await viewport.boundingBox();
  if (!box) throw new Error(`找不到视口 ${viewportSelector}`);

  const before = toMetricMap((await cdp.send("Performance.getMetrics")).metrics);

  await page.evaluate(() => {
    window.__perfDeltas = [];
    window.__perfRunning = true;
    window.__perfEvents = 0;
    let last = performance.now();
    const onMove = () => {
      window.__perfEvents += 1;
    };
    window.__perfCleanup = () => window.removeEventListener("pointermove", onMove, true);
    window.addEventListener("pointermove", onMove, true);
    const loop = (now) => {
      if (!window.__perfRunning) return;
      const dt = now - last;
      last = now;
      if (dt > 0) window.__perfDeltas.push(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });

  const startX = box.x + box.width - 28;
  const startY = box.y + 42;
  const targetLeftX = box.x + 120;
  const spanX = Math.max(240, startX - targetLeftX);
  const spanY = Math.min(420, box.height - 80);
  await page.mouse.move(startX, startY);
  await page.mouse.down();

  const t0 = Date.now();
  while (Date.now() - t0 < 3000) {
    const progress = ((Date.now() - t0) % 1500) / 1500;
    const wave = progress < 0.5 ? progress * 2 : (1 - progress) * 2;
    const x = startX - wave * spanX;
    const y = startY + wave * spanY;
    await page.mouse.move(x, y);
    await new Promise((r) => setTimeout(r, 8));
  }

  await page.mouse.up();
  const after = toMetricMap((await cdp.send("Performance.getMetrics")).metrics);

  const raw = await page.evaluate(() => {
    window.__perfRunning = false;
    window.__perfCleanup?.();
    return { deltas: window.__perfDeltas, events: window.__perfEvents };
  });

  return {
    label,
    events: raw.events,
    fps: summarizeFrames(raw.deltas),
    mainThread: diffMetrics(before, after),
  };
}

async function measureHighFreqMarquee(page, cdp, label, viewportSelector) {
  const viewport = page.locator(viewportSelector).first();
  const box = await viewport.boundingBox();
  if (!box) throw new Error(`找不到视口 ${viewportSelector}`);

  const before = toMetricMap((await cdp.send("Performance.getMetrics")).metrics);
  const startX = box.x + box.width - 28;
  const startY = box.y + 42;
  const spanX = Math.max(240, startX - (box.x + 120));
  const spanY = Math.min(420, box.height - 80);
  await page.mouse.move(startX, startY);
  await page.mouse.down();

  const raw = await page.evaluate(
    async ({ sx, sy, dx, dy }) => {
      const deltas = [];
      let running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!running) return;
        const dt = now - last;
        last = now;
        if (dt > 0) deltas.push(dt);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);

      let events = 0;
      const t0 = performance.now();
      await new Promise((resolveDone) => {
        const timer = setInterval(() => {
          const elapsed = performance.now() - t0;
          if (elapsed >= 3000) {
            clearInterval(timer);
            resolveDone();
            return;
          }
          for (let k = 0; k < 2; k++) {
            const progress = ((elapsed + k * 4) % 1500) / 1500;
            const wave = progress < 0.5 ? progress * 2 : (1 - progress) * 2;
            const x = sx - wave * dx;
            const y = sy + wave * dy;
            window.dispatchEvent(
              new PointerEvent("pointermove", {
                bubbles: true,
                pointerId: 1,
                buttons: 1,
                clientX: x,
                clientY: y,
              })
            );
            events++;
          }
        }, 8);
      });

      running = false;
      return { deltas, events };
    },
    { sx: startX, sy: startY, dx: spanX, dy: spanY }
  );

  await page.mouse.up();
  const after = toMetricMap((await cdp.send("Performance.getMetrics")).metrics);

  return {
    label,
    events: raw.events,
    fps: summarizeFrames(raw.deltas),
    mainThread: diffMetrics(before, after),
  };
}

async function measureScroll(page, cdp, label, viewportSelector) {
  const viewport = page.locator(viewportSelector).first();
  const box = await viewport.boundingBox();
  if (!box) throw new Error(`找不到视口 ${viewportSelector}`);

  const before = toMetricMap((await cdp.send("Performance.getMetrics")).metrics);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

  await page.evaluate(() => {
    window.__perfDeltas = [];
    window.__perfRunning = true;
    let last = performance.now();
    const loop = (now) => {
      if (!window.__perfRunning) return;
      const dt = now - last;
      last = now;
      if (dt > 0) window.__perfDeltas.push(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });

  let events = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 3000) {
    const dir = Date.now() - t0 < 1500 ? 1 : -1;
    await page.mouse.wheel(0, dir * 120);
    events++;
    await new Promise((r) => setTimeout(r, 16));
  }

  const after = toMetricMap((await cdp.send("Performance.getMetrics")).metrics);
  const deltas = await page.evaluate(() => {
    window.__perfRunning = false;
    return window.__perfDeltas;
  });

  return {
    label,
    events,
    fps: summarizeFrames(deltas),
    mainThread: diffMetrics(before, after),
  };
}

function printSummaryTable(results) {
  console.log("\n| 场景 | 事件数 | 最低窗口FPS | 最慢帧(ms) | Layout次数 | RecalcStyle | JS耗时(ms) | 主线程总耗时(ms) |");
  console.log("| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const r of results) {
    console.log(
      `| ${r.label} | ${r.events} | ${r.fps.minWindowFps} | ${r.fps.maxMs} | ${r.mainThread.layoutCount} | ${r.mainThread.recalcStyleCount} | ${r.mainThread.scriptDurationMs} | ${r.mainThread.taskDurationMs} |`
    );
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const explorerUrl = new URL("#/explorer", opts.url).href;
  const server = await ensurePreviewServer(opts.url);
  const browser = await launchBrowser(opts.headed);

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");

    console.log(
      `[perf-audit] 目标: ${explorerUrl} | 模式: ${opts.headed ? "有头窗口" : "Headless"} | 服务: ${server.reused ? "复用已有" : "临时 preview"} | 场景: ${opts.scenario}`
    );

    await page.goto(explorerUrl, { waitUntil: "networkidle" });
    await page.locator('[data-slot="details-viewport"]').first().waitFor();
    await page.waitForTimeout(400);

    const results = [];

    if (opts.scenario === "marquee" || opts.scenario === "all") {
      await ensureMaterial(page, "mica");
      results.push(
        await measureMarquee(page, cdp, "框选 · 详细信息 (Mica)", '[data-slot="details-viewport"]')
      );

      await switchView(page, "大图标");
      results.push(
        await measureMarquee(page, cdp, "框选 · 大图标 (Mica)", '[data-slot="large-icons-viewport"]')
      );

      await switchView(page, "详细信息");
      await ensureMaterial(page, "solid");
      results.push(
        await measureMarquee(page, cdp, "框选 · 详细信息 (Solid)", '[data-slot="details-viewport"]')
      );

      await ensureMaterial(page, "mica");
      results.push(
        await measureHighFreqMarquee(
          page,
          cdp,
          "框选 · 详细信息 高频120Hz (Mica)",
          '[data-slot="details-viewport"]'
        )
      );

      if (opts.cpuThrottle > 1) {
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: opts.cpuThrottle });
        results.push(
          await measureMarquee(
            page,
            cdp,
            `框选 · 详细信息 ${opts.cpuThrottle}x CPU节流 (Mica)`,
            '[data-slot="details-viewport"]'
          )
        );
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      }
    }

    if (opts.scenario === "scroll" || opts.scenario === "all") {
      await switchView(page, "详细信息");
      await ensureMaterial(page, "mica");
      results.push(
        await measureScroll(page, cdp, "滚动 · 详细信息 (Mica)", '[data-slot="details-viewport"]')
      );

      await switchView(page, "大图标");
      results.push(
        await measureScroll(page, cdp, "滚动 · 大图标 (Mica)", '[data-slot="large-icons-viewport"]')
      );
    }

    printSummaryTable(results);

    if (opts.json) {
      console.log("\nJSON_REPORT_START");
      console.log(JSON.stringify({ url: explorerUrl, headed: opts.headed, results }, null, 2));
      console.log("JSON_REPORT_END");
    }
  } finally {
    await browser.close();
    if (server.stop) await server.stop();
  }
}

main().catch((err) => {
  console.error("[perf-audit] 执行失败:", err);
  process.exit(1);
});

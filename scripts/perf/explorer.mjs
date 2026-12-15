import { execFileSync, spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { arch, cpus, platform, release } from "node:os";
import { dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../../", import.meta.url));
const viewport = { width: 1440, height: 900 };
const views = [
  { name: "详细信息", slot: "details-viewport" },
  { name: "大图标", slot: "large-icons-viewport" },
];

function percentile(values, fraction) {
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
}

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

async function reservePort() {
  const server = createServer();
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const { port } = server.address();
  await new Promise((resolveClose, reject) =>
    server.close((error) => (error ? reject(error) : resolveClose()))
  );
  return port;
}

async function startPreview() {
  const port = await reservePort();
  const url = `http://127.0.0.1:${port}`;
  const vite = resolve(root, "apps/playground/node_modules/vite/bin/vite.js");
  const child = spawn(
    process.execPath,
    [vite, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    {
      cwd: resolve(root, "apps/playground"),
      stdio: ["ignore", "ignore", "inherit"],
    }
  );
  let startupError;
  child.once("error", (error) => {
    startupError = error;
  });

  async function stop() {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    const exited = new Promise((done) => child.once("exit", done));
    child.kill("SIGTERM");
    const timeout = setTimeout(() => child.kill("SIGKILL"), 2000);
    await exited;
    clearTimeout(timeout);
  }

  try {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (startupError) throw startupError;
      if (child.exitCode !== null || child.signalCode !== null) break;
      const response = await fetch(url, { signal: AbortSignal.timeout(500) }).catch(() => null);
      if (response?.ok) return { url, stop };
      await delay(100);
    }
    throw new Error("生产预览服务未就绪，请先运行 pnpm build");
  } catch (error) {
    await stop();
    throw error;
  }
}

// 从浏览器收到真实输入开始计时，直到目标条目的 DOM 状态正确。
async function measureInput(page, { event, selector, expected = {}, target, key }, perform) {
  await page.evaluate(
    ({ event, selector, expected, target, key }) => {
      window.__weInput = new Promise((done) => {
        let observer;
        const finish = (value) => {
          window.removeEventListener(event, start, true);
          observer?.disconnect();
          clearTimeout(timer);
          done(value);
        };
        const matches = () => {
          const element = document.querySelector(selector);
          return (
            element &&
            Object.entries(expected).every(([name, value]) => element.getAttribute(name) === value)
          );
        };
        const start = (input) => {
          if (
            !input.isTrusted ||
            (key && input.key !== key) ||
            (target && !input.target.closest(target))
          )
            return;
          window.removeEventListener(event, start, true);
          const check = () => {
            if (matches()) finish(performance.now() - input.timeStamp);
          };
          observer = new MutationObserver(check);
          observer.observe(document.querySelector('[data-slot="explorer-content"]'), {
            childList: true,
            subtree: true,
            attributes: true,
          });
          queueMicrotask(check);
        };
        const timer = setTimeout(() => finish(null), 5000);
        window.addEventListener(event, start, true);
      });
    },
    { event, selector, expected, target, key }
  );
  await perform();
  const elapsed = await page.evaluate(() => window.__weInput);
  if (!Number.isFinite(elapsed) || elapsed < 0)
    throw new Error(`操作未更新预期条目：${event} ${selector}`);
  return elapsed;
}

const metricNames = [
  "LayoutCount",
  "LayoutDuration",
  "RecalcStyleCount",
  "RecalcStyleDuration",
  "ScriptDuration",
  "TaskDuration",
];
async function readMainThread(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  const values = Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
  for (const name of metricNames) {
    if (!Number.isFinite(values[name])) throw new Error(`Chrome 未返回指标 ${name}`);
  }
  return values;
}

async function measureContinuous(page, cdp, list, scene, duration) {
  const box = await list.boundingBox();
  if (!box) throw new Error("列表视口不可见");

  await list.evaluate((element) => {
    element.scrollTop = 0;
  });
  const start =
    scene === "框选"
      ? await list.evaluate((element) => {
          const box = element.getBoundingClientRect();
          for (const x of [box.right - 24, box.left + 5]) {
            for (let y = box.top + 40; y < box.bottom - 80; y += 4) {
              const hit = document.elementFromPoint(x, y);
              if (hit && element.contains(hit) && !hit.closest("[data-path], thead, button")) {
                return { x, y };
              }
            }
          }
          throw new Error("列表视口内未找到可开始框选的空白处");
        })
      : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  if (scene === "框选") await page.mouse.down();

  const before = await readMainThread(cdp);
  await list.evaluate((element) => {
    const samples = [];
    let previous;
    let frame;
    let moved = false;
    let sawMarquee = false;
    const mark = () => {
      moved = true;
    };
    element.addEventListener("scroll", mark);
    const tick = (now) => {
      if (previous !== undefined) samples.push(now - previous);
      previous = now;
      sawMarquee ||= Boolean(element.querySelector('[data-slot="marquee"]'));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.__weStopFrames = () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("scroll", mark);
      return { samples, moved, sawMarquee };
    };
  });

  let events = 0;
  const startedAt = performance.now();
  while (performance.now() - startedAt < duration) {
    const elapsed = performance.now() - startedAt;
    if (scene === "滚动") {
      await page.mouse.wheel(0, 36 * (elapsed % 800 < 400 ? 1 : -1));
    } else {
      const progress = (elapsed % 1000) / 1000;
      const wave = progress < 0.5 ? 2 * progress : 2 * (1 - progress);
      const direction = start.x < box.x + box.width / 2 ? 1 : -1;
      await page.mouse.move(start.x + direction * 280 * wave, start.y + 65 * wave);
    }
    events++;
    await delay(16);
  }

  const { samples, moved, sawMarquee } = await page.evaluate(() => window.__weStopFrames());
  const after = await readMainThread(cdp);
  if (scene === "框选") await page.mouse.up();
  if (samples.length < 2 || (scene === "滚动" && !moved) || (scene === "框选" && !sawMarquee)) {
    throw new Error(`${scene}未发生有效变化或采样不足`);
  }

  const mainThread = Object.fromEntries(
    metricNames.map((name) => {
      const isDuration = name.endsWith("Duration");
      return [
        isDuration ? `${name}Ms` : name,
        (after[name] - before[name]) * (isDuration ? 1000 : 1),
      ];
    })
  );
  return {
    events,
    frameIntervalsMs: samples,
    frameIntervalP95Ms: percentile(samples, 0.95),
    maxFrameIntervalMs: Math.max(...samples),
    mainThread,
  };
}

async function measureGroup(browser, url, size, view, options) {
  const page = await browser.newPage({ viewport, reducedMotion: "no-preference" });
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: options.throttle });
    await page.goto(`${url}/?perf-items=${size}#/explorer`);
    if (view.name === "大图标") {
      await page.getByRole("button", { name: "查看", exact: true }).click();
      await page.getByRole("menuitemradio", { name: "大图标", exact: true }).click();
    }
    const list = page.locator(`[data-slot="${view.slot}"]`);
    const path = (value) => `[data-path="${value}"]`;
    const first = path("/文件-0000.txt");
    const second = path("/文件-0001.txt");
    const directory = path("/样本目录");
    await list.locator(first).waitFor();
    if ((await list.locator("[data-path]").count()) !== size) throw new Error("压测目录条目数不符");
    const results = [];
    const inputScenes = [
      { scene: "点选", samples: [] },
      { scene: "方向键", samples: [] },
      { scene: "打开目录", samples: [] },
    ];
    for (let i = 0; i <= options.samples; i++) {
      await list.locator(second).click();
      const click = await measureInput(
        page,
        {
          event: "click",
          selector: first,
          target: first,
          expected: { "data-selected": "true" },
        },
        () => list.locator(first).click()
      );
      const key = await measureInput(
        page,
        {
          event: "keydown",
          selector: second,
          key: view.name === "大图标" ? "ArrowRight" : "ArrowDown",
          expected: { "data-focused": "true" },
        },
        () => page.keyboard.press(view.name === "大图标" ? "ArrowRight" : "ArrowDown")
      );
      const open = await measureInput(
        page,
        {
          event: "dblclick",
          selector: path("/样本目录/文件-0000.txt"),
          target: directory,
        },
        () => list.locator(directory).dblclick()
      );
      await page.keyboard.press("Alt+ArrowLeft");
      await list.locator(first).waitFor();
      if (i > 0) {
        for (const [index, value] of [click, key, open].entries())
          inputScenes[index].samples.push(value);
      }
    }
    for (const { scene, samples } of inputScenes) {
      results.push({
        scene,
        samplesMs: samples,
        summary: { inputToDomP95Ms: percentile(samples, 0.95) },
      });
    }
    for (const scene of ["滚动", "框选"]) {
      const runs = [];
      for (let i = 0; i < options.runs; i++) {
        runs.push(await measureContinuous(page, cdp, list, scene, options.duration));
      }
      const entries = (run) => ({
        frameIntervalP95Ms: run.frameIntervalP95Ms,
        maxFrameIntervalMs: run.maxFrameIntervalMs,
        ...run.mainThread,
      });
      const summary = Object.fromEntries(
        Object.keys(entries(runs[0])).map((name) => [
          name,
          percentile(
            runs.map((run) => entries(run)[name]),
            0.5
          ),
        ])
      );
      results.push({ scene, runs, summary });
    }
    return { view: view.name, items: size, results };
  } finally {
    await page.close();
  }
}

function compareReports(baseline, report) {
  for (const key of ["version", "environment", "options"]) {
    if (JSON.stringify(baseline[key]) !== JSON.stringify(report[key])) {
      throw new Error(`基线的 ${key} 与本次运行不同，请使用相同环境和参数重新采集`);
    }
  }
  return report.groups.flatMap(({ view, items, results }) => {
    const group = baseline.groups.find((entry) => entry.view === view && entry.items === items);
    return results.flatMap(({ scene, summary }) => {
      const previousSummary = group?.results.find((entry) => entry.scene === scene)?.summary;
      return Object.entries(summary).map(([metric, current]) => {
        const previous = previousSummary?.[metric];
        if (!Number.isFinite(previous))
          throw new Error(`基线缺少 ${view} ${items} ${scene} ${metric}`);
        const delta = current - previous;
        const percent = previous === 0 ? null : (delta / previous) * 100;
        const warning = metric.endsWith("Ms") && delta >= 2 && (percent === null || percent >= 20);
        return { view, items, scene, metric, previous, current, delta, percent, warning };
      });
    });
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      help: { type: "boolean" },
      headed: { type: "boolean", default: false },
      samples: { type: "string", default: "30" },
      runs: { type: "string", default: "3" },
      duration: { type: "string", default: "5000" },
      "cpu-throttle": { type: "string", default: "1" },
      output: { type: "string", default: "test-results/perf/explorer.json" },
      baseline: { type: "string" },
    },
  });
  if (values.help) {
    console.log(
      "pnpm perf:explorer [--headed] [--samples 30] [--runs 3] [--duration 5000] [--cpu-throttle 1] [--output 文件] [--baseline 文件]"
    );
    return;
  }

  const options = {
    headed: values.headed,
    samples: Number(values.samples),
    runs: Number(values.runs),
    duration: Number(values.duration),
    throttle: Number(values["cpu-throttle"]),
  };
  for (const [name, value] of Object.entries(options)) {
    if (name === "headed") continue;
    if (!Number.isSafeInteger(value) || value < (name === "duration" ? 800 : 1)) {
      throw new Error(`无效参数 ${name}：${value}`);
    }
  }

  const output = resolve(values.output);
  if (values.baseline && resolve(values.baseline) === output)
    throw new Error("报告路径必须与基线路径不同");
  const baseline = values.baseline ? JSON.parse(await readFile(values.baseline, "utf8")) : null;
  const revision = { commit: git("rev-parse", "HEAD"), status: git("status", "--porcelain") };
  const preview = await startPreview();
  let browser;
  try {
    let channel = "chrome";
    try {
      browser = await chromium.launch({ channel, headless: !options.headed });
    } catch {
      channel = "chromium";
      browser = await chromium.launch({ headless: !options.headed });
    }
    const report = {
      version: 1,
      recordedAt: new Date().toISOString(),
      revision,
      environment: {
        os: platform(),
        osRelease: release(),
        arch: arch(),
        cpu: cpus()[0]?.model,
        cores: cpus().length,
        channel,
        browser: browser.version(),
        viewport,
      },
      options,
      groups: [],
    };
    for (const size of [60, 1000]) {
      for (const view of views) {
        console.log(`测量 ${view.name} · ${size} 项`);
        report.groups.push(await measureGroup(browser, preview.url, size, view, options));
      }
    }
    let comparisonError;
    if (baseline) {
      try {
        report.comparison = compareReports(baseline, report);
      } catch (error) {
        report.comparisonError = error.message;
        comparisonError = error;
      }
    }
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`报告已保存到 ${output}`);
    for (const { view, items, results } of report.groups) {
      for (const { scene, summary } of results) {
        const ms = summary.inputToDomP95Ms ?? summary.frameIntervalP95Ms;
        const name = summary.inputToDomP95Ms === undefined ? "动画回调间隔" : "输入到 DOM";
        console.log(`${view} · ${items} 项 · ${scene} · ${name} P95 ${ms.toFixed(1)} ms`);
      }
    }
    const warnings = report.comparison?.filter((row) => row.warning);
    if (warnings) {
      console.log(`对比提示 ${warnings.length} 项`);
      for (const row of warnings) {
        console.log(
          `${row.view} · ${row.items} 项 · ${row.scene} · ${row.metric} ${row.previous.toFixed(1)} → ${row.current.toFixed(1)} ms`
        );
      }
    }
    if (comparisonError) throw comparisonError;
  } finally {
    try {
      await browser?.close();
    } finally {
      await preview.stop();
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

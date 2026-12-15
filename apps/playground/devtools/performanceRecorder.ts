import type { ProfilerOnRenderCallback } from "react";

export type PerformanceDataset = "demo" | "60" | "1000";

export const PERFORMANCE_DATASETS: Record<PerformanceDataset, string> = {
  demo: "演示目录",
  "60": "60 项",
  "1000": "1,000 项",
};

export const PERFORMANCE_REGIONS = {
  navigation: "地址栏和搜索",
  commands: "命令栏",
  sidebar: "导航窗格",
  content: "文件列表",
  status: "状态栏",
} as const;

interface FrameSample {
  atMs: number;
  durationMs: number;
}

interface ScriptTiming {
  sourceFunctionName?: string;
  sourceURL?: string;
  duration: number;
  forcedStyleAndLayoutDuration: number;
}

interface LongFrameEntry extends PerformanceEntry {
  blockingDuration: number;
  scripts: ScriptTiming[];
}

interface LongFrameSample extends FrameSample {
  blockingMs: number;
  forcedStyleAndLayoutMs: number;
  script: string;
}

interface RegionSummary {
  mounts: number;
  updates: number;
  totalMs: number;
  maxMs: number;
}

interface ReactSample extends FrameSample {
  region: string;
  phase: Parameters<ProfilerOnRenderCallback>[1];
}

export interface PerformanceReport {
  version: 1;
  startedAt: string;
  durationMs: number;
  dataset: PerformanceDataset;
  browser: string;
  viewport: { width: number; height: number };
  reactProfiling: boolean;
  supportsLongFrames: boolean;
  longFrameCount: number;
  frames: FrameSample[];
  longFrames: LongFrameSample[];
  reactSamples: ReactSample[];
  regions: Record<string, RegionSummary>;
}

function appendSample<T>(samples: T[], sample: T, limit: number) {
  samples.push(sample);
  if (samples.length > limit) samples.shift();
}

export function createPerformanceRecorder() {
  let report: PerformanceReport | null = null;
  let startedAt = 0;
  let stopSampling: (() => void) | undefined;

  const onRender: ProfilerOnRenderCallback = (region, phase, actualDuration, _, __, commitTime) => {
    if (!stopSampling || !report || commitTime < startedAt) return;
    const summary = report.regions[region] ?? { mounts: 0, updates: 0, totalMs: 0, maxMs: 0 };
    if (phase === "mount") summary.mounts++;
    else summary.updates++;
    summary.totalMs += actualDuration;
    summary.maxMs = Math.max(summary.maxMs, actualDuration);
    report.regions[region] = summary;
    appendSample(
      report.reactSamples,
      {
        region,
        phase,
        atMs: commitTime - startedAt,
        durationMs: actualDuration,
      },
      600
    );
  };

  function stop() {
    stopSampling?.();
    stopSampling = undefined;
  }

  function start(dataset: PerformanceDataset, reactProfiling: boolean) {
    stop();
    startedAt = performance.now();
    const session: PerformanceReport = {
      version: 1,
      startedAt: new Date().toISOString(),
      durationMs: 0,
      dataset,
      browser: navigator.userAgent,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      reactProfiling,
      supportsLongFrames:
        globalThis.PerformanceObserver?.supportedEntryTypes?.includes("long-animation-frame") ??
        false,
      longFrameCount: 0,
      frames: [],
      longFrames: [],
      reactSamples: [],
      regions: {},
    };
    report = session;
    let observer: PerformanceObserver | undefined;
    function recordLongFrames(entries: PerformanceEntry[]) {
      for (const entry of entries) {
        if (entry.startTime < startedAt) continue;
        const { scripts, blockingDuration } = entry as LongFrameEntry;
        const longest = scripts.reduce<ScriptTiming | undefined>(
          (slowest, script) => (!slowest || script.duration > slowest.duration ? script : slowest),
          undefined
        );
        session.longFrameCount++;
        appendSample(
          session.longFrames,
          {
            atMs: entry.startTime - startedAt,
            durationMs: entry.duration,
            blockingMs: blockingDuration,
            forcedStyleAndLayoutMs: scripts.reduce(
              (total, script) => total + script.forcedStyleAndLayoutDuration,
              0
            ),
            script: longest?.sourceFunctionName || longest?.sourceURL || "",
          },
          80
        );
      }
    }
    if (session.supportsLongFrames) {
      observer = new PerformanceObserver((list) => recordLongFrames(list.getEntries()));
      observer.observe({ type: "long-animation-frame" });
    }

    let previous: number | undefined;
    let frameId = 0;
    function resetPrevious() {
      previous = undefined;
    }
    function sample(now: number) {
      if (previous !== undefined && document.visibilityState === "visible") {
        appendSample(session.frames, { atMs: now - startedAt, durationMs: now - previous }, 600);
      }
      previous = now;
      frameId = requestAnimationFrame(sample);
    }
    document.addEventListener("visibilitychange", resetPrevious);
    frameId = requestAnimationFrame(sample);
    stopSampling = () => {
      if (observer) recordLongFrames(observer.takeRecords());
      observer?.disconnect();
      cancelAnimationFrame(frameId);
      document.removeEventListener("visibilitychange", resetPrevious);
      session.durationMs = performance.now() - startedAt;
    };
  }

  function snapshot(): PerformanceReport | null {
    if (!report) return null;
    return {
      ...report,
      durationMs: stopSampling ? performance.now() - startedAt : report.durationMs,
      frames: [...report.frames],
      longFrames: [...report.longFrames],
      reactSamples: [...report.reactSamples],
      regions: Object.fromEntries(
        Object.entries(report.regions).map(([key, region]) => [key, { ...region }])
      ),
    };
  }

  return {
    onRender,
    snapshot,
    start,
    stop,
    clear() {
      stop();
      report = null;
    },
  };
}

export type PerformanceRecorder = ReturnType<typeof createPerformanceRecorder>;

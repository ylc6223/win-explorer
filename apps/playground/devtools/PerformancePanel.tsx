import { type ThemePreset, WinButton } from "@win-explorer/ui";
import { useEffect, useState } from "react";
import styles from "./PerformancePanel.module.css";
import {
  PERFORMANCE_DATASETS,
  PERFORMANCE_REGIONS,
  type PerformanceDataset,
  type PerformanceRecorder,
  type PerformanceReport,
} from "./performanceRecorder";

interface PerformancePanelProps {
  theme: ThemePreset;
  dataset: PerformanceDataset;
  onDatasetChange: (dataset: PerformanceDataset) => void;
  onClose: () => void;
  reactProfiling: boolean;
  recorder: PerformanceRecorder;
}

function milliseconds(value: number | undefined) {
  return value === undefined ? "—" : value.toFixed(1);
}

function downloadReport(report: PerformanceReport) {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `win-explorer-perf-${report.startedAt.replace(/[:.]/g, "-")}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PerformancePanel({
  theme,
  dataset,
  onDatasetChange,
  onClose,
  reactProfiling,
  recorder,
}: PerformancePanelProps) {
  const [recording, setRecording] = useState(false);
  const [report, setReport] = useState(() => recorder.snapshot());

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setReport(recorder.snapshot()), 500);
    return () => window.clearInterval(timer);
  }, [recorder, recording]);

  useEffect(() => () => recorder.stop(), [recorder]);

  function toggleRecording() {
    if (recording) recorder.stop();
    else recorder.start(dataset, reactProfiling);
    setRecording(!recording);
    setReport(recorder.snapshot());
  }

  const frames = report?.frames.slice(-60) ?? [];
  const intervals = frames.map((frame) => frame.durationMs).sort((a, b) => a - b);
  const p95 = intervals[Math.ceil(intervals.length * 0.95) - 1];
  const longest = intervals.at(-1);
  const longFrames = report?.longFrames.slice(-5).reverse() ?? [];
  const supportsLongFrames =
    globalThis.PerformanceObserver?.supportedEntryTypes?.includes("long-animation-frame");
  const chartLimit = Math.max(50, longest ?? 0);
  const status = recording ? "正在记录" : report ? "已停止" : "待记录";

  return (
    <aside className={`we-root ${styles.panel}`} data-theme={theme} aria-label="性能监控">
      <header className={styles.header}>
        <div>
          <h2>性能监控</h2>
          <div className={styles.session}>
            <span className={styles.status} data-recording={recording}>
              {status}
            </span>
            {report && (
              <span>
                {PERFORMANCE_DATASETS[report.dataset]} · {(report.durationMs / 1000).toFixed(1)} 秒
              </span>
            )}
          </div>
        </div>
        <WinButton size="sm" variant="subtle" onClick={onClose}>
          关闭
        </WinButton>
      </header>

      <div className={styles.actions}>
        <label className={styles.dataset}>
          目录规模
          <select
            value={dataset}
            disabled={recording}
            onChange={(event) => {
              const selected = event.currentTarget.value;
              if (selected === "demo" || selected === "60" || selected === "1000")
                onDatasetChange(selected);
            }}
          >
            {Object.entries(PERFORMANCE_DATASETS).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.buttons}>
          <WinButton size="sm" variant="accent" onClick={toggleRecording}>
            {recording ? "停止记录" : "开始记录"}
          </WinButton>
          <WinButton
            size="sm"
            variant="subtle"
            disabled={recording || !report}
            onClick={() => {
              recorder.clear();
              setReport(null);
            }}
          >
            清空
          </WinButton>
          <WinButton
            size="sm"
            variant="subtle"
            disabled={!report}
            onClick={() => {
              const sample = recorder.snapshot();
              if (sample) downloadReport(sample);
            }}
          >
            导出 JSON
          </WinButton>
        </div>
      </div>

      <div className={styles.body}>
        <section className={styles.section}>
          <h3>动画回调间隔</h3>
          <dl className={styles.metrics}>
            <div>
              <dt>P95</dt>
              <dd>
                {milliseconds(p95)} <small>ms</small>
              </dd>
            </div>
            <div>
              <dt>最长</dt>
              <dd>
                {milliseconds(longest)} <small>ms</small>
              </dd>
            </div>
            <div>
              <dt>浏览器长帧</dt>
              <dd>{supportsLongFrames ? (report?.longFrameCount ?? "—") : "—"}</dd>
            </div>
          </dl>
          {frames.length > 0 ? (
            <div className={styles.chart} aria-label="最近 60 次动画回调间隔" role="img">
              {frames.map((frame) => (
                <span
                  key={frame.atMs}
                  data-long={frame.durationMs >= 50}
                  style={{ height: `${(frame.durationMs / chartLimit) * 100}%` }}
                />
              ))}
            </div>
          ) : (
            <p className={styles.hint}>
              开始记录后，滚动列表或拖动窗口，图表会显示最近 60 次回调间隔。
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h3>React 分区提交</h3>
          {reactProfiling ? (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>区域</th>
                  <th>挂载</th>
                  <th>更新</th>
                  <th>渲染合计</th>
                  <th>单次最长</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(PERFORMANCE_REGIONS).map(([key, label]) => {
                  const region = report?.regions[key];
                  return (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      <td>{report ? (region?.mounts ?? 0) : "—"}</td>
                      <td>{report ? (region?.updates ?? 0) : "—"}</td>
                      <td>{milliseconds(region?.totalMs)} ms</td>
                      <td>{milliseconds(region?.maxMs)} ms</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className={styles.hint}>
              当前构建没有启用 React 性能分析。用 pnpm dev 启动后可查看分区数据。
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h3>最近长帧</h3>
          {!supportsLongFrames && <p className={styles.hint}>此浏览器不支持长动画帧采集。</p>}
          {supportsLongFrames && longFrames.length === 0 && (
            <p className={styles.hint}>
              {report
                ? "这次记录还没有浏览器报告的长帧。"
                : "记录开始后，这里会显示浏览器报告的长帧。"}
            </p>
          )}
          {longFrames.length > 0 && (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>时间</th>
                  <th>耗时</th>
                  <th>阻塞</th>
                  <th>强制样式与布局</th>
                </tr>
              </thead>
              <tbody>
                {longFrames.map((frame) => (
                  <tr key={frame.atMs} title={frame.script || undefined}>
                    <th scope="row">{(frame.atMs / 1000).toFixed(2)} s</th>
                    <td>{milliseconds(frame.durationMs)} ms</td>
                    <td>{milliseconds(frame.blockingMs)} ms</td>
                    <td>{milliseconds(frame.forcedStyleAndLayoutMs)} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </aside>
  );
}

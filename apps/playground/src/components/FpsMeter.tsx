import { useEffect, useRef } from "react";

const SAMPLE_WINDOW_MS = 500;
const MAX_FRAME_WINDOW_MS = 1000;
const UI_REFRESH_INTERVAL_MS = 200;

interface FrameSample {
  timestamp: number;
  delta: number;
}

function getStatusColor(fps: number): string {
  if (fps >= 55) return "#16a34a";
  if (fps >= 30) return "#d97706";
  return "#dc2626";
}

/**
 * 轻量级页面渲染帧率指示器。
 * 直接通过 DOM ref 更新文本与颜色，不触发 React 重渲染，避免观测工具本身干扰帧率。
 */
export function FpsMeter() {
  const dotRef = useRef<HTMLSpanElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const maxFrameRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiUpdate = lastTime;
    const samples: FrameSample[] = [];

    const tick = (now: number) => {
      const delta = now - lastTime;
      lastTime = now;

      // 忽略切后台恢复后的超大间隔，避免污染最慢帧统计
      if (delta > 0 && delta < 1000) {
        samples.push({ timestamp: now, delta });
      }

      const cutoff = now - MAX_FRAME_WINDOW_MS;
      while (samples.length > 0 && (samples[0]?.timestamp ?? 0) < cutoff) {
        samples.shift();
      }

      if (now - lastUiUpdate >= UI_REFRESH_INTERVAL_MS) {
        lastUiUpdate = now;

        const fpsCutoff = now - SAMPLE_WINDOW_MS;
        let recentCount = 0;
        let maxDelta = 0;
        for (const sample of samples) {
          if (sample.timestamp >= fpsCutoff) {
            recentCount += 1;
          }
          if (sample.delta > maxDelta) {
            maxDelta = sample.delta;
          }
        }

        const fps = Math.round((recentCount * 1000) / SAMPLE_WINDOW_MS);
        const color = getStatusColor(fps);

        if (dotRef.current) {
          dotRef.current.style.backgroundColor = color;
        }
        if (fpsRef.current) {
          fpsRef.current.textContent = `${fps} FPS`;
          fpsRef.current.style.color = color;
        }
        if (maxFrameRef.current) {
          maxFrameRef.current.textContent = `最慢 ${Math.round(maxDelta)}ms`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      title="页面实时渲染帧率（近 0.5 秒 FPS 与近 1 秒最慢单帧耗时）"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "2px 8px",
        borderRadius: "4px",
        border: "1px solid #e5e5e5",
        background: "#fafafa",
        fontVariantNumeric: "tabular-nums",
        fontSize: "12px",
        lineHeight: "20px",
        userSelect: "none",
      }}
    >
      <span
        ref={dotRef}
        aria-hidden="true"
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "999px",
          backgroundColor: "#16a34a",
          flexShrink: 0,
        }}
      />
      <span ref={fpsRef} style={{ fontWeight: 600, minWidth: "46px", color: "#16a34a" }}>
        -- FPS
      </span>
      <span style={{ color: "#d4d4d4" }}>|</span>
      <span ref={maxFrameRef} style={{ color: "#525252", minWidth: "66px" }}>
        最慢 --ms
      </span>
    </div>
  );
}

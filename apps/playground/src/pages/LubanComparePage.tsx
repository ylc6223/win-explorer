import { LubanFileExplorer, LubanWindow } from "@win-explorer/luban-explorer";
import { LubanIcon } from "@win-explorer/ui/luban";
import { useEffect, useMemo, useState } from "react";
import { createLubanCompareAdapters } from "./luban-compare/compareMockData";
import { LUBAN_METRICS, LUBAN_REFERENCES } from "./luban-compare/references";

type CompareMode = "split" | "overlay";
type ScaleMode = "fit" | "actual";

function readHashQuery(): URLSearchParams {
  const raw = window.location.hash.replace(/^#/, "");
  const queryIndex = raw.indexOf("?");
  if (queryIndex === -1) return new URLSearchParams();
  return new URLSearchParams(raw.slice(queryIndex + 1));
}

function updateHashQuery(next: Record<string, string>) {
  const params = readHashQuery();
  for (const [k, v] of Object.entries(next)) {
    params.set(k, v);
  }
  const qs = params.toString();
  const nextHash = qs ? `#/luban-compare?${qs}` : "#/luban-compare";
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, "", nextHash);
  }
}

/**
 * LUBAN 版真组件视觉对比页（#/luban-compare）：
 * - 对照 Figma 产品稿 1× 基准截图，支持左右分栏 / 半透明叠图 / 差值模式与自适应或 1:1 缩放；
 * - 携带 `?capture=1` 时进入自动化纯画布模式，供 `pnpm visual:audit:luban` 精准 1:1 截图。
 */
export function LubanComparePage() {
  const initialParams = useMemo(() => readHashQuery(), []);
  const isCaptureMode = initialParams.get("capture") === "1";

  const [file, setFile] = useState(
    () => initialParams.get("screen") ?? LUBAN_REFERENCES[0]?.file ?? "A01-default.png"
  );
  const [compareMode, setCompareMode] = useState<CompareMode>(() =>
    initialParams.get("mode") === "overlay" ? "overlay" : "split"
  );
  const [scaleMode, setScaleMode] = useState<ScaleMode>(() =>
    initialParams.get("scale") === "actual" ? "actual" : "fit"
  );
  const [opacity, setOpacity] = useState(50);
  const [difference, setDifference] = useState(false);

  const reference = useMemo(
    () => LUBAN_REFERENCES.find((item) => item.file === file) ?? LUBAN_REFERENCES[0],
    [file]
  );

  // 每次切换基准画板时创建与 Figma 基准图对齐的对比用数据适配器
  const demo = useMemo(() => {
    return createLubanCompareAdapters(reference?.file ?? "A01-default.png");
  }, [reference?.file]);

  useEffect(() => {
    const handleHashChange = () => {
      const params = readHashQuery();
      const nextScreen = params.get("screen");
      if (nextScreen) setFile(nextScreen);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  if (!reference) {
    return (
      <div style={{ padding: 24, color: "#666666", fontSize: 13 }}>
        未找到 LUBAN Figma 基准截图，请检查 docs/measurements/luban-figma/screenshots/。
      </div>
    );
  }

  const embeddedBox = LUBAN_METRICS.canvas.embedded.explorerBox;
  const targetWidth = reference.layoutMode === "embedded" ? embeddedBox.width : reference.width;
  const targetHeight = reference.layoutMode === "embedded" ? embeddedBox.height : reference.height;

  const coreExplorer = (
    <LubanFileExplorer
      key={reference.file}
      adapter={demo.adapter}
      lubanAdapter={demo.lubanAdapter}
      initialPath={demo.initialPath}
      defaultViewMode={reference.viewMode}
      defaultPreviewOpen={reference.previewOpen}
      defaultSidebarOpen={reference.layoutMode === "window"}
      primaryAction={{
        label: "WebApp Pro",
        icon: <LubanIcon name="webapp" size={20} />,
        disabled: demo.primaryActionDisabled,
        onClick: () => {},
      }}
    />
  );

  const explorerNode = (
    <div
      data-slot="luban-compare-canvas"
      style={{
        width: targetWidth,
        height: targetHeight,
        overflow: "hidden",
        background: "#ffffff",
      }}
    >
      {reference.layoutMode === "window" ? (
        <LubanWindow title="文件管理">{coreExplorer}</LubanWindow>
      ) : (
        coreExplorer
      )}
    </div>
  );

  // 自动化截图纯画布模式：1:1 渲染，无任何多余外框或控制栏
  if (isCaptureMode) {
    return (
      <div style={{ margin: 0, padding: 0, background: "#ffffff", display: "inline-block" }}>
        {explorerNode}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 48px)",
        background: "#f4f5f7",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 12,
          padding: "10px 16px",
          background: "#ffffff",
          borderBottom: "1px solid #dddddd",
          fontSize: 12,
          color: "#1a1a1a",
          flexShrink: 0,
        }}
      >
        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span>基准画板</span>
          <select
            value={reference.file}
            onChange={(event) => {
              const next = event.target.value;
              setFile(next);
              updateHashQuery({ screen: next });
            }}
            style={{
              height: 28,
              padding: "0 8px",
              borderRadius: 6,
              border: "1px solid #d9d9d9",
              fontSize: 12,
            }}
          >
            {LUBAN_REFERENCES.map((item) => (
              <option key={item.file} value={item.file}>
                {item.title}（{item.file}）
              </option>
            ))}
          </select>
        </label>

        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            onClick={() => {
              setCompareMode("split");
              updateHashQuery({ mode: "split" });
            }}
            style={{
              height: 28,
              padding: "0 10px",
              borderRadius: 6,
              border: "1px solid #d9d9d9",
              background: compareMode === "split" ? "#1058ee" : "#ffffff",
              color: compareMode === "split" ? "#ffffff" : "#1a1a1a",
              cursor: "pointer",
            }}
          >
            左右分栏
          </button>
          <button
            type="button"
            onClick={() => {
              setCompareMode("overlay");
              updateHashQuery({ mode: "overlay" });
            }}
            style={{
              height: 28,
              padding: "0 10px",
              borderRadius: 6,
              border: "1px solid #d9d9d9",
              background: compareMode === "overlay" ? "#1058ee" : "#ffffff",
              color: compareMode === "overlay" ? "#ffffff" : "#1a1a1a",
              cursor: "pointer",
            }}
          >
            叠图对比
          </button>
        </div>

        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            onClick={() => {
              setScaleMode("fit");
              updateHashQuery({ scale: "fit" });
            }}
            style={{
              height: 28,
              padding: "0 10px",
              borderRadius: 6,
              border: "1px solid #d9d9d9",
              background: scaleMode === "fit" ? "#f2f2f2" : "#ffffff",
              cursor: "pointer",
            }}
          >
            自适应
          </button>
          <button
            type="button"
            onClick={() => {
              setScaleMode("actual");
              updateHashQuery({ scale: "actual" });
            }}
            style={{
              height: 28,
              padding: "0 10px",
              borderRadius: 6,
              border: "1px solid #d9d9d9",
              background: scaleMode === "actual" ? "#f2f2f2" : "#ffffff",
              cursor: "pointer",
            }}
          >
            1:1 原尺寸
          </button>
        </div>

        {compareMode === "overlay" && (
          <>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span>透明度 {opacity}%</span>
              <input
                type="range"
                min={0}
                max={100}
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <input
                type="checkbox"
                checked={difference}
                onChange={(event) => setDifference(event.target.checked)}
              />
              <span>差值模式</span>
            </label>
          </>
        )}

        <span style={{ marginLeft: "auto", color: "#666666" }}>
          画板 {targetWidth} × {targetHeight} · 节点 {reference.nodeId}
        </span>
      </div>

      <div style={{ flex: 1, overflow: "auto", padding: 16 }}>
        {compareMode === "split" ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: scaleMode === "fit" ? "1fr 1fr" : "max-content max-content",
              gap: 16,
              alignItems: "start",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 12, color: "#475569", fontWeight: 500 }}>
                Web 真实组件（&lt;LubanFileExplorer /&gt;）
              </span>
              <div
                style={{
                  border: "1px solid #dddddd",
                  borderRadius: 8,
                  overflow: "auto",
                  background: "#ffffff",
                  maxWidth: "100%",
                }}
              >
                {explorerNode}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 12, color: "#475569", fontWeight: 500 }}>
                Figma 基准截图（{reference.file}）
              </span>
              <div
                style={{
                  border: "1px solid #dddddd",
                  borderRadius: 8,
                  overflow: "auto",
                  background: "#ffffff",
                  maxWidth: "100%",
                }}
              >
                <img
                  src={reference.url}
                  alt={reference.title}
                  style={{
                    display: "block",
                    width: scaleMode === "fit" ? "100%" : reference.width,
                    height: "auto",
                    maxWidth: "none",
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              position: "relative",
              width: targetWidth,
              height: targetHeight,
              border: "1px solid #dddddd",
              borderRadius: 8,
              overflow: "hidden",
              background: "#ffffff",
            }}
          >
            {explorerNode}
            <img
              src={reference.url}
              alt=""
              aria-hidden="true"
              style={{
                position: "absolute",
                left: reference.layoutMode === "embedded" ? -embeddedBox.x : 0,
                top: reference.layoutMode === "embedded" ? -embeddedBox.y : 0,
                width: reference.width,
                height: reference.height,
                opacity: opacity / 100,
                mixBlendMode: difference ? "difference" : "normal",
                pointerEvents: "none",
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

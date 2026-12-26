import { type ExplorerViewMode, FileExplorer } from "@win-explorer/file-explorer";
import {
  FileIcon,
  WinButton,
  WinDivider,
  WinInput,
  WinWindowFrame,
  type WinWindowTabItem,
} from "@win-explorer/ui";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
  Switch,
} from "@win-explorer/ui/shadcn";
import { useEffect, useRef, useState } from "react";
import { meta } from "../../../../docs/measurements/explorer-24h2/metrics.json";
import type { DemoPageProps } from "../routes";
import { REFERENCES, REFERENCE_GROUPS, type ReferenceScreenshot } from "./measure/references";
import { weTestAdapter } from "./measure/weTest";
import "./compare/compare.css";

type CompareMode = "split" | "overlay";
type ScaleMode = "fit" | "actual";

function ScreenshotLayer({
  reference,
  opacity,
  difference,
  isOverlay,
}: {
  reference: ReferenceScreenshot;
  opacity: number;
  difference: boolean;
  isOverlay: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const { window, image } = reference;

  if (failed) {
    return (
      <p className="compare-image-error" role="alert">
        无法加载基准截图。
      </p>
    );
  }

  return (
    <div
      className={isOverlay ? "compare-screenshot-frame is-overlay" : "compare-screenshot-frame"}
      style={{
        width: window.Width,
        height: window.Height,
        opacity: isOverlay ? opacity / 100 : 1,
        mixBlendMode: isOverlay && difference ? "difference" : "normal",
      }}
      aria-hidden={isOverlay || undefined}
    >
      <img
        alt={isOverlay ? "" : `Windows 11 基准截图：${reference.title}`}
        src={reference.url}
        width={image.Width}
        height={image.Height}
        onError={() => setFailed(true)}
        style={{ left: image.X - window.X, top: image.Y - window.Y }}
      />
    </div>
  );
}

/**
 * 真组件对照页：直接渲染内置 FileExplorer 视图（不使用假列表），
 * 支持“左右分栏并排对比”与“半透明叠图对比”两种模式，并可自适应缩放或 1:1 查看。
 */
export function ComparePage({ theme, material, onThemeChange }: DemoPageProps) {
  const [compareMode, setCompareMode] = useState<CompareMode>("split");
  const [scaleMode, setScaleMode] = useState<ScaleMode>("fit");
  const [filename, setFilename] = useState(() =>
    theme === "win11-dark" ? "dark-01-details.png" : "01-details.png"
  );
  const [opacity, setOpacity] = useState(50);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [difference, setDifference] = useState(false);
  const [grid, setGrid] = useState(false);
  const [tabBarPlaceholder, setTabBarPlaceholder] = useState(true);
  const [density, setDensity] = useState<ReferenceScreenshot["density"]>("normal");
  const [viewMode, setViewMode] = useState<ExplorerViewMode>("details");
  const [viewportWidth, setViewportWidth] = useState(0);
  const viewportRef = useRef<HTMLElement>(null);

  const reference = REFERENCES.find((entry) => entry.filename === filename) ?? REFERENCES[0];

  // 监听对比视口宽度，用于“自适应同屏”模式计算左右分栏或单画布的最佳缩放比例
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    const updateWidth = () => {
      setViewportWidth(element.clientWidth);
    };
    updateWidth();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function selectReference(nextFilename: string) {
    const next = REFERENCES.find((entry) => entry.filename === nextFilename);
    if (!next) return;
    setFilename(next.filename);
    onThemeChange(next.theme);
    setDensity(next.density);
    setViewMode(next.icons ? "large-icons" : "details");
  }

  if (!reference) {
    return (
      <div className="we-root compare-page" data-theme={theme}>
        <p role="alert">没有可用的基准截图。请检查 docs/measurements 中的截图和同名控件树。</p>
      </div>
    );
  }

  const canvasWidth = reference.window.Width;
  const canvasHeight = reference.window.Height;
  const currentFolderName =
    reference.path === "/"
      ? "WE-Test"
      : (reference.path.split("/").filter(Boolean).at(-1) ?? "WE-Test");
  const compareWindowTabs: WinWindowTabItem[] = [
    {
      id: "active-tab",
      title: currentFolderName,
      icon: <FileIcon entry={{ kind: "directory", name: currentFolderName }} size={16} />,
      closable: true,
    },
  ];

  // 视口左右内边距各 12px；左右分栏中间间距 16px，每张画布外框左右各 1px
  const innerWidth = Math.max(0, viewportWidth - 24);
  const availablePerCanvas =
    compareMode === "split" ? Math.max(0, (innerWidth - 16 - 4) / 2) : Math.max(0, innerWidth - 2);
  const fitScale =
    availablePerCanvas > 0 ? Math.min(1, Math.max(0.25, availablePerCanvas / canvasWidth)) : 1;
  const scale = scaleMode === "fit" ? fitScale : 1;
  const scaledWidth = Math.round(canvasWidth * scale);
  const scaledHeight = Math.round(canvasHeight * scale);
  const scalePercent = Math.round(scale * 100);

  return (
    <div className="we-root compare-page" data-theme={theme} data-material={material}>
      <header className="compare-heading">
        <div>
          <h1>真组件对比</h1>
          <p>
            Windows 11 {meta.displayVersion} · Build {meta.build} · 直接渲染真实 FileExplorer（旧版
            #/measure 保留为备份）
          </p>
        </div>
      </header>

      <div className="compare-workspace">
        <aside className="compare-controls" aria-label="对比控件">
          <fieldset className="compare-field">
            <legend>对比方式</legend>
            <div className="compare-button-pair">
              <WinButton
                size="sm"
                variant={compareMode === "split" ? "selected" : "standard"}
                aria-pressed={compareMode === "split"}
                onClick={() => setCompareMode("split")}
              >
                左右分栏
              </WinButton>
              <WinButton
                size="sm"
                variant={compareMode === "overlay" ? "selected" : "standard"}
                aria-pressed={compareMode === "overlay"}
                onClick={() => setCompareMode("overlay")}
              >
                叠图对比
              </WinButton>
            </div>
          </fieldset>

          <div className="compare-field compare-reference">
            <label htmlFor="compare-reference">基准截图</label>
            <NativeSelect
              id="compare-reference"
              size="sm"
              value={reference.filename}
              onChange={(event) => selectReference(event.currentTarget.value)}
            >
              {REFERENCE_GROUPS.map(({ id, label }) => (
                <NativeSelectOptGroup key={id} label={label}>
                  {REFERENCES.filter((entry) => entry.group === id).map((entry) => (
                    <NativeSelectOption key={entry.filename} value={entry.filename}>
                      {entry.title}
                    </NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
          </div>

          <fieldset className="compare-field">
            <legend>画布比例</legend>
            <div className="compare-button-pair">
              <WinButton
                size="sm"
                variant={scaleMode === "fit" ? "selected" : "standard"}
                aria-pressed={scaleMode === "fit"}
                onClick={() => setScaleMode("fit")}
              >
                自适应同屏
              </WinButton>
              <WinButton
                size="sm"
                variant={scaleMode === "actual" ? "selected" : "standard"}
                aria-pressed={scaleMode === "actual"}
                onClick={() => setScaleMode("actual")}
              >
                1:1 原尺寸
              </WinButton>
            </div>
          </fieldset>

          {compareMode === "overlay" && (
            <>
              <div className="compare-field">
                <div className="compare-control-line">
                  <label htmlFor="compare-opacity">叠层透明度</label>
                  <output htmlFor="compare-opacity">{opacity}%</output>
                </div>
                <WinInput
                  id="compare-opacity"
                  type="range"
                  min={0}
                  max={100}
                  value={opacity}
                  disabled={!overlayVisible}
                  onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)}
                  wrapperClassName="compare-range-shell"
                />
              </div>

              <div className="compare-field compare-switches">
                <div className="compare-control-line">
                  <label htmlFor="compare-overlay-toggle">显示叠层</label>
                  <Switch
                    id="compare-overlay-toggle"
                    checked={overlayVisible}
                    onCheckedChange={setOverlayVisible}
                  />
                </div>
                <div className="compare-control-line">
                  <label htmlFor="compare-difference">差异混合</label>
                  <Switch
                    id="compare-difference"
                    checked={difference}
                    onCheckedChange={setDifference}
                    disabled={!overlayVisible}
                  />
                </div>
              </div>
            </>
          )}

          <div className="compare-field compare-switches">
            <div className="compare-control-line">
              <label htmlFor="compare-tabbar-placeholder">窗口标签栏</label>
              <Switch
                id="compare-tabbar-placeholder"
                checked={tabBarPlaceholder}
                onCheckedChange={setTabBarPlaceholder}
              />
            </div>
            <div className="compare-control-line">
              <label htmlFor="compare-grid">像素网格</label>
              <Switch id="compare-grid" checked={grid} onCheckedChange={setGrid} />
            </div>
          </div>

          <WinDivider />

          <fieldset className="compare-field">
            <legend>预览主题</legend>
            <div className="compare-button-pair">
              <WinButton
                size="sm"
                variant={theme === "win11-light" ? "selected" : "standard"}
                aria-pressed={theme === "win11-light"}
                onClick={() => onThemeChange("win11-light")}
              >
                浅色
              </WinButton>
              <WinButton
                size="sm"
                variant={theme === "win11-dark" ? "selected" : "standard"}
                aria-pressed={theme === "win11-dark"}
                onClick={() => onThemeChange("win11-dark")}
              >
                深色
              </WinButton>
            </div>
          </fieldset>

          <fieldset className="compare-field">
            <legend>预览密度</legend>
            <div className="compare-button-pair">
              <WinButton
                size="sm"
                variant={density === "normal" ? "selected" : "standard"}
                aria-pressed={density === "normal"}
                onClick={() => setDensity("normal")}
              >
                常规
              </WinButton>
              <WinButton
                size="sm"
                variant={density === "compact" ? "selected" : "standard"}
                aria-pressed={density === "compact"}
                onClick={() => setDensity("compact")}
              >
                紧凑
              </WinButton>
            </div>
          </fieldset>
        </aside>

        <figure className="compare-comparison">
          <figcaption className="compare-canvas-legend">
            <div>
              <strong>{reference.title}</strong>
              <span className="compare-filename">{reference.filename}</span>
            </div>
            <span>
              画布 {canvasWidth} × {canvasHeight} px
            </span>
            <span>缩放 {scalePercent}%</span>
            {grid && <span>网格 8 / 32 px</span>}
          </figcaption>

          <section
            ref={viewportRef}
            className="compare-viewport"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: 可滚动画布需要单独获得键盘焦点。
            tabIndex={0}
            aria-label="对比画布区域"
          >
            {compareMode === "split" ? (
              <div className="compare-split-grid">
                <div className="compare-pane">
                  <div className="compare-pane-header">
                    <strong>当前 Web 组件</strong>
                    <span>{viewMode === "large-icons" ? "大图标视图" : "详细信息视图"}</span>
                  </div>
                  <div
                    className="compare-stage-box"
                    style={{ width: scaledWidth, height: scaledHeight }}
                  >
                    <div
                      className="compare-canvas"
                      style={{
                        width: canvasWidth,
                        height: canvasHeight,
                        transform: `scale(${scale})`,
                      }}
                    >
                      {tabBarPlaceholder ? (
                        <WinWindowFrame
                          title="文件资源管理器"
                          tabs={compareWindowTabs}
                          activeTabId="active-tab"
                          showAddTab
                          elevated={false}
                        >
                          <div className="compare-explorer-host">
                            <FileExplorer
                              key={reference.path}
                              initialPath={reference.path}
                              adapter={weTestAdapter}
                              theme={theme}
                              material={material}
                              density={density}
                              viewMode={viewMode}
                              onViewModeChange={setViewMode}
                            />
                          </div>
                        </WinWindowFrame>
                      ) : (
                        <div className="compare-explorer-host">
                          <FileExplorer
                            key={reference.path}
                            initialPath={reference.path}
                            adapter={weTestAdapter}
                            theme={theme}
                            material={material}
                            density={density}
                            viewMode={viewMode}
                            onViewModeChange={setViewMode}
                          />
                        </div>
                      )}
                      {grid && <div className="compare-pixel-grid" aria-hidden="true" />}
                    </div>
                  </div>
                </div>

                <div className="compare-pane">
                  <div className="compare-pane-header">
                    <strong>Windows 11 基准截图</strong>
                    <span>{reference.filename}</span>
                  </div>
                  <div
                    className="compare-stage-box"
                    style={{ width: scaledWidth, height: scaledHeight }}
                  >
                    <div
                      className="compare-canvas"
                      style={{
                        width: canvasWidth,
                        height: canvasHeight,
                        transform: `scale(${scale})`,
                      }}
                    >
                      <ScreenshotLayer
                        key={reference.filename}
                        reference={reference}
                        opacity={100}
                        difference={false}
                        isOverlay={false}
                      />
                      {grid && <div className="compare-pixel-grid" aria-hidden="true" />}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="compare-stage-box"
                style={{ width: scaledWidth, height: scaledHeight }}
              >
                <div
                  className="compare-canvas"
                  style={{
                    width: canvasWidth,
                    height: canvasHeight,
                    transform: `scale(${scale})`,
                  }}
                >
                  {tabBarPlaceholder ? (
                    <WinWindowFrame
                      title="文件资源管理器"
                      tabs={compareWindowTabs}
                      activeTabId="active-tab"
                      showAddTab
                      elevated={false}
                    >
                      <div className="compare-explorer-host">
                        <FileExplorer
                          key={reference.path}
                          initialPath={reference.path}
                          adapter={weTestAdapter}
                          theme={theme}
                          material={material}
                          density={density}
                          viewMode={viewMode}
                          onViewModeChange={setViewMode}
                        />
                      </div>
                    </WinWindowFrame>
                  ) : (
                    <div className="compare-explorer-host">
                      <FileExplorer
                        key={reference.path}
                        initialPath={reference.path}
                        adapter={weTestAdapter}
                        theme={theme}
                        material={material}
                        density={density}
                        viewMode={viewMode}
                        onViewModeChange={setViewMode}
                      />
                    </div>
                  )}
                  {overlayVisible && (
                    <ScreenshotLayer
                      key={reference.filename}
                      reference={reference}
                      opacity={opacity}
                      difference={difference}
                      isOverlay
                    />
                  )}
                  {grid && <div className="compare-pixel-grid" aria-hidden="true" />}
                </div>
              </div>
            )}
          </section>
        </figure>
      </div>
    </div>
  );
}

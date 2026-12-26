import { FileExplorer } from "@win-explorer/file-explorer";
import { WinButton, WinDivider, WinInput } from "@win-explorer/ui";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
  Switch,
} from "@win-explorer/ui/shadcn";
import { useState } from "react";
import { meta } from "../../../../docs/measurements/explorer-24h2/metrics.json";
import type { DemoPageProps } from "../routes";
import { FixtureContent } from "./measure/FixtureContent";
import { REFERENCES, REFERENCE_GROUPS, type ReferenceScreenshot } from "./measure/references";
import { weTestAdapter } from "./measure/weTest";
import "./measure/measure.css";

function ScreenshotOverlay({
  reference,
  opacity,
  difference,
}: {
  reference: ReferenceScreenshot;
  opacity: number;
  difference: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const { window, image } = reference;

  if (failed) {
    return (
      <p className="measure-image-error" role="alert">
        无法加载基准截图。
      </p>
    );
  }

  return (
    <div
      className="measure-overlay"
      style={{
        width: window.Width,
        height: window.Height,
        opacity: opacity / 100,
        mixBlendMode: difference ? "difference" : "normal",
      }}
      aria-hidden="true"
    >
      <img
        alt=""
        src={reference.url}
        width={image.Width}
        height={image.Height}
        onError={() => setFailed(true)}
        style={{ left: image.X - window.X, top: image.Y - window.Y }}
      />
    </div>
  );
}

export function MeasurePage({ theme, material, onThemeChange }: DemoPageProps) {
  const [filename, setFilename] = useState(() =>
    theme === "win11-dark" ? "dark-01-details.png" : "01-details.png"
  );
  const [opacity, setOpacity] = useState(50);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [difference, setDifference] = useState(false);
  const [grid, setGrid] = useState(false);
  const [density, setDensity] = useState<ReferenceScreenshot["density"]>("normal");
  const reference = REFERENCES.find((entry) => entry.filename === filename) ?? REFERENCES[0];

  function selectReference(filename: string) {
    const next = REFERENCES.find((entry) => entry.filename === filename);
    if (!next) return;
    setFilename(next.filename);
    onThemeChange(next.theme);
    setDensity(next.density);
  }

  if (!reference) {
    return (
      <div className="we-root measure-page" data-theme={theme}>
        <p role="alert">没有可用的基准截图。请检查 docs/measurements 中的截图和同名控件树。</p>
      </div>
    );
  }

  return (
    <div className="we-root measure-page" data-theme={theme} data-material={material}>
      <header className="measure-heading">
        <h1>资源管理器叠图对比</h1>
        <p>
          Windows 11 {meta.displayVersion} · Build {meta.build} · WE-Test
        </p>
      </header>

      <div className="measure-workspace">
        <aside className="measure-controls" aria-label="叠图控件">
          <div className="measure-field measure-reference">
            <label htmlFor="measure-reference">基准截图</label>
            <NativeSelect
              id="measure-reference"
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

          <div className="measure-field">
            <div className="measure-control-line">
              <label htmlFor="measure-opacity">叠层透明度</label>
              <output htmlFor="measure-opacity">{opacity}%</output>
            </div>
            <WinInput
              id="measure-opacity"
              type="range"
              min={0}
              max={100}
              value={opacity}
              disabled={!overlayVisible}
              onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)}
              wrapperClassName="measure-range-shell"
            />
          </div>

          <div className="measure-field measure-switches">
            <div className="measure-control-line">
              <label htmlFor="measure-overlay-toggle">显示叠层</label>
              <Switch
                id="measure-overlay-toggle"
                checked={overlayVisible}
                onCheckedChange={setOverlayVisible}
              />
            </div>
            <div className="measure-control-line">
              <label htmlFor="measure-difference">差异混合</label>
              <Switch
                id="measure-difference"
                checked={difference}
                onCheckedChange={setDifference}
                disabled={!overlayVisible}
              />
            </div>
            <div className="measure-control-line">
              <label htmlFor="measure-grid">像素网格</label>
              <Switch id="measure-grid" checked={grid} onCheckedChange={setGrid} />
            </div>
          </div>

          <WinDivider />

          <fieldset className="measure-field">
            <legend>预览主题</legend>
            <div className="measure-button-pair">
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
          <fieldset className="measure-field">
            <legend>预览密度</legend>
            <div className="measure-button-pair">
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

        <figure className="measure-comparison">
          <figcaption className="measure-canvas-legend">
            <div>
              <strong>{reference.title}</strong>
              <span className="measure-filename">{reference.filename}</span>
            </div>
            <span>预览 1280 × 800 px</span>
            {reference.window.Width !== 1280 && (
              <span>
                基准 {reference.window.Width} × {reference.window.Height} px，左上对齐
              </span>
            )}
            {grid && <span>网格 8 / 32 px</span>}
          </figcaption>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: 可滚动画布需要单独获得键盘焦点。 */}
          <section className="measure-viewport" tabIndex={0} aria-label="可滚动的原尺寸对比画布">
            <div className="measure-canvas">
              <FileExplorer
                key={reference.path}
                initialPath={reference.path}
                adapter={weTestAdapter}
                theme={theme}
                material={material}
                density={density}
              >
                <FixtureContent
                  path={reference.path}
                  adapter={weTestAdapter}
                  icons={reference.icons}
                />
              </FileExplorer>
              {overlayVisible && (
                <ScreenshotOverlay
                  key={reference.filename}
                  reference={reference}
                  opacity={opacity}
                  difference={difference}
                />
              )}
              {grid && <div className="measure-pixel-grid" aria-hidden="true" />}
            </div>
          </section>
        </figure>
      </div>
    </div>
  );
}

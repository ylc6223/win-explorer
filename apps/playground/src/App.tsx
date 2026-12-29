import type { MaterialPreset, ThemePreset } from "@win-explorer/ui";
import { type CSSProperties, useEffect, useState } from "react";
import { FpsMeter } from "./components/FpsMeter";
import { HomePage } from "./pages/HomePage";
import {
  DEMO_ROUTES,
  type DemoGroup,
  getDemoGroupMeta,
  navigateTo,
  readHashPath,
  routeSupportsWin11Appearance,
} from "./routes";

const HEADER_BADGE_STYLES: Record<DemoGroup, CSSProperties> = {
  win11: {
    color: "#0067c0",
    backgroundColor: "rgba(0, 103, 192, 0.1)",
    borderColor: "rgba(0, 103, 192, 0.25)",
  },
  luban: {
    color: "#0f766e",
    backgroundColor: "rgba(15, 118, 110, 0.1)",
    borderColor: "rgba(15, 118, 110, 0.25)",
  },
  shared: {
    color: "#6b21a8",
    backgroundColor: "rgba(107, 33, 168, 0.08)",
    borderColor: "rgba(107, 33, 168, 0.22)",
  },
};

export function App() {
  const [theme, setTheme] = useState<ThemePreset>("win11-light");
  const [material, setMaterial] = useState<MaterialPreset>("mica");
  const [currentPath, setCurrentPath] = useState<string>(() => readHashPath());

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPath(readHashPath());
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  const activeRoute = DEMO_ROUTES.find((route) => route.path === currentPath);
  const activeGroup = activeRoute ? getDemoGroupMeta(activeRoute.group) : undefined;
  const showWin11AppearanceControls = routeSupportsWin11Appearance(activeRoute);
  const ActiveComponent = activeRoute?.component;
  const performanceSize = new URLSearchParams(window.location.search).get("perf-items");
  const isPerformanceRun =
    currentPath === "/explorer" && (performanceSize === "60" || performanceSize === "1000");

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <header
        style={{
          display: "flex",
          gap: "12px",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          padding: "8px 16px",
          borderBottom: "1px solid #e5e5e5",
          fontFamily: "system-ui, sans-serif",
          fontSize: "13px",
          background: "#ffffff",
          color: "#1a1a1a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => navigateTo("/")}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              cursor: "pointer",
              fontWeight: 600,
              fontSize: "14px",
              color: "inherit",
            }}
          >
            Win Explorer Playground
          </button>
          {activeRoute && activeGroup && (
            <>
              <span style={{ color: "#999" }}>/</span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "1px 8px",
                  borderRadius: "999px",
                  border: "1px solid transparent",
                  fontSize: "11px",
                  fontWeight: 600,
                  lineHeight: 1.5,
                  ...HEADER_BADGE_STYLES[activeGroup.id],
                }}
              >
                {activeGroup.badge}
              </span>
              <span style={{ fontWeight: 500 }}>{activeRoute.title}</span>
              <button type="button" onClick={() => navigateTo("/")}>
                返回首页
              </button>
            </>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {!isPerformanceRun && <FpsMeter />}
          {showWin11AppearanceControls && (
            <>
              <button
                type="button"
                onClick={() => setTheme(theme === "win11-light" ? "win11-dark" : "win11-light")}
              >
                主题：{theme}
              </button>
              <button
                type="button"
                onClick={() => setMaterial(material === "mica" ? "solid" : "mica")}
              >
                材质：{material}
              </button>
            </>
          )}
        </div>
      </header>

      <main style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        {ActiveComponent ? (
          <ActiveComponent theme={theme} material={material} onThemeChange={setTheme} />
        ) : (
          <HomePage theme={theme} material={material} />
        )}
      </main>
    </div>
  );
}

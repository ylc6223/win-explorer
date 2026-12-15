import type { MaterialPreset, ThemePreset } from "@win-explorer/ui";
import { useEffect, useState } from "react";
import { FpsMeter } from "./components/FpsMeter";
import { HomePage } from "./pages/HomePage";
import { DEMO_ROUTES, navigateTo, readHashPath } from "./routes";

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
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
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
          {activeRoute && (
            <>
              <span style={{ color: "#999" }}>/</span>
              <span style={{ fontWeight: 500 }}>{activeRoute.title}</span>
              <button type="button" onClick={() => navigateTo("/")}>
                返回首页
              </button>
            </>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {!isPerformanceRun && <FpsMeter />}
          <button
            type="button"
            onClick={() => setTheme(theme === "win11-light" ? "win11-dark" : "win11-light")}
          >
            主题：{theme}
          </button>
          <button type="button" onClick={() => setMaterial(material === "mica" ? "solid" : "mica")}>
            材质：{material}
          </button>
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

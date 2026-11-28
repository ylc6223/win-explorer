import { FileExplorer } from "@win-explorer/file-explorer";
import type { ThemePreset } from "@win-explorer/ui";
import { useState } from "react";

export function App() {
  const [theme, setTheme] = useState<ThemePreset>("win11-light");

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <header
        style={{
          display: "flex",
          gap: "12px",
          alignItems: "center",
          padding: "8px 16px",
          borderBottom: "1px solid #e5e5e5",
          fontFamily: "system-ui, sans-serif",
          fontSize: "14px",
        }}
      >
        <span>Win Explorer Playground（阶段 A 骨架）</span>
        <button
          type="button"
          onClick={() => setTheme(theme === "win11-light" ? "win11-dark" : "win11-light")}
        >
          切换主题：{theme}
        </button>
      </header>
      <main style={{ flex: 1, minHeight: 0 }}>
        <FileExplorer theme={theme} />
      </main>
    </div>
  );
}

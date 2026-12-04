import { DEMO_ROUTES, type DemoPageProps, navigateTo } from "../routes";

export function HomePage({ theme, material }: Pick<DemoPageProps, "theme" | "material">) {
  return (
    <div
      data-theme={theme}
      data-material={material}
      className="we-root we-scroll"
      style={{
        height: "100%",
        overflow: "auto",
        padding: "32px 24px",
        background: "var(--we-bg-chrome)",
      }}
    >
      <div style={{ maxWidth: "960px", margin: "0 auto", display: "grid", gap: "24px" }}>
        <header style={{ display: "grid", gap: "8px" }}>
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 600 }}>Win Explorer Playground</h1>
          <p style={{ margin: 0, fontSize: "13.5px", color: "var(--we-text-secondary)" }}>
            高保真 Windows 11 风格 Web 文件管理器与 UI Kit 示例导航中心。选择一个示例进入验收：
          </p>
        </header>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: "16px",
          }}
        >
          {DEMO_ROUTES.map((route) => (
            <button
              key={route.path}
              type="button"
              onClick={() => navigateTo(route.path)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: "10px",
                padding: "20px",
                borderRadius: "var(--we-radius-overlay)",
                border: "1px solid var(--we-border-card)",
                backgroundColor: "var(--we-bg-elevated)",
                color: "var(--we-text-primary)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <span style={{ fontSize: "15px", fontWeight: 600 }}>{route.title}</span>
                <span
                  style={{
                    borderRadius: "var(--we-radius-control)",
                    backgroundColor: "var(--we-item-selected)",
                    color: "var(--we-accent)",
                    padding: "2px 8px",
                    fontSize: "11px",
                    fontWeight: 500,
                  }}
                >
                  {route.stage}
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: "12.5px",
                  lineHeight: 1.55,
                  color: "var(--we-text-secondary)",
                }}
              >
                {route.description}
              </p>
              <code
                style={{
                  marginTop: "auto",
                  paddingTop: "4px",
                  fontSize: "11px",
                  color: "var(--we-text-tertiary)",
                }}
              >
                #{route.path}
              </code>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

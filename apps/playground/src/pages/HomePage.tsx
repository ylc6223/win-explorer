import { type CSSProperties, useState } from "react";
import {
  DEMO_GROUPS,
  DEMO_KIND_LABELS,
  DEMO_ROUTES,
  type DemoGroup,
  type DemoKind,
  type DemoPageProps,
  type DemoRoute,
  getDemoGroupMeta,
  navigateTo,
} from "../routes";

type TabKey = "all" | DemoGroup;

const GROUP_BADGE_STYLES: Record<DemoGroup, CSSProperties> = {
  win11: {
    color: "#0067c0",
    backgroundColor: "rgba(0, 103, 192, 0.12)",
    borderColor: "rgba(0, 103, 192, 0.28)",
  },
  luban: {
    color: "#0f766e",
    backgroundColor: "rgba(15, 118, 110, 0.12)",
    borderColor: "rgba(15, 118, 110, 0.28)",
  },
  shared: {
    color: "#6b21a8",
    backgroundColor: "rgba(107, 33, 168, 0.1)",
    borderColor: "rgba(107, 33, 168, 0.24)",
  },
};

const GROUP_BADGE_STYLES_DARK: Record<DemoGroup, CSSProperties> = {
  win11: {
    color: "#7cc4ff",
    backgroundColor: "rgba(96, 205, 255, 0.14)",
    borderColor: "rgba(96, 205, 255, 0.3)",
  },
  luban: {
    color: "#5eead4",
    backgroundColor: "rgba(94, 234, 212, 0.14)",
    borderColor: "rgba(94, 234, 212, 0.28)",
  },
  shared: {
    color: "#d8b4fe",
    backgroundColor: "rgba(216, 180, 254, 0.14)",
    borderColor: "rgba(216, 180, 254, 0.28)",
  },
};

const KIND_BADGE_STYLES: Record<DemoKind, CSSProperties> = {
  demo: {
    color: "var(--we-text-secondary)",
    backgroundColor: "var(--we-subtle-hover)",
    borderColor: "var(--we-border-card)",
  },
  visual: {
    color: "#b45309",
    backgroundColor: "rgba(217, 119, 6, 0.12)",
    borderColor: "rgba(217, 119, 6, 0.28)",
  },
  legacy: {
    color: "var(--we-text-tertiary)",
    backgroundColor: "transparent",
    borderColor: "var(--we-border-card)",
  },
};

const KIND_BADGE_STYLES_DARK: Record<DemoKind, CSSProperties> = {
  ...KIND_BADGE_STYLES,
  visual: {
    color: "#fcd34d",
    backgroundColor: "rgba(251, 191, 36, 0.14)",
    borderColor: "rgba(251, 191, 36, 0.28)",
  },
};

function readInitialTab(): TabKey {
  const queryIndex = window.location.hash.indexOf("?");
  if (queryIndex === -1) return "all";
  const tab = new URLSearchParams(window.location.hash.slice(queryIndex + 1)).get("tab");
  if (tab === "win11" || tab === "luban" || tab === "shared") {
    return tab;
  }
  return "all";
}

function getBadgeStyle(style: CSSProperties): CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    padding: "2px 8px",
    borderRadius: "999px",
    border: "1px solid transparent",
    fontSize: "11px",
    fontWeight: 500,
    lineHeight: 1.4,
    whiteSpace: "nowrap",
    ...style,
  };
}

interface RouteSectionProps {
  title: string;
  routes: DemoRoute[];
  isDark: boolean;
}

function RouteSection({ title, routes, isDark }: RouteSectionProps) {
  if (routes.length === 0) return null;
  const groupStyles = isDark ? GROUP_BADGE_STYLES_DARK : GROUP_BADGE_STYLES;
  const kindStyles = isDark ? KIND_BADGE_STYLES_DARK : KIND_BADGE_STYLES;

  return (
    <section style={{ display: "grid", gap: "12px" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
        <h2
          style={{
            margin: 0,
            fontSize: "15px",
            fontWeight: 600,
            color: "var(--we-text-primary)",
          }}
        >
          {title}
        </h2>
        <span style={{ fontSize: "12px", color: "var(--we-text-tertiary)" }}>
          {routes.length} 项
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "16px",
        }}
      >
        {routes.map((route) => {
          const groupMeta = getDemoGroupMeta(route.group);
          return (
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
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontSize: "15px", fontWeight: 600 }}>{route.title}</span>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                  <span style={getBadgeStyle(groupStyles[route.group])}>{groupMeta.badge}</span>
                  <span style={getBadgeStyle(kindStyles[route.kind])}>
                    {DEMO_KIND_LABELS[route.kind]}
                  </span>
                </div>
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
          );
        })}
      </div>
    </section>
  );
}

export function HomePage({ theme, material }: Pick<DemoPageProps, "theme" | "material">) {
  const [activeTab, setActiveTab] = useState<TabKey>(() => readInitialTab());
  const isDark = theme === "win11-dark";

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "all", label: "全部", count: DEMO_ROUTES.length },
    ...DEMO_GROUPS.map((group) => ({
      key: group.id,
      label: group.label,
      count: DEMO_ROUTES.filter((route) => route.group === group.id).length,
    })),
  ];

  const activeGroupMeta =
    activeTab === "all" ? undefined : DEMO_GROUPS.find((group) => group.id === activeTab);

  const visibleRoutes =
    activeTab === "all" ? DEMO_ROUTES : DEMO_ROUTES.filter((route) => route.group === activeTab);

  const demoRoutes = visibleRoutes.filter((route) => route.kind === "demo");
  const visualRoutes = visibleRoutes.filter(
    (route) => route.kind === "visual" || route.kind === "legacy"
  );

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
        <header style={{ display: "grid", gap: "12px" }}>
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 600 }}>Win Explorer Playground</h1>

          <div
            role="tablist"
            aria-label="示例主题分组"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              borderBottom: "1px solid var(--we-border-card)",
              paddingBottom: "12px",
            }}
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 14px",
                    borderRadius: "var(--we-radius-control)",
                    border: `1px solid ${selected ? "var(--we-accent)" : "var(--we-border-card)"}`,
                    backgroundColor: selected ? "var(--we-accent)" : "var(--we-bg-elevated)",
                    color: selected ? "#ffffff" : "var(--we-text-primary)",
                    fontSize: "13px",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                  }}
                >
                  <span>{tab.label}</span>
                  <span
                    style={{
                      fontSize: "11px",
                      opacity: selected ? 0.9 : 0.65,
                    }}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeGroupMeta && (
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "var(--we-text-secondary)",
              }}
            >
              {activeGroupMeta.description}
            </p>
          )}
        </header>

        <div style={{ display: "grid", gap: "28px" }}>
          <RouteSection title="功能演示" routes={demoRoutes} isDark={isDark} />
          <RouteSection title="视觉验收" routes={visualRoutes} isDark={isDark} />
        </div>
      </div>
    </div>
  );
}

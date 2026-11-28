import type { DemoPageProps } from "../routes";

interface TokenGroup {
  title: string;
  items: { name: string; label: string; isGradient?: boolean }[];
}

const TOKEN_GROUPS: TokenGroup[] = [
  {
    title: "表面与材质层 (Surface & Materials)",
    items: [
      { name: "--we-bg-chrome", label: "顶部/侧栏材质 (Mica / Solid)", isGradient: true },
      { name: "--we-bg-canvas", label: "窗口纯色底板 (SolidBase)" },
      { name: "--we-bg-layer-alt", label: "命令栏/状态栏次级表面" },
      { name: "--we-bg-content", label: "主内容区底板" },
      { name: "--we-bg-elevated", label: "卡片/浮层表面" },
    ],
  },
  {
    title: "文字与强调色 (Text & Accent)",
    items: [
      { name: "--we-text-primary", label: "主文字 (TextFillPrimary)" },
      { name: "--we-text-secondary", label: "次级文字 (TextFillSecondary)" },
      { name: "--we-text-tertiary", label: "弱化文字 (TextFillTertiary)" },
      { name: "--we-text-disabled", label: "禁用文字 (TextFillDisabled)" },
      { name: "--we-accent", label: "Win11 强调色 (Accent)" },
      { name: "--we-danger", label: "危险状态色 (Critical)" },
    ],
  },
  {
    title: "交互填充与选中态 (Interactive & Selection)",
    items: [
      { name: "--we-subtle-hover", label: "幽灵悬浮态 (SubtleSecondary)" },
      { name: "--we-subtle-active", label: "幽灵按下态 (SubtleTertiary)" },
      { name: "--we-control-bg", label: "控件默认填充 (ControlDefault)" },
      { name: "--we-control-hover", label: "控件悬浮填充 (ControlSecondary)" },
      { name: "--we-item-selected", label: "列表项选中态" },
      { name: "--we-marquee-bg", label: "框选矩形填充" },
    ],
  },
];

export function TokensPage({ theme, material }: DemoPageProps) {
  return (
    <div
      data-theme={theme}
      data-material={material}
      className="we-root we-scroll"
      style={{
        height: "100%",
        overflow: "auto",
        padding: "24px",
        display: "grid",
        gap: "24px",
        alignContent: "start",
      }}
    >
      <div>
        <h2 style={{ margin: "0 0 6px", fontSize: "18px", fontWeight: 600 }}>
          Win11 主题 Design Tokens（{theme} / {material}）
        </h2>
        <p style={{ margin: 0, fontSize: "13px", color: "var(--we-text-secondary)" }}>
          语义色值对照微软官方 WinUI 3 源码
          Common_themeresources_any.xaml，可通过顶部开关实时切换主题与材质。
        </p>
      </div>

      {TOKEN_GROUPS.map((group) => (
        <section key={group.title} style={{ display: "grid", gap: "12px" }}>
          <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>{group.title}</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "12px",
            }}
          >
            {group.items.map((item) => (
              <div
                key={item.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "10px 12px",
                  borderRadius: "var(--we-radius-overlay)",
                  border: "1px solid var(--we-border-card)",
                  backgroundColor: "var(--we-bg-elevated)",
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    flexShrink: 0,
                    borderRadius: "var(--we-radius-control)",
                    border: "1px solid var(--we-border-control-strong)",
                    background: item.isGradient ? `var(${item.name})` : undefined,
                    backgroundColor: item.isGradient ? undefined : `var(${item.name})`,
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "12.5px", fontWeight: 500 }}>{item.label}</div>
                  <code style={{ fontSize: "11px", color: "var(--we-text-secondary)" }}>
                    {item.name}
                  </code>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

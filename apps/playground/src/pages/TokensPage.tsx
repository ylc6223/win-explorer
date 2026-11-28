import type { DemoPageProps } from "../routes";

interface TokenGroup {
  title: string;
  items: { name: string; label: string; isGradient?: boolean }[];
}

const COLOR_GROUPS: TokenGroup[] = [
  {
    title: "1. 表面与材质层 (Surface & Materials)",
    items: [
      { name: "--we-bg-chrome", label: "顶部/侧栏材质 (Mica / Solid)", isGradient: true },
      { name: "--we-bg-canvas", label: "窗口纯色底板 (SolidBase)" },
      { name: "--we-bg-canvas-secondary", label: "次级纯色底板 (SolidSecondary)" },
      { name: "--we-bg-layer-alt", label: "命令栏/状态栏 (SolidTertiary)" },
      { name: "--we-bg-content", label: "主内容区底板" },
      { name: "--we-bg-card", label: "卡片表面 (CardBackground)" },
      { name: "--we-bg-elevated", label: "浮层底板 (SolidQuarternary)" },
      { name: "--we-bg-smoke", label: "弹窗遮罩层 (SmokeFill)" },
    ],
  },
  {
    title: "2. 文字与强调色 (Text & Accent)",
    items: [
      { name: "--we-text-primary", label: "主文字 (TextFillPrimary)" },
      { name: "--we-text-secondary", label: "次级文字 (TextFillSecondary)" },
      { name: "--we-text-tertiary", label: "弱化文字 (TextFillTertiary)" },
      { name: "--we-text-disabled", label: "禁用文字 (TextFillDisabled)" },
      { name: "--we-accent", label: "强调色 (Accent)" },
      { name: "--we-accent-text", label: "链接文字强调色 (AccentText)" },
      { name: "--we-accent-disabled", label: "禁用强调色 (AccentDisabled)" },
    ],
  },
  {
    title: "3. 交互填充与选中态 (Subtle / Control / Selection)",
    items: [
      { name: "--we-subtle-hover", label: "幽灵悬浮 (SubtleSecondary)" },
      { name: "--we-subtle-active", label: "幽灵按下 (SubtleTertiary)" },
      { name: "--we-control-bg", label: "控件默认 (ControlDefault)" },
      { name: "--we-control-hover", label: "控件悬浮 (ControlSecondary)" },
      { name: "--we-control-alt-tertiary", label: "辅助控件 (ControlAltTertiary)" },
      { name: "--we-control-strong", label: "强对比填充 (ControlStrong)" },
      { name: "--we-item-selected", label: "列表项选中态" },
      { name: "--we-marquee-bg", label: "框选矩形填充" },
    ],
  },
];

const STATUS_ITEMS = [
  {
    title: "成功 Success",
    fg: "--we-status-success",
    bg: "--we-status-success-bg",
    sample: "操作已完成，所有文件已同步。",
  },
  {
    title: "警告 Caution",
    fg: "--we-status-caution",
    bg: "--we-status-caution-bg",
    sample: "目标目录存在同名文件，请注意确认。",
  },
  {
    title: "错误 Critical",
    fg: "--we-status-critical",
    bg: "--we-status-critical-bg",
    sample: "无法删除该目录，权限不足或文件被占用。",
  },
  {
    title: "中性 Neutral",
    fg: "--we-status-neutral",
    bg: "--we-status-neutral-bg",
    sample: "当前目录处于只读模式。",
  },
];

const TYPE_RAMP = [
  { label: "Caption", size: "--we-font-caption", leading: "--we-leading-caption", weight: 400 },
  {
    label: "Body Compact (Explorer 默认)",
    size: "--we-font-body-compact",
    leading: "--we-leading-body-compact",
    weight: 400,
  },
  { label: "Body", size: "--we-font-body", leading: "--we-leading-body", weight: 400 },
  { label: "Body Strong", size: "--we-font-body", leading: "--we-leading-body", weight: 600 },
  {
    label: "Body Large",
    size: "--we-font-body-large",
    leading: "--we-leading-body-large",
    weight: 400,
  },
  { label: "Subtitle", size: "--we-font-subtitle", leading: "--we-leading-subtitle", weight: 600 },
  { label: "Title", size: "--we-font-title", leading: "--we-leading-title", weight: 600 },
];

const SHADOW_LEVELS = [
  { name: "--we-shadow-card", label: "Card 卡片" },
  { name: "--we-shadow-tooltip", label: "Tooltip 提示" },
  { name: "--we-shadow-flyout", label: "Flyout / 右键菜单" },
  { name: "--we-shadow-dialog", label: "Dialog 对话框" },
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
        gap: "28px",
        alignContent: "start",
      }}
    >
      <div>
        <h2 style={{ margin: "0 0 6px", fontSize: "18px", fontWeight: 600 }}>
          Win11 完整 Design Tokens 展板（{theme} / {material}）
        </h2>
        <p style={{ margin: 0, fontSize: "13px", color: "var(--we-text-secondary)" }}>
          语义色值直接提取自微软官方 WinUI 3 源码 Common_themeresources_any.xaml，并已注册至
          Tailwind v4 @theme inline。
        </p>
      </div>

      {/* 1~3. 颜色色卡 */}
      {COLOR_GROUPS.map((group) => (
        <section key={group.title} style={{ display: "grid", gap: "12px" }}>
          <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>{group.title}</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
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

      {/* 4. 系统语义状态色 */}
      <section style={{ display: "grid", gap: "12px" }}>
        <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
          4. 官方系统状态色 (SystemFillColor 前景 + 背景)
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: "12px",
          }}
        >
          {STATUS_ITEMS.map((item) => (
            <div
              key={item.title}
              style={{
                padding: "12px 14px",
                borderRadius: "var(--we-radius-overlay)",
                border: "1px solid var(--we-border-card)",
                backgroundColor: `var(${item.bg})`,
                display: "grid",
                gap: "4px",
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 600, color: `var(${item.fg})` }}>
                {item.title}
              </div>
              <div style={{ fontSize: "12px", color: "var(--we-text-primary)" }}>{item.sample}</div>
              <code style={{ fontSize: "10.5px", color: "var(--we-text-secondary)" }}>
                {item.fg} / {item.bg}
              </code>
            </div>
          ))}
        </div>
      </section>

      {/* 5. 微立体边框与双层键盘焦点环 */}
      <section style={{ display: "grid", gap: "12px" }}>
        <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
          5. Win11 微立体控件边框与双层键盘焦点环（请按 Tab 键测试聚焦）
        </h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
          <button
            type="button"
            className="we-control-elevation we-focus-ring"
            style={{
              height: "32px",
              padding: "0 14px",
              borderRadius: "var(--we-radius-control)",
              backgroundColor: "var(--we-control-bg)",
              color: "var(--we-text-primary)",
              cursor: "pointer",
            }}
          >
            标准微立体按钮 (.we-control-elevation)
          </button>
          <button
            type="button"
            className="we-focus-ring"
            style={{
              height: "32px",
              padding: "0 14px",
              borderRadius: "var(--we-radius-control)",
              border: "none",
              backgroundColor: "var(--we-accent)",
              color: "var(--we-text-on-accent)",
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            强调色主按钮 (.we-focus-ring)
          </button>
        </div>
      </section>

      {/* 6. 阴影层级 */}
      <section style={{ display: "grid", gap: "12px" }}>
        <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
          6. 阴影层级 (Elevation Shadows)
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: "20px",
          }}
        >
          {SHADOW_LEVELS.map((shadow) => (
            <div
              key={shadow.name}
              style={{
                padding: "16px",
                borderRadius: "var(--we-radius-overlay)",
                border: "1px solid var(--we-border-flyout)",
                backgroundColor: "var(--we-bg-elevated)",
                boxShadow: `var(${shadow.name})`,
              }}
            >
              <div style={{ fontSize: "13px", fontWeight: 500 }}>{shadow.label}</div>
              <code style={{ fontSize: "11px", color: "var(--we-text-secondary)" }}>
                {shadow.name}
              </code>
            </div>
          ))}
        </div>
      </section>

      {/* 7. 排版字阶 */}
      <section style={{ display: "grid", gap: "10px" }}>
        <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
          7. 官方排版字阶 (Type Ramp)
        </h3>
        <div
          style={{
            padding: "16px",
            borderRadius: "var(--we-radius-overlay)",
            border: "1px solid var(--we-border-card)",
            backgroundColor: "var(--we-bg-elevated)",
            display: "grid",
            gap: "12px",
          }}
        >
          {TYPE_RAMP.map((t) => (
            <div
              key={t.label}
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: "16px",
                borderBottom: "1px solid var(--we-border-divider)",
                paddingBottom: "8px",
              }}
            >
              <span
                style={{
                  fontSize: `var(${t.size})`,
                  lineHeight: `var(${t.leading})`,
                  fontWeight: t.weight,
                }}
              >
                {t.label} — Windows 11 文件资源管理器
              </span>
              <code style={{ fontSize: "11px", color: "var(--we-text-tertiary)", flexShrink: 0 }}>
                {t.size}
              </code>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

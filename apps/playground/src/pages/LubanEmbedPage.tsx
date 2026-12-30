import { LubanFileExplorer } from "@win-explorer/luban-explorer";
import { useMemo, useState } from "react";
import { WebAppProAction } from "../components/WebAppProAction";
import { createLubanDemoAdapters } from "../data/lubanMockData";

interface NavGroup {
  label: string;
  active?: boolean;
  children?: string[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  { label: "文件管理", active: true },
  { label: "作业与监控", children: ["作业列表", "监控面板"] },
  { label: "集群管理", children: ["资源池", "集群设置", "计算模板"] },
  { label: "用户管理" },
  { label: "项目管理" },
  { label: "系统管理" },
  { label: "个人中心" },
];

/**
 * LUBAN 网页内嵌模式演示页（#/luban-embed），按 Figma I01「调度系统——文件管理」还原宿主外壳：
 * 左侧深蓝导航栏（#0b1833）+ 右侧白底面包屑顶栏 + #f3f6fb 画布底 + 24px 留白 + 12px 圆角卡片。
 */
export function LubanEmbedPage() {
  const demo = useMemo(() => createLubanDemoAdapters(), []);
  const [lastEvent, setLastEvent] = useState<string>("");

  return (
    <div
      style={{
        display: "flex",
        height: "100%",
        background: "#f3f6fb",
        overflow: "hidden",
      }}
    >
      <aside
        style={{
          width: 260,
          background: "#0b1833",
          color: "#aebad0",
          padding: "14px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          flexShrink: 0,
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "2px 4px 18px",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: "linear-gradient(135deg, #10a5ee 0%, #1058ee 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            L
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "#ffffff",
                lineHeight: "20px",
                whiteSpace: "nowrap",
              }}
            >
              Workspace管理系统
            </div>
            <div
              style={{
                fontSize: 10,
                color: "#94a3b8",
                letterSpacing: "0.14em",
                lineHeight: "14px",
                whiteSpace: "nowrap",
              }}
            >
              Management System
            </div>
          </div>
        </div>

        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.label} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <div
              style={{
                height: 36,
                padding: "0 14px",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                fontSize: 12,
                fontWeight: 500,
                color: group.active ? "#ffffff" : "#aebad0",
                background: group.active ? "#10274c" : "transparent",
                cursor: "default",
              }}
            >
              {group.label}
            </div>
            {group.children?.map((child) => (
              <div
                key={child}
                style={{
                  height: 32,
                  paddingLeft: 34,
                  marginLeft: 12,
                  borderLeft: "1px solid #10274c",
                  display: "flex",
                  alignItems: "center",
                  fontSize: 12,
                  color: "#aebad0",
                }}
              >
                {child}
              </div>
            ))}
          </div>
        ))}
      </aside>

      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <header
          style={{
            height: 60,
            background: "#ffffff",
            padding: "0 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15 }}>
            <span style={{ color: "#666666" }}>北京机房</span>
            <span style={{ color: "#999999" }}>/</span>
            <span style={{ color: "#666666" }}>调度系统</span>
            <span style={{ color: "#999999" }}>/</span>
            <span style={{ color: "#1c1c1c", fontWeight: 600 }}>文件管理</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12 }}>
            <span style={{ color: "#64748b" }}>
              {lastEvent || "内嵌模式：隐藏标题栏，左侧边栏默认收起"}
            </span>
            <span
              style={{
                height: 28,
                padding: "0 12px",
                borderRadius: 8,
                background: "#f3f6fb",
                display: "inline-flex",
                alignItems: "center",
                fontFamily: "ui-monospace, monospace",
                fontSize: 13,
                color: "#000000",
              }}
            >
              v2026.4.0.0
            </span>
            <span
              style={{
                height: 28,
                padding: "0 12px",
                borderRadius: 8,
                border: "1px solid #e5e5e5",
                background: "#ffffff",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 600,
                color: "#000000",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#0b962b",
                }}
              />
              北京机房
            </span>
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "#1058ee",
                color: "#ffffff",
                fontSize: 14,
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              管
            </span>
          </div>
        </header>

        <main
          style={{
            flex: 1,
            minHeight: 0,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <span
              aria-hidden="true"
              style={{
                width: 4,
                height: 20,
                borderRadius: 2,
                background: "#1058ee",
                display: "inline-block",
              }}
            />
            <h1
              style={{
                margin: 0,
                fontSize: 22,
                lineHeight: "28px",
                fontWeight: 600,
                color: "#1c1c1c",
              }}
            >
              文件管理
            </h1>
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 0,
              borderRadius: 12,
              overflow: "hidden",
              background: "#ffffff",
              boxShadow: "0 4px 8px rgba(16, 39, 76, 0.12)",
            }}
          >
            <LubanFileExplorer
              adapter={demo.adapter}
              lubanAdapter={demo.lubanAdapter}
              defaultViewMode="medium-icons"
              renderCommandBarActions={({ currentPath, selectedItems }) => (
                <WebAppProAction
                  apps={["CATIA", "ANSYS", "HyperMesh", "ABAQUS"]}
                  onSelectApp={(app) =>
                    setLastEvent(`${app}：${currentPath}（已选 ${selectedItems.length} 项）`)
                  }
                />
              )}
              onOpenFile={(item) => setLastEvent(`打开文件：${item.name}`)}
              onNavigate={(path) => setLastEvent(`当前目录：${path}`)}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

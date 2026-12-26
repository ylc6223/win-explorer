import { LubanFileExplorer } from "@win-explorer/luban-explorer";
import { useMemo, useState } from "react";
import { createLubanDemoAdapters } from "../data/lubanMockData";

const SYSTEM_MENUS = ["任务总览", "模型审批", "文件管理", "权限配置", "操作日志"];

/**
 * LUBAN 网页内嵌模式演示页（#/luban-embed），模拟“调度系统 — 文件管理”。
 */
export function LubanEmbedPage() {
  const demo = useMemo(() => createLubanDemoAdapters(), []);
  const [lastEvent, setLastEvent] = useState<string>("");

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 48px)",
        background: "#f2f4f7",
      }}
    >
      <header
        style={{
          height: 48,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          background: "#1e293b",
          color: "#ffffff",
          fontSize: 14,
          flexShrink: 0,
        }}
      >
        <span>调度系统 —— 文件管理</span>
        <span style={{ fontSize: 12, color: "#cbd5e1" }}>
          {lastEvent || "内嵌模式：隐藏标题栏，左侧边栏默认收起"}
        </span>
      </header>

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <nav
          style={{
            width: 180,
            background: "#ffffff",
            borderRight: "1px solid #e2e8f0",
            padding: "12px 8px",
            display: "flex",
            flexDirection: "column",
            gap: 4,
            flexShrink: 0,
          }}
        >
          {SYSTEM_MENUS.map((label) => {
            const active = label === "文件管理";
            return (
              <div
                key={label}
                style={{
                  padding: "8px 12px",
                  borderRadius: 6,
                  fontSize: 13,
                  color: active ? "#1058ee" : "#475569",
                  background: active ? "rgba(16, 88, 238, 0.08)" : "transparent",
                  fontWeight: active ? 600 : 400,
                }}
              >
                {label}
              </div>
            );
          })}
        </nav>

        <main style={{ flex: 1, minWidth: 0, padding: 16 }}>
          <div
            style={{
              height: "100%",
              borderRadius: 8,
              overflow: "hidden",
              border: "1px solid #dddddd",
              background: "#ffffff",
            }}
          >
            <LubanFileExplorer
              adapter={demo.adapter}
              lubanAdapter={demo.lubanAdapter}
              layoutMode="embedded"
              defaultViewMode="details"
              onOpenFile={(item) => setLastEvent(`打开文件：${item.name}`)}
              onNavigate={(path) => setLastEvent(`当前目录：${path}`)}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

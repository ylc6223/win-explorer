import { LubanFileExplorer, LubanWindow } from "@win-explorer/luban-explorer";
import { useMemo } from "react";
import { createLubanDemoAdapters } from "../data/lubanMockData";

/**
 * LUBAN 双实例隔离验证演示页（#/luban-multi-instance）。
 */
export function LubanMultiInstancePage() {
  const leftDemo = useMemo(() => createLubanDemoAdapters(), []);
  const rightDemo = useMemo(() => createLubanDemoAdapters(), []);

  return (
    <div
      style={{
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: 16,
        background: "#f4f6f9",
      }}
    >
      <div style={{ flexShrink: 0, fontSize: 13, color: "#475569" }}>
        <strong>双实例隔离验证</strong>
        ：左右两个实例的选中项、视图模式、侧栏折叠、预览面板与快捷键互不影响。
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
          gap: 16,
        }}
      >
        <div
          style={{
            height: "100%",
            minHeight: 0,
            borderRadius: 8,
            overflow: "hidden",
            border: "1px solid #d9d9d9",
            background: "#ffffff",
          }}
        >
          <LubanWindow title="实例 A（详细信息）">
            <LubanFileExplorer
              adapter={leftDemo.adapter}
              lubanAdapter={leftDemo.lubanAdapter}
              defaultViewMode="details"
              defaultSidebarOpen={false}
            />
          </LubanWindow>
        </div>

        <div
          style={{
            height: "100%",
            minHeight: 0,
            borderRadius: 8,
            overflow: "hidden",
            border: "1px solid #d9d9d9",
            background: "#ffffff",
          }}
        >
          <LubanWindow title="实例 B（中图标）">
            <LubanFileExplorer
              adapter={rightDemo.adapter}
              lubanAdapter={rightDemo.lubanAdapter}
              defaultViewMode="medium-icons"
              defaultSidebarOpen={false}
            />
          </LubanWindow>
        </div>
      </div>
    </div>
  );
}

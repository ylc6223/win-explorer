import { LubanFileExplorer, LubanWindow } from "@win-explorer/luban-explorer";
import { useMemo } from "react";
import { WebAppProAction } from "../components/WebAppProAction";
import { createLubanDemoAdapters } from "../data/lubanMockData";

const DEMO_CAE_APPS = ["CATIA", "ANSYS", "HyperMesh", "ABAQUS"] as const;

/**
 * LUBAN 独立窗口模式演示页（#/luban-explorer）。
 */
export function LubanExplorerPage() {
  const mainDemo = useMemo(() => createLubanDemoAdapters(), []);

  return (
    <div
      style={{
        height: "100%",
        boxSizing: "border-box",
        padding: 16,
        background: "#f4f6f9",
      }}
    >
      <LubanWindow
        title="文件管理"
        style={{
          borderRadius: 10,
          border: "1px solid #d9d9d9",
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.08)",
        }}
      >
        <LubanFileExplorer
          adapter={mainDemo.adapter}
          lubanAdapter={mainDemo.lubanAdapter}
          defaultPreviewOpen
          renderCommandBarActions={({ currentPath, selectedItems }) => (
            <WebAppProAction
              apps={DEMO_CAE_APPS}
              onSelectApp={(app) => {
                console.info(`[WebApp Pro] ${app}`, { currentPath, selectedItems });
              }}
            />
          )}
          onOpenFile={(item) => {
            console.info("[LubanFileExplorer] 打开文件", item.path);
          }}
        />
      </LubanWindow>
    </div>
  );
}

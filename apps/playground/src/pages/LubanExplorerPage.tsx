import { LubanFileExplorer, LubanWindow } from "@win-explorer/luban-explorer";
import { LubanIcon } from "@win-explorer/ui/luban";
import { useMemo, useState } from "react";
import { createLubanDemoAdapters } from "../data/lubanMockData";

/**
 * LUBAN 独立窗口模式演示页（#/luban-explorer）。
 */
export function LubanExplorerPage() {
  const mainDemo = useMemo(() => createLubanDemoAdapters(), []);
  const [notice, setNotice] = useState<string>("双击文件或点击主业务按钮查看回调反馈");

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
      <div
        style={{
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 13,
          color: "#475569",
        }}
      >
        <strong>独立窗口模式（LubanWindow + LubanFileExplorer）</strong>
        <span>{notice}</span>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          borderRadius: 10,
          overflow: "hidden",
          border: "1px solid #d9d9d9",
          boxShadow: "0 12px 32px rgba(0,0,0,0.08)",
          background: "#ffffff",
        }}
      >
        <LubanWindow
          title="文件管理"
          onMinimize={() => setNotice("触发窗口最小化")}
          onMaximize={() => setNotice("触发窗口最大化")}
          onClose={() => setNotice("触发窗口关闭")}
        >
          <LubanFileExplorer
            adapter={mainDemo.adapter}
            lubanAdapter={mainDemo.lubanAdapter}
            defaultPreviewOpen
            primaryAction={{
              label: "WebApp Pro",
              icon: <LubanIcon name="webapp" size={20} />,
              items: [
                {
                  id: "catia",
                  label: "CATIA",
                  onSelect: ({ currentPath, selectedItems }) => {
                    setNotice(
                      `使用 CATIA 打开：路径 ${currentPath}，已选 ${selectedItems.length} 项`
                    );
                  },
                },
                {
                  id: "ansys",
                  label: "ANSYS",
                  onSelect: ({ currentPath, selectedItems }) => {
                    setNotice(
                      `使用 ANSYS 打开：路径 ${currentPath}，已选 ${selectedItems.length} 项`
                    );
                  },
                },
                {
                  id: "hypermesh",
                  label: "HyperMesh",
                  onSelect: ({ currentPath, selectedItems }) => {
                    setNotice(
                      `使用 HyperMesh 打开：路径 ${currentPath}，已选 ${selectedItems.length} 项`
                    );
                  },
                },
                {
                  id: "abaqus",
                  label: "ABAQUS",
                  onSelect: ({ currentPath, selectedItems }) => {
                    setNotice(
                      `使用 ABAQUS 打开：路径 ${currentPath}，已选 ${selectedItems.length} 项`
                    );
                  },
                },
              ],
            }}
            onOpenFile={(item) => setNotice(`打开文件：${item.path}`)}
          />
        </LubanWindow>
      </div>
    </div>
  );
}

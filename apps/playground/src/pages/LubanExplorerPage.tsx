import { LubanFileExplorer } from "@win-explorer/luban-explorer";
import { LubanIcon } from "@win-explorer/ui/luban";
import { useMemo, useState } from "react";
import { createLubanDemoAdapters } from "../data/lubanMockData";

/**
 * LUBAN 独立窗口模式与双实例隔离演示页（#/luban-explorer）。
 */
export function LubanExplorerPage() {
  const mainDemo = useMemo(() => createLubanDemoAdapters(), []);
  const leftDemo = useMemo(() => createLubanDemoAdapters(), []);
  const rightDemo = useMemo(() => createLubanDemoAdapters(), []);
  const [notice, setNotice] = useState<string>("双击文件或点击主业务按钮查看回调反馈");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, padding: 20 }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 13,
            color: "#475569",
          }}
        >
          <strong>独立窗口模式（layoutMode=&quot;window&quot;）</strong>
          <span>{notice}</span>
        </div>

        <div
          style={{
            height: 600,
            borderRadius: 10,
            overflow: "hidden",
            border: "1px solid #d9d9d9",
            boxShadow: "0 12px 32px rgba(0,0,0,0.08)",
          }}
        >
          <LubanFileExplorer
            adapter={mainDemo.adapter}
            lubanAdapter={mainDemo.lubanAdapter}
            title="文件管理"
            layoutMode="window"
            defaultPreviewOpen
            primaryAction={{
              label: "WebApp Pro",
              icon: <LubanIcon name="webapp" size={20} />,
              onClick: ({ currentPath, selectedItems }) => {
                setNotice(
                  `已点击 WebApp Pro：路径 ${currentPath}，已选 ${selectedItems.length} 项`
                );
              },
            }}
            onOpenFile={(item) => setNotice(`打开文件：${item.path}`)}
            onWindowMinimize={() => setNotice("触发窗口最小化")}
            onWindowMaximize={() => setNotice("触发窗口最大化")}
            onWindowClose={() => setNotice("触发窗口关闭")}
          />
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <strong style={{ fontSize: 13, color: "#475569" }}>
          双实例隔离验证（选中项、视图模式、侧栏折叠与快捷键互不影响）
        </strong>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div
            style={{
              height: 420,
              borderRadius: 8,
              overflow: "hidden",
              border: "1px solid #d9d9d9",
            }}
          >
            <LubanFileExplorer
              adapter={leftDemo.adapter}
              lubanAdapter={leftDemo.lubanAdapter}
              title="实例 A（详细信息）"
              layoutMode="window"
              defaultViewMode="details"
              defaultSidebarOpen={false}
            />
          </div>
          <div
            style={{
              height: 420,
              borderRadius: 8,
              overflow: "hidden",
              border: "1px solid #d9d9d9",
            }}
          >
            <LubanFileExplorer
              adapter={rightDemo.adapter}
              lubanAdapter={rightDemo.lubanAdapter}
              title="实例 B（中图标）"
              layoutMode="window"
              defaultViewMode="medium-icons"
              defaultSidebarOpen={false}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

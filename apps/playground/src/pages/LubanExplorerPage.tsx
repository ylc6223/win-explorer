import { LubanFileExplorer, LubanWindow } from "@win-explorer/luban-explorer";
import { WebAppProAction } from "../components/WebAppProAction";
import { lubanDemoAdapter } from "../data/lubanMockData";

const DEMO_CAE_APPS = ["CATIA", "ANSYS", "HyperMesh", "ABAQUS"] as const;

/**
 * LUBAN 独立窗口模式演示页（#/luban-explorer）。
 */
export function LubanExplorerPage() {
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
          adapter={lubanDemoAdapter}
          defaultSidebarOpen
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
          // 统一错误回调：用于记录日志、上报监控，或按需接管内置错误提示
          onError={(error, info) => {
            console.error(`[LubanFileExplorer] ${info.operation} 失败`, {
              code: error.code,
              paths: info.paths,
              message: info.message,
              error,
            });

            // 若需使用宿主自己的提示框或做权限/登录跳转，返回 false 即可拦截组件内置轻提示：
            // if (error.code === "permission") {
            //   message.warning(info.message);
            //   return false;
            // }
          }}
        />
      </LubanWindow>
    </div>
  );
}

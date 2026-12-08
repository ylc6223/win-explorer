import type { FileItem } from "@win-explorer/core";
import { FileExplorer } from "@win-explorer/file-explorer";
import { useCallback, useMemo, useState } from "react";
import { createWin11DemoAdapter } from "../fixtures/win11DemoSeed";
import type { DemoPageProps } from "../routes";

interface OpenedFileRecord {
  item: FileItem;
  openedAt: string;
}

function formatBytes(size?: number): string {
  if (size == null) {
    return "未知大小";
  }
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function ExplorerPage({ theme, material }: DemoPageProps) {
  const adapter = useMemo(() => createWin11DemoAdapter(), []);
  const [lastOpened, setLastOpened] = useState<OpenedFileRecord | null>(null);
  const isDark = theme === "win11-dark";

  const handleOpenFile = useCallback((item: FileItem) => {
    setLastOpened({
      item,
      openedAt: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    });
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <output
        aria-live="polite"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          minHeight: "34px",
          padding: "4px 16px",
          fontFamily: "system-ui, sans-serif",
          fontSize: "12px",
          background: isDark ? "#202020" : "#f8f9fa",
          color: isDark ? "#e5e5e5" : "#333333",
          borderBottom: isDark ? "1px solid #333333" : "1px solid #e5e5e5",
        }}
      >
        {lastOpened ? (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
            <span style={{ color: isDark ? "#60cdff" : "#0067c0", fontWeight: 600 }}>
              已触发 onOpenFile
            </span>
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={lastOpened.item.path}
            >
              {lastOpened.item.name}（{lastOpened.item.path} · {formatBytes(lastOpened.item.size)} ·{" "}
              {lastOpened.openedAt}）
            </span>
          </div>
        ) : (
          <span style={{ color: isDark ? "#a6a6a6" : "#666666" }}>
            双击文件夹进入目录，双击普通文件可查看 onOpenFile 回调结果
          </span>
        )}

        {lastOpened && (
          <button
            type="button"
            onClick={() => setLastOpened(null)}
            style={{
              flexShrink: 0,
              padding: "2px 8px",
              fontSize: "12px",
              borderRadius: "4px",
              border: isDark ? "1px solid #444444" : "1px solid #cccccc",
              background: isDark ? "#2d2d2d" : "#ffffff",
              color: "inherit",
              cursor: "pointer",
            }}
          >
            清除
          </button>
        )}
      </output>

      <div style={{ flex: 1, minHeight: 0 }}>
        <FileExplorer
          adapter={adapter}
          theme={theme}
          material={material}
          onOpenFile={handleOpenFile}
        />
      </div>
    </div>
  );
}

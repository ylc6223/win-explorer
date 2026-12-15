import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter, type SeedTree } from "@win-explorer/core/memory";
import { FileExplorer } from "@win-explorer/file-explorer";
import { FileIcon, WinButton, WinWindowFrame, type WinWindowTabItem } from "@win-explorer/ui";
import { useCallback, useMemo, useRef, useState } from "react";
import win11BloomDark from "../assets/wallpapers/win11-bloom-dark.jpg";
import win11BloomLight from "../assets/wallpapers/win11-bloom-light.jpg";
import { createWin11DemoAdapter } from "../fixtures/win11DemoSeed";
import type { DemoPageProps } from "../routes";
import { useExplorerWindow } from "./useExplorerWindow";

interface OpenedFileRecord {
  item: FileItem;
  openedAt: string;
}

interface ExplorerTabEntry {
  id: string;
  title: string;
  initialPath: string;
}

const INITIAL_TABS: ExplorerTabEntry[] = [{ id: "tab-1", title: "此电脑", initialPath: "/" }];

function createPerformanceAdapter(size: number) {
  const files: SeedTree = Object.fromEntries(
    Array.from({ length: size - 1 }, (_, index) => [
      `文件-${String(index).padStart(4, "0")}.txt`,
      "示例内容",
    ])
  );
  return new MemoryAdapter({ seed: { ...files, 样本目录: files } });
}

const NEW_TAB_PRESETS: ReadonlyArray<{ title: string; initialPath: string }> = [
  { title: "文档", initialPath: "/文档" },
  { title: "图片", initialPath: "/图片" },
  { title: "项目资料", initialPath: "/项目资料" },
  { title: "下载", initialPath: "/下载" },
  { title: "此电脑", initialPath: "/" },
];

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
  const requestedSize = new URLSearchParams(window.location.search).get("perf-items");
  const datasetSize =
    requestedSize === "60" || requestedSize === "1000" ? Number(requestedSize) : null;
  const adapter = useMemo(
    () => (datasetSize ? createPerformanceAdapter(datasetSize) : createWin11DemoAdapter()),
    [datasetSize]
  );
  const [lastOpened, setLastOpened] = useState<OpenedFileRecord | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [tabs, setTabs] = useState<ExplorerTabEntry[]>(INITIAL_TABS);
  const [activeTabId, setActiveTabId] = useState(INITIAL_TABS[0]?.id ?? "tab-1");
  const nextTabSeqRef = useRef(2);
  const taskbarButtonRef = useRef<HTMLButtonElement>(null);
  const { desktopRef, windowRef, style, onTitleBarPointerDown, onResizePointerDown } =
    useExplorerWindow(maximized, minimized);
  const isDark = theme === "win11-dark";

  const handleOpenFile = useCallback((item: FileItem) => {
    setLastOpened({
      item,
      openedAt: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    });
  }, []);

  const handleSelectionChange = useCallback((tabId: string, items: FileItem[]) => {
    console.log(`[ExplorerPage] onSelectionChange (${tabId})：${items.length} 项`);
  }, []);

  const handleAddTab = useCallback(() => {
    const seq = nextTabSeqRef.current++;
    const preset = datasetSize
      ? { title: "样本目录", initialPath: "/样本目录" }
      : NEW_TAB_PRESETS[(seq - 2) % NEW_TAB_PRESETS.length];

    const nextTab: ExplorerTabEntry = {
      id: `tab-${seq}`,
      title: preset?.title ?? "此电脑",
      initialPath: preset?.initialPath ?? "/",
    };
    setTabs((prev) => [...prev, nextTab]);
    setActiveTabId(nextTab.id);
  }, [datasetSize]);

  const handleCloseTab = useCallback((tabId: string) => {
    setTabs((prev) => {
      if (prev.length <= 1) return prev;
      const index = prev.findIndex((tab) => tab.id === tabId);
      const nextTabs = prev.filter((tab) => tab.id !== tabId);
      setActiveTabId((current) => {
        if (current !== tabId) return current;
        const fallback = nextTabs[Math.min(index, nextTabs.length - 1)] ?? nextTabs[0];
        return fallback?.id ?? "";
      });
      return nextTabs;
    });
  }, []);

  const windowTabs = useMemo<WinWindowTabItem[]>(
    () =>
      tabs.map((tab) => ({
        id: tab.id,
        title: tab.title,
        icon: <FileIcon entry={{ kind: "directory", path: tab.initialPath }} size={16} />,
        closable: tabs.length > 1,
      })),
    [tabs]
  );

  const wallpaperUrl = isDark ? win11BloomDark : win11BloomLight;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        backgroundColor: isDark ? "#050b1a" : "#e7eff9",
        backgroundImage: `url(${wallpaperUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        boxSizing: "border-box",
      }}
    >
      <div
        ref={desktopRef}
        style={{
          position: "relative",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
        }}
      >
        <WinWindowFrame
          ref={windowRef}
          title="文件资源管理器"
          theme={theme}
          material={material}
          tabs={windowTabs}
          activeTabId={activeTabId}
          onTabChange={setActiveTabId}
          onTabAdd={handleAddTab}
          onTabClose={handleCloseTab}
          maximized={maximized}
          minimized={minimized}
          minimizeTargetRef={taskbarButtonRef}
          onMinimize={() => setMinimized(true)}
          onMaximizeToggle={() => setMaximized((prev) => !prev)}
          onTitleBarPointerDown={onTitleBarPointerDown}
          onResizePointerDown={onResizePointerDown}
          onTitleBarDoubleClick={() => setMaximized((prev) => !prev)}
          style={style}
        >
          {tabs.map((tab) => (
            <div
              key={tab.id}
              style={{
                display: tab.id === activeTabId ? "flex" : "none",
                flex: 1,
                minHeight: 0,
                width: "100%",
              }}
            >
              <FileExplorer
                adapter={adapter}
                initialPath={tab.initialPath}
                theme={theme}
                material={material}
                onOpenFile={handleOpenFile}
                onSelectionChange={
                  datasetSize ? undefined : (items) => handleSelectionChange(tab.id, items)
                }
              />
            </div>
          ))}
        </WinWindowFrame>

        {lastOpened && (
          <div
            style={{
              position: "absolute",
              top: "16px",
              right: "16px",
              zIndex: 20,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "8px",
              pointerEvents: "none",
            }}
          >
            <output
              aria-live="polite"
              data-theme={theme}
              data-material={material}
              className="we-root"
              style={{
                pointerEvents: "auto",
                width: "260px",
                padding: "10px 12px",
                borderRadius: "var(--we-radius-overlay)",
                border: "1px solid var(--we-border-flyout)",
                background: "var(--we-bg-flyout)",
                backdropFilter: "blur(16px)",
                boxShadow: "var(--we-shadow-flyout)",
                fontSize: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  marginBottom: "6px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                  <FileIcon entry={lastOpened.item} size={16} />
                  <strong
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontWeight: 600,
                    }}
                    title={lastOpened.item.name}
                  >
                    {lastOpened.item.name}
                  </strong>
                </div>
                <WinButton
                  size="icon-xs"
                  variant="subtle"
                  aria-label="关闭"
                  title="关闭"
                  onClick={() => setLastOpened(null)}
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                    <path
                      d="M1 1L9 9M9 1L1 9"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </WinButton>
              </div>
              <div
                style={{
                  color: "var(--we-text-secondary)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={lastOpened.item.path}
              >
                {lastOpened.item.path}
              </div>
              <div style={{ color: "var(--we-text-tertiary)", marginTop: "2px" }}>
                {formatBytes(lastOpened.item.size)} · {lastOpened.openedAt}
              </div>
            </output>
          </div>
        )}
      </div>

      {/* 精简版 Win11 底部任务栏：承接窗口最小化落点与一键还原 */}
      <div
        data-theme={theme}
        data-material={material}
        className="we-root"
        style={{
          position: "relative",
          zIndex: 30,
          display: "flex",
          height: "48px",
          flexShrink: 0,
          alignItems: "center",
          justifyContent: "center",
          borderTop: "1px solid var(--we-border-divider)",
          background: isDark ? "rgba(32, 32, 32, 0.78)" : "rgba(243, 243, 243, 0.78)",
          backdropFilter: "blur(24px)",
        }}
      >
        <button
          ref={taskbarButtonRef}
          type="button"
          aria-label={minimized ? "还原文件资源管理器" : "最小化文件资源管理器"}
          aria-pressed={!minimized}
          title={minimized ? "文件资源管理器（点击还原）" : "文件资源管理器（点击最小化）"}
          onClick={() => setMinimized((prev) => !prev)}
          style={{
            position: "relative",
            display: "flex",
            width: "40px",
            height: "40px",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "4px",
            border: !minimized ? "1px solid var(--we-border-control)" : "1px solid transparent",
            background: !minimized ? "var(--we-control-bg)" : "transparent",
            cursor: "pointer",
            transition: "background-color 150ms ease, border-color 150ms ease",
          }}
        >
          <FileIcon entry={{ kind: "directory", path: "/" }} size={24} />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              bottom: "2px",
              height: "3px",
              width: minimized ? "6px" : "16px",
              borderRadius: "9999px",
              background: minimized ? "var(--we-text-tertiary)" : "var(--we-accent)",
              transition: "width 180ms cubic-bezier(0.1, 0.9, 0.2, 1), background-color 150ms ease",
            }}
          />
        </button>
      </div>
    </div>
  );
}

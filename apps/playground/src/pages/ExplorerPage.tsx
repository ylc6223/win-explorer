import type { FileItem } from "@win-explorer/core";
import { FileExplorer } from "@win-explorer/file-explorer";
import {
  FileIcon,
  WinButton,
  WinWindowFrame,
  type WinWindowTabItem,
  useWindowDrag,
} from "@win-explorer/ui";
import { useCallback, useMemo, useRef, useState } from "react";
import win11BloomDark from "../assets/wallpapers/win11-bloom-dark.jpg";
import win11BloomLight from "../assets/wallpapers/win11-bloom-light.jpg";
import { createWin11DemoAdapter } from "../fixtures/win11DemoSeed";
import type { DemoPageProps } from "../routes";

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
  const adapter = useMemo(() => createWin11DemoAdapter(), []);
  const [lastOpened, setLastOpened] = useState<OpenedFileRecord | null>(null);
  const [selectedByTab, setSelectedByTab] = useState<Record<string, FileItem[]>>({});
  const [maximized, setMaximized] = useState(false);
  const [tabs, setTabs] = useState<ExplorerTabEntry[]>(INITIAL_TABS);
  const [activeTabId, setActiveTabId] = useState(INITIAL_TABS[0]?.id ?? "tab-1");
  const nextTabSeqRef = useRef(2);
  const desktopRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const isDark = theme === "win11-dark";

  const { onTitleBarPointerDown, dragStyle } = useWindowDrag({
    disabled: maximized,
    windowRef,
    bounds: desktopRef,
  });

  const handleOpenFile = useCallback((item: FileItem) => {
    setLastOpened({
      item,
      openedAt: new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    });
  }, []);

  const handleSelectionChange = useCallback((tabId: string, items: FileItem[]) => {
    setSelectedByTab((prev) => ({ ...prev, [tabId]: items }));
  }, []);

  const handleAddTab = useCallback(() => {
    const seq = nextTabSeqRef.current++;
    const preset = NEW_TAB_PRESETS[(seq - 2) % NEW_TAB_PRESETS.length] ?? {
      title: "此电脑",
      initialPath: "/",
    };
    const nextTab: ExplorerTabEntry = {
      id: `tab-${seq}`,
      title: preset.title,
      initialPath: preset.initialPath,
    };
    setTabs((prev) => [...prev, nextTab]);
    setActiveTabId(nextTab.id);
  }, []);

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
      setSelectedByTab((prev) => {
        const { [tabId]: _removed, ...rest } = prev;
        return rest;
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
  const activeSelectedItems = selectedByTab[activeTabId] ?? [];

  return (
    <div
      ref={desktopRef}
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        overflow: "hidden",
        padding: maximized ? 0 : "20px 28px",
        backgroundColor: isDark ? "#050b1a" : "#e7eff9",
        backgroundImage: `url(${wallpaperUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        boxSizing: "border-box",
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
        onMaximizeToggle={() => setMaximized((prev) => !prev)}
        onTitleBarPointerDown={onTitleBarPointerDown}
        onTitleBarDoubleClick={() => setMaximized((prev) => !prev)}
        style={
          maximized
            ? undefined
            : {
                width: "100%",
                maxWidth: "1280px",
                height: "100%",
                maxHeight: "800px",
                ...dragStyle,
              }
        }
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
              onSelectionChange={(items) => handleSelectionChange(tab.id, items)}
            />
          </div>
        ))}
      </WinWindowFrame>

      {(lastOpened || activeSelectedItems.length > 0) && (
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
          {lastOpened && (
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
          )}
          {activeSelectedItems.length > 0 && (
            <output
              aria-live="polite"
              data-theme={theme}
              data-material={material}
              className="we-root"
              style={{
                maxWidth: "320px",
                padding: "6px 10px",
                borderRadius: "var(--we-radius-overlay)",
                border: "1px solid var(--we-border-flyout)",
                background: "var(--we-bg-flyout)",
                backdropFilter: "blur(16px)",
                boxShadow: "var(--we-shadow-flyout)",
                fontSize: "12px",
                color: "var(--we-text-secondary)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={activeSelectedItems.map((item) => item.name).join("、")}
            >
              onSelectionChange：{activeSelectedItems.length} 项（
              {activeSelectedItems
                .slice(0, 2)
                .map((item) => item.name)
                .join("、")}
              {activeSelectedItems.length > 2 ? "…" : ""}）
            </output>
          )}
        </div>
      )}
    </div>
  );
}

import { WinButton } from "@win-explorer/ui";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { PerformancePanel } from "./PerformancePanel";
import styles from "./PerformancePanel.module.css";
import type { PerformanceDataset } from "./performanceRecorder";
import { explorerPerformanceRecorder } from "./regionProfiler";

const reopenKey = "win-explorer-devtools-reopen";

function isExplorerRoute() {
  return window.location.hash === "#/explorer";
}

function readDataset(): PerformanceDataset {
  const size = new URLSearchParams(window.location.search).get("perf-items");
  return size === "60" || size === "1000" ? size : "demo";
}

function openDataset(dataset: PerformanceDataset) {
  const url = new URL(window.location.href);
  if (dataset === "demo") url.searchParams.delete("perf-items");
  else url.searchParams.set("perf-items", dataset);
  sessionStorage.setItem(reopenKey, "true");
  window.location.assign(url);
}

function ExplorerDevtools() {
  const [isExplorer, setIsExplorer] = useState(isExplorerRoute);
  const [dataset] = useState(readDataset);
  const [isOpen, setIsOpen] = useState(() => sessionStorage.getItem(reopenKey) === "true");
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    sessionStorage.removeItem(reopenKey);
    function updateRoute() {
      const explorer = isExplorerRoute();
      setIsExplorer(explorer);
      if (!explorer) setIsOpen(false);
    }
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);

  if (!isExplorer) return null;
  if (isOpen) {
    return (
      <PerformancePanel
        theme="win11-light"
        dataset={dataset}
        onDatasetChange={openDataset}
        reactProfiling
        recorder={explorerPerformanceRecorder}
        onClose={() => {
          setIsOpen(false);
          requestAnimationFrame(() => triggerRef.current?.focus());
        }}
      />
    );
  }

  return (
    <div className={`we-root ${styles.trigger}`}>
      <WinButton ref={triggerRef} size="sm" variant="standard" onClick={() => setIsOpen(true)}>
        性能监控
      </WinButton>
    </div>
  );
}

const host = document.createElement("div");
host.id = "win-explorer-devtools";
document.body.append(host);
const root = createRoot(host);
root.render(<ExplorerDevtools />);
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    root.unmount();
    host.remove();
  });
}

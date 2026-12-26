import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// FileExplorer 的样式会自动带上 @win-explorer/ui 的主题变量与 Win11 控件样式。
// 对比页、测量页还直接用了 @win-explorer/ui/shadcn 的 Switch、NativeSelect、Table，需要另外引入 shadcn.css。
import "@win-explorer/file-explorer/styles.css";
import "@win-explorer/luban-explorer/styles.css";
import "@win-explorer/ui/shadcn.css";
import { App } from "./App";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

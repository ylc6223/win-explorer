import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// 只需引入 FileExplorer 一份样式：它会自动带上 @win-explorer/ui 的主题变量与基础控件样式，
// Playground 中直接使用的 ui 组件（如对比页的 Switch、NativeSelect）同样由这份样式覆盖。
import "@win-explorer/file-explorer/styles.css";
import { App } from "./App";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

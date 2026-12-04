import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@win-explorer/ui/styles.css";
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

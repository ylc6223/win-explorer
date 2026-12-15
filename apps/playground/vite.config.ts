import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { explorerDevtools } from "./devtools/vitePlugin";

export default defineConfig(({ command, isPreview, mode }) => ({
  plugins: [
    (command === "serve" && !isPreview) || mode === "profiling" ? explorerDevtools() : null,
    react(),
  ],
  ...(mode === "profiling" && {
    resolve: { alias: { "react-dom/client": "react-dom/profiling" } },
    build: { outDir: "dist/profiling" },
  }),
  server: {
    host: true,
    port: 5178,
  },
  preview: {
    host: true,
    port: 5178,
  },
}));

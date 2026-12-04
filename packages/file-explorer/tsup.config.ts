import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.tsx"],
  format: ["esm"],
  dts: true,
  clean: true,
  publicDir: "src/styles",
  sourcemap: true,
  external: ["react", "react-dom"],
});

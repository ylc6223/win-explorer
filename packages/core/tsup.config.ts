import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/memory.ts"],
  format: ["esm"],
  dts: true,
  splitting: true,
  clean: true,
  sourcemap: true,
});

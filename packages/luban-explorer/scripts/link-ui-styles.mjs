/**
 * 在编译好的 dist/explorer.css 顶部插入对 @win-explorer/ui/luban.css 基础样式的引用。
 *
 * 这样业务方接入 <LubanFileExplorer /> 时只需引入一行：
 *   import "@win-explorer/luban-explorer/styles.css";
 * 由宿主的打包工具解析这条 @import，自动带上 .le-root 主题变量与 LUBAN 基础控件样式，
 * 且不会把 ui 样式重复复制进本包产物。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const UI_STYLES_IMPORT = '@import "@win-explorer/ui/luban.css";';
const target = join(dirname(fileURLToPath(import.meta.url)), "../dist/explorer.css");

const css = readFileSync(target, "utf8");
if (!css.startsWith(UI_STYLES_IMPORT)) {
  writeFileSync(target, `${UI_STYLES_IMPORT}\n${css}`);
}

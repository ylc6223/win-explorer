/**
 * 在编译好的 dist/explorer.css 顶部插入对 @win-explorer/ui 基础样式的引用。
 *
 * 这样业务方接入 <FileExplorer /> 时只需引入一行：
 *   import "@win-explorer/file-explorer/styles.css";
 * 由宿主的打包工具（Vite / webpack / Next.js 等）解析这条 @import，
 * 自动带上 .we-root 主题变量与 Win11 基础控件样式，且不会把 ui 样式复制进本包产物。
 *
 * 必须在 Tailwind CLI 编译之后执行：CLI 会尝试内联 @import，
 * 而 ui 的 dist 产物在本包编译时不一定可用，因此放在构建最后一步追加。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const UI_STYLES_IMPORT = '@import "@win-explorer/ui/styles.css";';
const target = join(dirname(fileURLToPath(import.meta.url)), "../dist/explorer.css");

const css = readFileSync(target, "utf8");
if (!css.startsWith(UI_STYLES_IMPORT)) {
  // @import 必须位于样式表最前面（Tailwind 产物开头是 @layer 块，不能放在它后面）
  writeFileSync(target, `${UI_STYLES_IMPORT}\n${css}`);
}

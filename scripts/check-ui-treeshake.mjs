/**
 * 按需裁剪（Tree-shaking）实测脚本：
 * 模拟业务方只导入少量 @win-explorer/ui 组件，用 esbuild 打包后检查产物里实际混进了哪些第三方包。
 * 用法：先执行 pnpm build，再执行 node scripts/check-ui-treeshake.mjs
 * 只导入 Win11 封装组件时，若产物中出现下列重型依赖，脚本以非零状态码退出。
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// esbuild 是根目录开发依赖 tsup 自带的依赖，通过 tsup 解析即可，无需额外安装
const requireFromRoot = createRequire(join(root, "package.json"));
const requireFromTsup = createRequire(requireFromRoot.resolve("tsup/package.json"));
const { build } = requireFromTsup("esbuild");

/** 只用 Win11 封装组件时，绝不应该出现在产物里的重型依赖 */
const FORBIDDEN = [
  "recharts",
  "next-themes",
  "sonner",
  "vaul",
  "cmdk",
  "input-otp",
  "react-day-picker",
  "embla-carousel-react",
  "@base-ui/react",
  "react-hook-form",
  "react-resizable-panels",
  "date-fns",
  "zod",
];

const CASES = [
  {
    name: "只导入 WinButton",
    code: `import { WinButton } from "@win-explorer/ui"; console.log(WinButton);`,
  },
  {
    name: "只导入 FileExplorer",
    code: `import { FileExplorer } from "@win-explorer/file-explorer"; console.log(FileExplorer);`,
  },
];

function packageOf(inputPath) {
  const marker = "node_modules/";
  const index = inputPath.lastIndexOf(marker);
  if (index === -1) return null;
  const rest = inputPath.slice(index + marker.length).split("/");
  return rest[0]?.startsWith("@") ? `${rest[0]}/${rest[1]}` : rest[0];
}

const workDir = mkdtempSync(join(tmpdir(), "we-treeshake-"));
let failed = false;

try {
  for (const testCase of CASES) {
    const entry = join(workDir, "entry.js");
    writeFileSync(entry, testCase.code);
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      minify: true,
      format: "esm",
      platform: "browser",
      metafile: true,
      logLevel: "silent",
      external: ["react", "react-dom", "react/jsx-runtime"],
      // 从 apps/playground 解析，等同于一个真实依赖了两个包的业务项目
      nodePaths: [join(root, "apps/playground/node_modules")],
      loader: { ".css": "empty" },
    });
    const bytes = result.outputFiles[0]?.contents.byteLength ?? 0;
    // metafile.inputs 会列出所有被解析过的文件（含最终被裁掉的），
    // 这里只统计真正写进产物（bytesInOutput > 0）的模块
    const packages = new Set();
    for (const output of Object.values(result.metafile.outputs)) {
      for (const [input, info] of Object.entries(output.inputs)) {
        if (info.bytesInOutput === 0) continue;
        const name = packageOf(input);
        if (name) packages.add(name);
      }
    }
    const leaked = FORBIDDEN.filter((name) => packages.has(name));
    console.log(`\n【${testCase.name}】产物 ${(bytes / 1024).toFixed(1)} KB（已压缩）`);
    console.log(`  打包进来的第三方包：${[...packages].sort().join(", ") || "无"}`);
    if (leaked.length > 0) {
      failed = true;
      console.log(`  ✗ 混入了不该出现的重型依赖：${leaked.join(", ")}`);
    } else {
      console.log("  ✓ 未混入重型依赖");
    }
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);

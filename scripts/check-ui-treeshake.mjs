/**
 * 按需裁剪（Tree-shaking）实测脚本：
 * 模拟业务方只导入少量 @win-explorer/ui（Win11 或 LUBAN）组件，用 esbuild 打包后检查产物里实际混进了哪些第三方包。
 * 用法：先执行 pnpm build，再执行 node scripts/check-ui-treeshake.mjs
 * 只导入 Win11 或 LUBAN 封装组件时，若产物中出现下列重型依赖或白名单外 shadcn 组件，脚本以非零状态码退出。
 * 同时检查 LUBAN 产物未混入 Win11 专属的 `@fluentui/react-icons`。
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// esbuild 是根目录开发依赖 tsup 自带的依赖，通过 tsup 解析即可，无需额外安装
const requireFromRoot = createRequire(join(root, "package.json"));
const requireFromTsup = createRequire(requireFromRoot.resolve("tsup/package.json"));
const { build } = requireFromTsup("esbuild");

/** 只用 Win11 或 LUBAN 封装组件时，绝不应该出现在产物里的重型依赖 */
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

/** Win11 封装层实际组合的 shadcn 基础组件，它们出现在产物里是正常的 */
const WIN11_BASE_COMPONENTS = new Set([
  "breadcrumb",
  "button",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "input",
  "separator",
  "tabs",
]);

/** LUBAN 封装层实际组合的 shadcn 基础组件，它们出现在产物里是正常的 */
const LUBAN_BASE_COMPONENTS = new Set([
  "button",
  "checkbox",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "input",
  "popover",
  "switch",
  "tooltip",
]);

/**
 * 产物里来自 `packages/ui` 的 shadcn 组件（按源码文件判断）。
 * 产物由 ui 的 dist 打包而来，组件代码会被 tsup 合进共享 chunk，所以靠 sourcemap 里的源文件名识别。
 */
function shadcnComponentsIn(outputs, allowedBaseComponents) {
  const found = new Set();
  for (const output of Object.values(outputs)) {
    for (const [input, info] of Object.entries(output.inputs)) {
      if (info.bytesInOutput === 0 || !input.includes("packages/ui/dist/")) continue;
      const map = JSON.parse(readFileSync(join(root, `${input}.map`), "utf8"));
      for (const source of map.sources) {
        const match = source.match(/components\/ui\/([a-z-]+)\.tsx$/);
        if (match && !allowedBaseComponents.has(match[1])) found.add(match[1]);
      }
    }
  }
  return found;
}

const CASES = [
  {
    name: "只导入 WinButton",
    code: `import { WinButton } from "@win-explorer/ui"; console.log(WinButton);`,
    allowedBaseComponents: WIN11_BASE_COMPONENTS,
    extraForbidden: [],
  },
  {
    name: "导入全部 Win11 封装组件",
    code: `import * as ui from "@win-explorer/ui"; console.log(ui);`,
    allowedBaseComponents: WIN11_BASE_COMPONENTS,
    extraForbidden: [],
  },
  {
    name: "只导入 FileExplorer",
    code: `import { FileExplorer } from "@win-explorer/file-explorer"; console.log(FileExplorer);`,
    allowedBaseComponents: WIN11_BASE_COMPONENTS,
    extraForbidden: [],
  },
  {
    name: "只导入 LubanButton",
    code: `import { LubanButton } from "@win-explorer/ui/luban"; console.log(LubanButton);`,
    allowedBaseComponents: LUBAN_BASE_COMPONENTS,
    extraForbidden: ["@fluentui/react-icons"],
  },
  {
    name: "导入全部 LUBAN 封装组件",
    code: `import * as ui from "@win-explorer/ui/luban"; console.log(ui);`,
    allowedBaseComponents: LUBAN_BASE_COMPONENTS,
    extraForbidden: ["@fluentui/react-icons"],
  },
  {
    name: "只导入 LubanFileExplorer",
    code: `import { LubanFileExplorer } from "@win-explorer/luban-explorer"; console.log(LubanFileExplorer);`,
    allowedBaseComponents: LUBAN_BASE_COMPONENTS,
    extraForbidden: ["@fluentui/react-icons"],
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
      // 从 apps/playground 解析，等同于一个真实依赖了这些包的业务项目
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
    const forbidden = [...FORBIDDEN, ...testCase.extraForbidden];
    const leaked = forbidden.filter((name) => packages.has(name));
    const shadcnLeaked = shadcnComponentsIn(
      result.metafile.outputs,
      testCase.allowedBaseComponents
    );
    console.log(`\n【${testCase.name}】产物 ${(bytes / 1024).toFixed(1)} KB（已压缩）`);
    console.log(`  打包进来的第三方包：${[...packages].sort().join(", ") || "无"}`);
    if (leaked.length > 0) {
      failed = true;
      console.log(`  ✗ 混入了不该出现的重型依赖或跨风格依赖：${leaked.join(", ")}`);
    } else {
      console.log("  ✓ 未混入不该出现的依赖");
    }
    if (shadcnLeaked.size > 0) {
      failed = true;
      console.log(
        `  ✗ 混入了白名单外的 @win-explorer/ui/shadcn 组件：${[...shadcnLeaked].join(", ")}`
      );
    } else {
      console.log("  ✓ 未混入白名单外的 shadcn 组件");
    }
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);

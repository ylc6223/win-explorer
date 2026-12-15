import { fileURLToPath } from "node:url";
import ts from "typescript";
import { type Plugin, normalizePath } from "vite";

const explorerEntry = normalizePath(
  fileURLToPath(new URL("../../../packages/file-explorer/src/index.tsx", import.meta.url))
);
const layoutSource = normalizePath(
  fileURLToPath(
    new URL("../../../packages/file-explorer/src/components/ExplorerLayout.tsx", import.meta.url)
  )
);
const profilerId = "virtual:win-explorer-region-profiler";
const profilerSource = normalizePath(
  fileURLToPath(new URL("./regionProfiler.tsx", import.meta.url))
);

const regions = new Map([
  ["NavigationBar", "navigation"],
  ["CommandBar", "commands"],
  ["SidebarNav", "sidebar"],
  ["ExplorerContent", "content"],
  ["StatusBar", "status"],
]);

export function explorerDevtools(): Plugin {
  return {
    name: "win-explorer-devtools",
    enforce: "pre",
    config() {
      return {
        resolve: {
          alias: [{ find: /^@win-explorer\/file-explorer$/, replacement: explorerEntry }],
          dedupe: ["react", "react-dom"],
        },
      };
    },
    resolveId(id) {
      if (id === profilerId) return profilerSource;
    },
    transformIndexHtml: {
      order: "pre",
      handler() {
        return [
          {
            tag: "script",
            attrs: { type: "module", src: "/devtools/entry.tsx" },
            injectTo: "body",
          },
        ];
      },
    },
    transform(code, id) {
      if (normalizePath(id.split("?")[0] ?? "") !== layoutSource) return;

      const source = ts.createSourceFile(
        id,
        code,
        ts.ScriptTarget.Latest,
        false,
        ts.ScriptKind.TSX
      );
      const edits: { start: number; end: number; region: string }[] = [];
      function visit(node: ts.Node) {
        if (ts.isJsxSelfClosingElement(node) && ts.isIdentifier(node.tagName)) {
          const region = regions.get(node.tagName.text);
          if (region) edits.push({ start: node.getStart(source), end: node.end, region });
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
      if (
        edits.length !== regions.size ||
        new Set(edits.map(({ region }) => region)).size !== regions.size
      ) {
        this.error("性能插件无法识别 ExplorerLayout 的五个区域，请核对区域挂点");
      }

      let instrumented = code;
      for (const { start, end, region } of edits.reverse()) {
        instrumented = `${instrumented.slice(0, start)}<ExplorerRegionProfiler region="${region}">${instrumented.slice(start, end)}</ExplorerRegionProfiler>${instrumented.slice(end)}`;
      }

      return {
        code: `import { ExplorerRegionProfiler } from "${profilerId}"; ${instrumented}`,
        map: null,
      };
    },
  };
}

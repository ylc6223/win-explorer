import { cleanup, render } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it } from "vitest";
import {
  type LubanExplorerAdapter,
  LubanFileExplorer,
  type LubanFileExplorerProps,
  type LubanFileMeta,
} from "../src";

afterEach(cleanup);

describe("LubanFileExplorer 骨架与协议类型", () => {
  it("渲染 .le-root 作用域与布局模式属性，协议类型可完整装配", () => {
    const adapter = new MemoryAdapter();
    const meta: LubanFileMeta = {
      hidden: false,
      tagIds: ["urgent"],
      resolution: "1920 × 1080",
      previewDetails: [{ label: "格式", value: "LDB" }],
    };
    const lubanAdapter: LubanExplorerAdapter = {
      drives: {
        list: async () => [
          { id: "w", label: "public", rootPath: "/", usedBytes: 100, totalBytes: 1000 },
        ],
      },
      tags: {
        list: async () => [
          { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
        ],
      },
    };
    const props: LubanFileExplorerProps = {
      adapter,
      lubanAdapter,
      title: "文件管理",
      layoutMode: "embedded",
      defaultViewMode: "details",
    };

    expect(meta.tagIds).toEqual(["urgent"]);
    const { container } = render(<LubanFileExplorer {...props} />);
    const root = container.firstElementChild;
    expect(root?.classList.contains("le-root")).toBe(true);
    expect(root?.getAttribute("data-theme")).toBe("luban-light");
    expect(root?.getAttribute("data-layout-mode")).toBe("embedded");
  });
});

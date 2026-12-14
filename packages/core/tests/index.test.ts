import { describe, expect, it } from "vitest";
import * as coreMain from "../src/index.js";
import { CORE_VERSION, FinderError, createFinderStore, selectChildren } from "../src/index.js";
import { MemoryAdapter } from "../src/memory.js";

describe("@win-explorer/core 集成校验", () => {
  it("应正确导出核心版本号且主入口不包含内存适配器", () => {
    expect(CORE_VERSION).toBe("0.0.1");
    expect("MemoryAdapter" in coreMain).toBe(false);
    expect("VirtualFS" in coreMain).toBe(false);
  });

  it("MemoryAdapter 接收自定义 seed 后应正确驱动 Zustand Store", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        文档: {
          "产品规划.pdf": "%PDF-1.4",
          "评审纪要.docx": "纪要内容",
        },
        图片: {
          "壁纸.png": "PNG",
        },
      },
    });
    const store = createFinderStore({ adapter });

    await store.getState().navigate("/");
    const rootItems = selectChildren(store.getState(), "/");
    const rootNames = rootItems.map((item) => item.name).sort();
    expect(rootNames).toEqual(["图片", "文档"]);

    await store.getState().navigate("/文档");
    const docNames = selectChildren(store.getState(), "/文档").map((item) => item.name);
    expect(docNames).toContain("产品规划.pdf");
    expect(docNames).toContain("评审纪要.docx");
  });

  it("MemoryAdapter 的 failRate=1 时应抛出模拟错误", async () => {
    const adapter = new MemoryAdapter({ seed: { "a.txt": "hello" }, failRate: 1 });
    await expect(adapter.list("/")).rejects.toBeInstanceOf(FinderError);
  });
});

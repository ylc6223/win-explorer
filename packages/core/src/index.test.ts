import { describe, expect, it } from "vitest";
import {
  CORE_VERSION,
  FinderError,
  createFinderStore,
  createWin11DemoAdapter,
  selectChildren,
} from "./index.js";

describe("@win-explorer/core 集成校验", () => {
  it("应正确导出核心版本号", () => {
    expect(CORE_VERSION).toBe("0.1.0");
  });

  it("createWin11DemoAdapter 应预置中文演示目录并可驱动 Zustand Store", async () => {
    const adapter = createWin11DemoAdapter();
    const store = createFinderStore({ adapter });

    await store.getState().navigate("/");
    const rootItems = selectChildren(store.getState(), "/");
    const rootNames = rootItems.map((item) => item.name).sort();
    expect(rootNames).toEqual(["下载", "图片", "文档", "项目资料"]);

    await store.getState().navigate("/文档");
    const docNames = selectChildren(store.getState(), "/文档").map((item) => item.name);
    expect(docNames).toContain("2026年度产品规划.pdf");
    expect(docNames).toContain("架构评审纪要.docx");
  });

  it("MemoryAdapter 的 failRate=1 时应抛出模拟错误", async () => {
    const adapter = createWin11DemoAdapter({ failRate: 1 });
    await expect(adapter.list("/")).rejects.toBeInstanceOf(FinderError);
  });
});

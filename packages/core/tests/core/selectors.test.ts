import { describe, expect, it } from "vitest";

import { MemoryAdapter } from "../../src/adapters/memory/memoryAdapter.js";
import {
  compareItems,
  selectBreadcrumbs,
  selectCanGoUp,
  selectChildren,
  selectIsCut,
  selectIsPending,
  selectSelectedItems,
  selectSelectionSummary,
  sortItems,
} from "../../src/core/selectors.js";
import { createFinderStore } from "../../src/core/store/createFinderStore.js";
import { dir, file } from "../helpers/controlledAdapter.js";

const flush = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

describe("compareItems / sortItems", () => {
  const items = [
    file("/b.txt", { size: 20, modifiedAt: 2 }),
    dir("/z"),
    file("/a.txt", { size: 10, modifiedAt: 3 }),
    file("/c.TXT", { size: 5, modifiedAt: 1, mimeType: "text/plain" }),
  ];
  const names = (sorted: typeof items) => sorted.map((i) => i.name);

  it("sorts by name, case-insensitively, folders first", () => {
    expect(names(sortItems(items, { column: "name", direction: "ascending" }, true))).toEqual([
      "z",
      "a.txt",
      "b.txt",
      "c.TXT",
    ]);
    expect(names(sortItems(items, { column: "name", direction: "descending" }, false))).toEqual([
      "z",
      "c.TXT",
      "b.txt",
      "a.txt",
    ]);
  });

  it("sorts by size, date and kind with name as tie-breaker", () => {
    expect(names(sortItems(items, { column: "size", direction: "ascending" }, false))).toEqual([
      "z",
      "c.TXT",
      "a.txt",
      "b.txt",
    ]);
    expect(
      names(sortItems(items, { column: "modifiedAt", direction: "descending" }, false))
    ).toEqual(["a.txt", "b.txt", "c.TXT", "z"]);
    expect(
      compareItems(dir("/d"), file("/f"), { column: "kind", direction: "ascending" }, false)
    ).toBeLessThan(0);
  });

  it("同一显示类型按名称排序，兼容大小写和同义后缀", () => {
    const images = [file("/z.jpeg"), file("/a.JPG"), file("/m.png")];
    expect(names(sortItems(images, { column: "kind", direction: "ascending" }, true))).toEqual([
      "a.JPG",
      "z.jpeg",
      "m.png",
    ]);
  });
});

describe("selectBreadcrumbs", () => {
  it("builds crumbs with stable identity per path", () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter(),
      initialPath: "/a/b",
      autoLoad: false,
    });
    const crumbs = selectBreadcrumbs(store.getState());
    expect(crumbs.map((c) => [c.id, c.name, c.isRoot, c.isCurrent])).toEqual([
      ["/", "", true, false],
      ["/a", "a", false, false],
      ["/a/b", "b", false, true],
    ]);
    expect(selectBreadcrumbs(store.getState())).toBe(crumbs);
    expect(selectCanGoUp(store.getState())).toBe(true);
  });

  it("keeps stable identity when multiple stores read different paths alternately", () => {
    const storeA = createFinderStore({
      adapter: new MemoryAdapter(),
      initialPath: "/docs/2026",
      autoLoad: false,
    });
    const storeB = createFinderStore({
      adapter: new MemoryAdapter(),
      initialPath: "/pictures/wallpapers",
      autoLoad: false,
    });

    const crumbsA1 = selectBreadcrumbs(storeA.getState());
    const crumbsB1 = selectBreadcrumbs(storeB.getState());
    const crumbsA2 = selectBreadcrumbs(storeA.getState());
    const crumbsB2 = selectBreadcrumbs(storeB.getState());

    expect(crumbsA2).toBe(crumbsA1);
    expect(crumbsB2).toBe(crumbsB1);
  });
});

describe("cache-backed selectors", () => {
  it("selectChildren and selectSelectedItems are referentially stable", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({
        seed: { docs: { "a.md": "" }, "b.txt": "" },
      }),
    });
    await flush();
    const children = selectChildren(store.getState(), "/");
    expect(children.map((i) => i.name).sort()).toEqual(["b.txt", "docs"]);
    expect(selectChildren(store.getState(), "/")).toBe(children);
    expect(selectChildren(store.getState(), "/missing")).toEqual([]);

    store.getState().setSelection(["/b.txt", "/ghost"]);
    const selected = selectSelectedItems(store.getState());
    expect(selected.map((i) => i.path)).toEqual(["/b.txt"]);
    expect(selectSelectedItems(store.getState())).toBe(selected);
    expect(selectIsPending(store.getState(), "/b.txt")).toBe(false);
  });

  it("selectIsCut 只在剪切模式、同一个位置下对剪贴板里的路径返回 true", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({ seed: { "a.txt": "", "b.txt": "" } }),
    });
    await flush();
    const state = () => store.getState();

    expect(selectIsCut(state(), "/a.txt")).toBe(false);
    state().copyToClipboard(["/a.txt"]);
    expect(selectIsCut(state(), "/a.txt")).toBe(false);

    state().cutToClipboard(["/a.txt"]);
    expect(selectIsCut(state(), "/a.txt")).toBe(true);
    expect(selectIsCut(state(), "/b.txt")).toBe(false);

    state().cutToClipboard(["/b.txt"]);
    expect(selectIsCut(state(), "/a.txt")).toBe(false);
    expect(selectIsCut(state(), "/b.txt")).toBe(true);

    store.setState({ currentLocationId: "other" });
    expect(selectIsCut(state(), "/b.txt")).toBe(false);
  });

  it("selectSelectionSummary 严格按 Windows 11 规则统计选中数量与总大小且引用稳定", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({
        seed: {
          docs: { "inner.txt": "hello" },
          "a.txt": "12345",
          "b.txt": "1234567890",
        },
      }),
    });
    await flush();

    // 未选中
    const empty = selectSelectionSummary(store.getState());
    expect(empty).toEqual({ count: 0, allFiles: false, totalSize: null });
    expect(selectSelectionSummary(store.getState())).toBe(empty);

    // 选中单个文件
    store.getState().selectSingle("/a.txt");
    const oneFile = selectSelectionSummary(store.getState());
    expect(oneFile).toEqual({ count: 1, allFiles: true, totalSize: 5 });
    expect(selectSelectionSummary(store.getState())).toBe(oneFile);

    // 选中多个纯文件
    store.getState().toggleSelection("/b.txt");
    const twoFiles = selectSelectionSummary(store.getState());
    expect(twoFiles).toEqual({ count: 2, allFiles: true, totalSize: 15 });
    expect(selectSelectionSummary(store.getState())).toBe(twoFiles);

    // 混入文件夹后不再显示总大小
    store.getState().toggleSelection("/docs");
    const mixed = selectSelectionSummary(store.getState());
    expect(mixed).toEqual({ count: 3, allFiles: false, totalSize: null });

    // 只选文件夹也不显示总大小
    store.getState().selectSingle("/docs");
    expect(selectSelectionSummary(store.getState())).toEqual({
      count: 1,
      allFiles: false,
      totalSize: null,
    });
  });
});

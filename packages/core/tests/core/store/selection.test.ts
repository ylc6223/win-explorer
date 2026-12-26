import { describe, expect, it } from "vitest";

import { createFinderStore } from "../../../src/core/store/createFinderStore.js";
import {
  createControlledAdapter,
  dir,
  file,
  flush,
  listing,
} from "../../helpers/controlledAdapter.js";

async function setupWithItems(
  items = [dir("/a-dir"), file("/b.txt"), file("/c.txt"), file("/d.txt"), file("/.hidden")]
) {
  const controlled = createControlledAdapter();
  const store = createFinderStore({ adapter: controlled.adapter });
  controlled.resolveNext("list", listing(...items));
  await flush();
  return {
    c: controlled,
    store,
    state: () => store.getState(),
  };
}

describe("selection & focus state machine", () => {
  it("selectSingle 设置单选并同步 anchorPath 与 focusedPath", async () => {
    const t = await setupWithItems();
    t.store.getState().selectSingle("/b.txt");
    expect([...t.state().selectedPaths]).toEqual(["/b.txt"]);
    expect(t.state().anchorPath).toBe("/b.txt");
    expect(t.state().focusedPath).toBe("/b.txt");

    t.store.getState().selectSingle("/d.txt");
    expect([...t.state().selectedPaths]).toEqual(["/d.txt"]);
    expect(t.state().anchorPath).toBe("/d.txt");
    expect(t.state().focusedPath).toBe("/d.txt");
  });

  it("toggleSelection 支持加选与取消选中，取消最后一项后仍保留焦点", async () => {
    const t = await setupWithItems();
    t.store.getState().selectSingle("/b.txt");
    t.store.getState().toggleSelection("/d.txt");
    expect([...t.state().selectedPaths].sort()).toEqual(["/b.txt", "/d.txt"]);
    expect(t.state().anchorPath).toBe("/d.txt");
    expect(t.state().focusedPath).toBe("/d.txt");

    t.store.getState().toggleSelection("/b.txt");
    expect([...t.state().selectedPaths]).toEqual(["/d.txt"]);
    expect(t.state().anchorPath).toBe("/b.txt");
    expect(t.state().focusedPath).toBe("/b.txt");

    t.store.getState().toggleSelection("/d.txt");
    expect(t.state().selectedPaths.size).toBe(0);
    expect(t.state().focusedPath).toBe("/d.txt");
  });

  it("selectRange 按当前可见排序顺序连续选择，并保持锚点不变以支持扩展与收缩", async () => {
    const t = await setupWithItems();
    // 默认排序：["/a-dir", "/b.txt", "/c.txt", "/d.txt"]
    t.store.getState().selectSingle("/b.txt");
    t.store.getState().selectRange("/d.txt");
    expect([...t.state().selectedPaths].sort()).toEqual(["/b.txt", "/c.txt", "/d.txt"]);
    expect(t.state().anchorPath).toBe("/b.txt");
    expect(t.state().focusedPath).toBe("/d.txt");

    // 以同一锚点向上反向收缩到 /a-dir
    t.store.getState().selectRange("/a-dir");
    expect([...t.state().selectedPaths].sort()).toEqual(["/a-dir", "/b.txt"]);
    expect(t.state().anchorPath).toBe("/b.txt");
    expect(t.state().focusedPath).toBe("/a-dir");

    // 切换排序为名称降序（foldersFirst=true -> ["/a-dir", "/d.txt", "/c.txt", "/b.txt"]）
    t.store.getState().setSort({ column: "name", direction: "descending" });
    t.store.getState().selectSingle("/d.txt");
    t.store.getState().selectRange("/b.txt");
    expect([...t.state().selectedPaths].sort()).toEqual(["/b.txt", "/c.txt", "/d.txt"]);
    expect(t.state().focusedPath).toBe("/b.txt");
  });

  it("selectRange(additive: true) 对应 Ctrl+Shift，保留原选中并追加新区间", async () => {
    const t = await setupWithItems();
    t.store.getState().selectSingle("/a-dir");
    t.store.getState().toggleSelection("/c.txt");
    // 此时选中 [/a-dir, /c.txt]，锚点在 /c.txt
    t.store.getState().selectRange("/d.txt", { additive: true });
    expect([...t.state().selectedPaths].sort()).toEqual(["/a-dir", "/c.txt", "/d.txt"]);
    expect(t.state().anchorPath).toBe("/c.txt");
    expect(t.state().focusedPath).toBe("/d.txt");
  });

  it("selectRange 在没有锚点时回退到 focusedPath 或目标自身", async () => {
    const t = await setupWithItems();
    t.store.getState().setFocusedPath("/b.txt");
    t.store.getState().selectRange("/c.txt");
    expect([...t.state().selectedPaths].sort()).toEqual(["/b.txt", "/c.txt"]);
    expect(t.state().anchorPath).toBe("/b.txt");
    expect(t.state().focusedPath).toBe("/c.txt");

    t.store.getState().clearSelection();
    t.store.getState().selectRange("/d.txt");
    expect([...t.state().selectedPaths]).toEqual(["/d.txt"]);
    expect(t.state().anchorPath).toBe("/d.txt");
    expect(t.state().focusedPath).toBe("/d.txt");
  });

  it("setFocusedPath 只移动焦点，不改动选中集合与锚点", async () => {
    const t = await setupWithItems();
    t.store.getState().selectSingle("/a-dir");
    t.store.getState().setFocusedPath("/c.txt");
    expect([...t.state().selectedPaths]).toEqual(["/a-dir"]);
    expect(t.state().anchorPath).toBe("/a-dir");
    expect(t.state().focusedPath).toBe("/c.txt");
  });

  it("clearSelection 默认清空焦点，传 preserveFocus 时保留焦点", async () => {
    const t = await setupWithItems();
    t.store.getState().selectSingle("/b.txt");
    t.store.getState().clearSelection({ preserveFocus: true });
    expect(t.state().selectedPaths.size).toBe(0);
    expect(t.state().anchorPath).toBeNull();
    expect(t.state().focusedPath).toBe("/b.txt");

    t.store.getState().clearSelection();
    expect(t.state().focusedPath).toBeNull();
  });

  it("selectAll 仅选中可见项，并保留有效焦点或回退到首项", async () => {
    const t = await setupWithItems();
    t.store.getState().selectAll();
    expect([...t.state().selectedPaths].sort()).toEqual(["/a-dir", "/b.txt", "/c.txt", "/d.txt"]);
    expect(t.state().anchorPath).toBe("/a-dir");
    expect(t.state().focusedPath).toBe("/a-dir");

    t.store.getState().selectSingle("/c.txt");
    t.store.getState().selectAll();
    expect(t.state().focusedPath).toBe("/c.txt");
    expect(t.state().anchorPath).toBe("/c.txt");
  });

  it("切换目录、刷新消失、重命名与删除时保持 anchorPath 与 focusedPath 一致", async () => {
    const t = await setupWithItems();
    t.store.getState().selectSingle("/b.txt");

    // 重命名时同步重映射
    const rename = t.store.getState().rename("/b.txt", "b2.txt");
    t.c.resolveNext("move", file("/b2.txt"));
    await rename;
    expect(t.state().anchorPath).toBe("/b2.txt");
    expect(t.state().focusedPath).toBe("/b2.txt");
    // 消费 rename 触发的目录重新拉取
    t.c.resolveNext("list", listing(dir("/a-dir"), file("/b2.txt"), file("/c.txt")));
    await flush();

    // 刷新后文件消失时自动清空失效路径
    const refresh = t.store.getState().refresh();
    t.c.resolveNext("list", listing(dir("/a-dir"), file("/c.txt")));
    await refresh;
    expect(t.state().anchorPath).toBeNull();
    expect(t.state().focusedPath).toBeNull();

    // 删除时自动清空
    t.store.getState().selectSingle("/c.txt");
    const del = t.store.getState().deleteItems(["/c.txt"]);
    t.c.resolveNext("delete");
    await del;
    expect(t.state().anchorPath).toBeNull();
    expect(t.state().focusedPath).toBeNull();
    t.c.resolveNext("list", listing(dir("/a-dir")));
    await flush();

    // 切换目录时清空
    t.store.getState().selectSingle("/a-dir");
    const nav = t.store.getState().navigate("/a-dir");
    t.c.resolveNext("list", listing());
    await nav;
    expect(t.state().selectedPaths.size).toBe(0);
    expect(t.state().anchorPath).toBeNull();
    expect(t.state().focusedPath).toBeNull();
  });
});

describe("selectionMode", () => {
  async function setupMode(selectionMode: "single" | "none") {
    const controlled = createControlledAdapter();
    const store = createFinderStore({ adapter: controlled.adapter, selectionMode });
    controlled.resolveNext("list", listing(file("/b.txt"), file("/c.txt"), file("/d.txt")));
    await flush();
    return store;
  }

  it("single 模式下加选、连选、批量设置都只保留一项，全选无效", async () => {
    const store = await setupMode("single");
    const s = () => store.getState();
    s().selectSingle("/b.txt");
    s().toggleSelection("/c.txt");
    expect([...s().selectedPaths]).toEqual(["/c.txt"]);
    s().selectRange("/d.txt");
    expect([...s().selectedPaths]).toEqual(["/d.txt"]);
    s().setSelection(["/b.txt", "/c.txt"], { focusedPath: "/c.txt" });
    expect([...s().selectedPaths]).toEqual(["/c.txt"]);
    s().selectAll();
    expect([...s().selectedPaths]).toEqual(["/c.txt"]);
    s().toggleSelection("/c.txt");
    expect(s().selectedPaths.size).toBe(0);
  });

  it("none 模式下选区始终为空，只移动焦点", async () => {
    const store = await setupMode("none");
    const s = () => store.getState();
    s().selectSingle("/b.txt");
    s().selectRange("/d.txt");
    s().selectAll();
    expect(s().selectedPaths.size).toBe(0);
    expect(s().focusedPath).toBe("/d.txt");
  });
});

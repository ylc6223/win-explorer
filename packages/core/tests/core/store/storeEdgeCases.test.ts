import { describe, expect, it, vi } from "vitest";

import { MemoryAdapter } from "../../../src/adapters/memory/memoryAdapter.js";
import { FinderError } from "../../../src/core/errors.js";
import { createVisibleItemsSelector, selectChildren } from "../../../src/core/selectors.js";
import { createFinderStore } from "../../../src/core/store/createFinderStore.js";
import {
  createControlledAdapter,
  dir,
  file,
  flush,
  listing,
} from "../../helpers/controlledAdapter.js";

describe("store edge cases", () => {
  it("requires an adapter or locations", () => {
    expect(() => createFinderStore({})).toThrow(/requires an adapter/u);
  });

  it("navigate to an unknown location throws synchronously", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter(),
      autoLoad: false,
    });
    expect(() => store.getState().navigate("/", { locationId: "nope" })).toThrow(
      /Unknown location/u
    );
  });

  it("hidden files and folder ordering follow the view options", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({
        seed: { ".hidden": "", b: {}, "a.txt": "" },
      }),
      foldersFirst: false,
      isHidden: (item) => item.name.startsWith("."),
    });
    await flush();
    const visible = createVisibleItemsSelector();
    expect(visible(store.getState()).map((i) => i.name)).toEqual(["a.txt", "b"]);
    store.getState().setFoldersFirst(true);
    expect(visible(store.getState()).map((i) => i.name)).toEqual(["b", "a.txt"]);
    store.getState().setShowHidden(true);
    expect(visible(store.getState()).map((i) => i.name)).toEqual(["b", ".hidden", "a.txt"]);
  });

  it("rejects unsupported readFile/upload and cross-location paste", async () => {
    const a = createControlledAdapter({ methods: ["list"] });
    const b = createControlledAdapter();
    const store = createFinderStore({
      locations: [
        { id: "a", name: "A", adapter: a.adapter },
        { id: "b", name: "B", adapter: b.adapter },
      ],
    });
    a.resolveNext("list", listing(file("/x.txt")));
    await flush();
    await expect(store.getState().readFile("/x.txt")).rejects.toSatisfy((e) =>
      FinderError.is(e, "unsupported")
    );
    await expect(store.getState().upload([new File(["a"], "a.txt")])).rejects.toSatisfy((e) =>
      FinderError.is(e, "unsupported")
    );
    store.getState().copyToClipboard(["/x.txt"]);
    const sw = store.getState().setLocation("b");
    b.resolveNext("list", listing());
    await sw;
    await expect(store.getState().paste()).rejects.toSatisfy((e) =>
      FinderError.is(e, "cross_location")
    );
  });

  it("paste with an empty clipboard is a no-op", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter(),
      autoLoad: false,
    });
    await expect(store.getState().paste()).resolves.toEqual({ ok: [], failed: [] });
  });

  it("cut paste retains only failed paths on partial failure", async () => {
    const base = new MemoryAdapter({
      seed: {
        dest: {},
        "ok.txt": "1",
        "fail.txt": "2",
      },
    });
    const store = createFinderStore({
      adapter: {
        list: base.list.bind(base),
        move: async (from, to, opts) => {
          if (from === "/fail.txt") {
            throw new FinderError("permission", "denied", { path: from });
          }
          return base.move(from, to, opts);
        },
      },
    });
    await flush();
    store.getState().cutToClipboard(["/ok.txt", "/fail.txt"]);
    const result = await store.getState().paste("/dest");
    expect(result.ok).toEqual(["/ok.txt"]);
    expect(result.failed.map((f) => f.path)).toEqual(["/fail.txt"]);
    expect(store.getState().clipboard).toEqual({
      mode: "cut",
      locationId: "default",
      paths: ["/fail.txt"],
    });
  });

  it("cut paste does not clear a newer clipboard created while paste is pending", async () => {
    const c = createControlledAdapter();
    const store = createFinderStore({ adapter: c.adapter });
    c.resolveNext("list", listing(dir("/dest"), file("/a.txt"), file("/b.txt")));
    await flush();

    store.getState().cutToClipboard(["/a.txt"]);
    const pendingPaste = store.getState().paste("/dest");

    // 异步移动期间用户新复制了另一个文件
    store.getState().copyToClipboard(["/b.txt"]);

    c.resolveNext("move", file("/dest/a.txt"));
    // 刷新受影响目录的 list
    await flush();
    while (c.pending("list").length > 0) {
      c.resolveNext("list", listing());
    }
    await pendingPaste;

    expect(store.getState().clipboard).toEqual({
      mode: "copy",
      locationId: "default",
      paths: ["/b.txt"],
    });
  });

  it("search errors are surfaced and cleared", async () => {
    vi.useFakeTimers();
    try {
      const onError = vi.fn(() => {});
      const c = createControlledAdapter();
      const store = createFinderStore({
        adapter: c.adapter,
        searchDebounceMs: 5,
        onError,
      });
      c.resolveNext("list", listing(file("/a")));
      await vi.advanceTimersByTimeAsync(0);
      store.getState().setQuery("q");
      await vi.advanceTimersByTimeAsync(5);
      c.rejectNext("search", new FinderError("permission", "no"));
      await vi.advanceTimersByTimeAsync(0);
      expect(store.getState().search.status).toBe("error");
      expect(onError).toHaveBeenCalledTimes(1);
      store.getState().clearSearch();
      expect(store.getState().search.status).toBe("idle");
      store.getState().clearError();
      expect(store.getState().lastError).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("adapter search results outside the current directory become visible", async () => {
    vi.useFakeTimers();
    try {
      const store = createFinderStore({
        adapter: new MemoryAdapter({
          seed: { deep: { inner: { "target.txt": "" } }, "top.txt": "" },
        }),
        searchDebounceMs: 1,
      });
      await vi.advanceTimersByTimeAsync(0);
      store.getState().setQuery("target");
      await vi.advanceTimersByTimeAsync(5);
      const visible = createVisibleItemsSelector();
      expect(visible(store.getState()).map((i) => i.path)).toEqual(["/deep/inner/target.txt"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("setLocations drops a removed current location and switches to the first", async () => {
    const a = createControlledAdapter();
    const b = createControlledAdapter();
    const store = createFinderStore({
      locations: [
        { id: "a", name: "A", adapter: a.adapter },
        { id: "b", name: "B", adapter: b.adapter, rootPath: "/b-root" },
      ],
    });
    a.resolveNext("list", listing());
    await flush();
    const change = store
      .getState()
      .setLocations([{ id: "b", name: "B", adapter: b.adapter, rootPath: "/b-root" }]);
    expect(store.getState().currentLocationId).toBe("b");
    expect(store.getState().currentPath).toBe("/b-root");
    expect(store.getState().cache.a).toBeUndefined();
    b.resolveNext("list", listing(dir("/b-root/x")));
    await change;
    expect(selectChildren(store.getState(), "/b-root").map((i) => i.name)).toEqual(["x"]);
  });

  it("destroy disposes adapters and stops watching", async () => {
    const dispose = vi.fn();
    const adapter = Object.assign(new MemoryAdapter({ seed: { "a.txt": "" } }), { dispose });
    const store = createFinderStore({ adapter });
    await flush();
    store.destroy();
    expect(dispose).toHaveBeenCalledTimes(1);
    await adapter.createFile("/b.txt");
    await flush();
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["a.txt"]);
  });

  it("a reload prunes expanded descendants of vanished directories", async () => {
    const c = createControlledAdapter();
    const store = createFinderStore({ adapter: c.adapter });
    c.resolveNext("list", listing(dir("/a")));
    await flush();
    const expand = store.getState().expand("/a");
    c.resolveNext("list", listing(dir("/a/b")));
    await expand;
    const deeper = store.getState().expand("/a/b");
    c.resolveNext("list", listing());
    await deeper;
    const refresh = store.getState().refresh();
    c.resolveNext("list", listing());
    await refresh;
    expect(store.getState().expandedPaths.size).toBe(0);
    expect(store.getState().cache.default?.entries["/a/b"]).toBeUndefined();
  });

  it("editing state clears when the edited item disappears", async () => {
    const c = createControlledAdapter();
    const store = createFinderStore({ adapter: c.adapter });
    c.resolveNext("list", listing(file("/a.txt")));
    await flush();
    store.getState().startEditing("/a.txt");
    const refresh = store.getState().refresh();
    c.resolveNext("list", listing());
    await refresh;
    expect(store.getState().editingPath).toBeNull();
  });

  it("autoLoad=false 且 autoWatch=false 时构造零副作用，start() 后才开始监听与加载", async () => {
    const listSpy = vi.fn().mockResolvedValue(listing(file("/a.txt")));
    const watchUnsub = vi.fn();
    const watchSpy = vi.fn().mockReturnValue(watchUnsub);
    const store = createFinderStore({
      adapter: { list: listSpy, watch: watchSpy },
      autoLoad: false,
      autoWatch: false,
      disposeAdapter: false,
    });

    expect(listSpy).not.toHaveBeenCalled();
    expect(watchSpy).not.toHaveBeenCalled();

    store.start();
    await flush();
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(watchSpy).toHaveBeenCalledTimes(1);
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["a.txt"]);

    store.destroy();
    expect(watchUnsub).toHaveBeenCalledTimes(1);
  });

  it("disposeAdapter=false 时 destroy() 不会销毁外部适配器，且支持 start -> destroy -> start 重启", async () => {
    const dispose = vi.fn();
    const base = new MemoryAdapter({ seed: { "a.txt": "" } });
    const listSpy = vi.spyOn(base, "list");
    const adapter = Object.assign(base, { dispose });

    const store = createFinderStore({
      adapter,
      autoLoad: false,
      autoWatch: false,
      disposeAdapter: false,
    });

    // 模拟 StrictMode：首次挂载 -> 立刻卸载中止 -> 二次挂载恢复
    store.start();
    store.destroy();
    expect(dispose).not.toHaveBeenCalled();

    store.start();
    await flush();
    expect(listSpy).toHaveBeenCalled();
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["a.txt"]);

    // 重启后 watch 监听依然正常工作
    await adapter.createFile("/b.txt");
    await flush();
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["a.txt", "b.txt"]);

    store.destroy();
    expect(dispose).not.toHaveBeenCalled();
  });

  it("A 盘写操作期间切到 B 盘，B 盘 watch 立即刷新且 A 盘完成后目录标脏并在切回时重拉", async () => {
    const a = createControlledAdapter();
    const b = createControlledAdapter();
    const store = createFinderStore({
      locations: [
        { id: "a", name: "A", adapter: a.adapter },
        { id: "b", name: "B", adapter: b.adapter },
      ],
    });
    a.resolveNext("list", listing(file("/a1.txt")));
    await flush();

    // 在 A 盘启动写操作（尚未完成）
    const createOp = store.getState().createFile({ name: "a2.txt" });

    // 中途切到 B 盘并完成初始加载
    const swB = store.getState().setLocation("b");
    b.resolveNext("list", listing(file("/b1.txt")));
    await swB;

    // A 盘仍在写，B 盘收到 watch 变更应立即刷新，不被 A 盘写操作推迟
    b.emitChange("/");
    expect(b.pending("list")).toHaveLength(1);
    b.resolveNext("list", listing(file("/b1.txt"), file("/b2.txt")));
    await flush();
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["b1.txt", "b2.txt"]);

    // A 盘写操作完成：因当前在 B 盘，A 盘根目录应标为 stale，且不干扰 B 盘
    a.resolveNext("createFile", file("/a2.txt"));
    await createOp;
    expect(store.getState().cache.a?.directories["/"]?.stale).toBe(true);
    expect(b.pending("list")).toHaveLength(0);

    // 切回 A 盘时因 stale 为 true 自动重新拉取
    const swA = store.getState().setLocation("a");
    expect(a.pending("list")).toHaveLength(1);
    a.resolveNext("list", listing(file("/a1.txt"), file("/a2.txt")));
    await swA;
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["a1.txt", "a2.txt"]);
  });

  it("批量写操作中途切盘仍锁定原位置适配器，不会错改新盘", async () => {
    const a = createControlledAdapter();
    const b = createControlledAdapter();
    const store = createFinderStore({
      locations: [
        { id: "a", name: "A", adapter: a.adapter },
        { id: "b", name: "B", adapter: b.adapter },
      ],
      concurrency: 1,
    });
    a.resolveNext("list", listing(file("/x.txt"), file("/y.txt")));
    await flush();

    const delOp = store.getState().deleteItems(["/x.txt", "/y.txt"]);
    expect(a.pending("delete")).toHaveLength(1);

    // 删除第一个文件期间切到 B 盘
    const swB = store.getState().setLocation("b");
    b.resolveNext("list", listing(file("/y.txt")));
    await swB;

    // 第一个文件删完后，第二个文件仍应调用 A 盘适配器而非 B 盘
    a.resolveNext("delete", undefined);
    await flush();
    expect(a.pending("delete")).toHaveLength(1);
    expect(b.pending("delete")).toHaveLength(0);

    a.resolveNext("delete", undefined);
    await delOp;
    expect(b.pending("delete")).toHaveLength(0);
    expect(selectChildren(store.getState(), "/").map((i) => i.name)).toEqual(["y.txt"]);
  });

  it("写操作在途期间移除该位置后，操作完成不会回写孤儿缓存", async () => {
    const a = createControlledAdapter();
    const b = createControlledAdapter();
    const store = createFinderStore({
      locations: [
        { id: "a", name: "A", adapter: a.adapter },
        { id: "b", name: "B", adapter: b.adapter },
      ],
    });
    a.resolveNext("list", listing(file("/a1.txt")));
    await flush();

    const createOp = store.getState().createFile({ name: "a2.txt" });

    // 操作尚未完成时移除 A 盘
    const updateLocs = store.getState().setLocations([{ id: "b", name: "B", adapter: b.adapter }]);
    b.resolveNext("list", listing(file("/b1.txt")));
    await updateLocs;
    expect(store.getState().cache.a).toBeUndefined();

    // A 盘操作完成后不应向 cache.a 回写孤儿数据，且 pendingOperations 已清理
    a.resolveNext("createFile", file("/a2.txt"));
    await createOp;
    expect(store.getState().cache.a).toBeUndefined();
    expect(Object.keys(store.getState().pendingOperations)).toHaveLength(0);
  });
});

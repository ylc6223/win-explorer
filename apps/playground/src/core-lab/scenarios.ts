import {
  DEFAULT_CONFIG,
  type FinderStoreApi,
  createFinderStore,
  createVisibleItemsSelector,
  finderActions,
} from "@win-explorer/core";
import { MemoryAdapter, type SeedTree } from "@win-explorer/core/memory";

export const cases = [
  [
    "C01",
    "分页上传",
    "上传同名 b，原文件仍为 OLD，副本内容为 NEW。",
    "operations.ts · upload",
    "一次加载两项",
    "每页只加载一项",
  ],
  [
    "C02",
    "剪贴板隔离",
    "同 ID 换源后粘贴，B 的 /x 必须留在原位。",
    "clipboard.ts · paste",
    "换用不同 ID",
    "同 ID 更换数据源",
  ],
  [
    "C03",
    "新建与选区",
    "根目录创建完成后，保留 /dir/x 的选区和焦点，不进入编辑。",
    "actions/actions.ts · newFile",
    "先完成创建再导航",
    "切换目录后新建才返回",
  ],
  [
    "C04",
    "搜索结果",
    "换源后不能继续展示已完成的旧搜索结果。",
    "navigation.ts · setLocations",
    "换用不同 ID",
    "同 ID 更换数据源",
  ],
  [
    "C05",
    "导航历史",
    "移除 A 后，当前记录仍指向 B，前进可到 C。",
    "navigation.ts · setLocations",
    "保留 A",
    "移除 A",
  ],
] as const;
export type Scenario = (typeof cases)[number];
function files(adapter: MemoryAdapter) {
  return Object.fromEntries(
    adapter.fs
      .toJSON()
      .nodes.map(({ item }) => [
        item.path,
        item.kind === "directory" ? "目录" : adapter.fs.read(item.path),
      ])
  );
}
function snapshot(store: FinderStoreApi, sources: Map<string, MemoryAdapter>) {
  const s = store.getState();
  return {
    disk: Object.fromEntries(Array.from(sources, ([name, a]) => [name, files(a)])),
    cache: Object.keys(s.cache[s.currentLocationId]?.entries ?? {}),
    visible: createVisibleItemsSelector()(s).map((i) => i.path),
    currentLocationId: s.currentLocationId,
    currentPath: s.currentPath,
    selectedPaths: [...s.selectedPaths],
    focusedPath: s.focusedPath,
    editingPath: s.editingPath,
    clipboard: s.clipboard,
    search: s.search,
    history: s.history,
    pending: Object.keys(s.pendingOperations),
  };
}
export interface Frame {
  label: string;
  state: ReturnType<typeof snapshot>;
  pass?: boolean;
  interrupted?: boolean;
}
function searchOld(store: FinderStoreApi) {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error("搜索超时"));
    }, 5000);
    const unsubscribe = store.subscribe((s) => {
      if (s.search.status !== "done" && s.search.status !== "error") return;
      clearTimeout(timeout);
      unsubscribe();
      if (s.search.status === "error") reject(s.search.error);
      else resolve();
    });
    store.getState().setQuery("old");
  });
}

export function experiment(item: Scenario, control = false, delay = 0) {
  const id = item[0];
  const sources = new Map<string, MemoryAdapter>();
  function source(name: string, seed: SeedTree = {}, pageSize?: number) {
    const adapter = new MemoryAdapter({ seed, pageSize });
    sources.set(name, adapter);
    return { id: name, name, adapter };
  }
  const seeds: Record<Scenario[0], SeedTree> = {
    C01: { a: "a", b: "OLD" },
    C02: { x: "A", dir: {} },
    C03: { dir: { x: "x" } },
    C04: { old: "1" },
    C05: {},
  };
  const a = source("A", seeds[id], id === "C01" && !control ? 1 : undefined);
  const locations = id === "C05" ? [a, source("B"), source("C")] : [a];
  const store = createFinderStore({
    locations,
    autoLoad: false,
    autoWatch: false,
    searchDebounceMs: 0,
  });
  const get = store.getState;
  const frame = (label: string, pass?: boolean): Frame => ({
    label,
    state: snapshot(store, sources),
    pass,
  });
  let release: () => void = () => {};
  let fail: () => void = () => {};
  async function* steps(): AsyncGenerator<Frame> {
    try {
      await get().refresh();
      if (get().lastError) throw get().lastError;
      yield frame("加载 A 的根目录");
      switch (id) {
        case "C01": {
          const result = await get().upload([new File(["NEW"], "b")]);
          if (result.failed.length) throw result.failed[0]?.error;
          const entries = files(a.adapter);
          yield frame(
            `上传 NEW → ${result.ok.join(", ")}`,
            entries["/b"] === "OLD" && Object.values(entries).includes("NEW")
          );
          break;
        }
        case "C02": {
          get().cutToClipboard(["/x"]);
          yield frame("剪切 A 的 /x");
          const b = source("B", { x: "B", dir: {} });
          await get().setLocations([{ ...b, id: control ? "B" : "A" }]);
          yield frame(`挂载 B，位置 ID 为 ${get().currentLocationId}`);
          let detail = "执行粘贴到 /dir";
          try {
            const result = await get().paste("/dir");
            if (result.failed.length) throw result.failed[0]?.error;
          } catch (error) {
            if (!(error instanceof Error && "code" in error && error.code === "cross_location"))
              throw error;
            detail += "，跨位置操作被拒绝";
          }
          const entries = files(b.adapter);
          yield frame(
            detail,
            entries["/x"] === "B" && !("/dir/x" in entries) && files(a.adapter)["/x"] === "A"
          );
          break;
        }
        case "C03": {
          await get().loadDirectory("/dir");
          const gate = new Promise<void>((resolve, reject) => {
            release = resolve;
            fail = () => reject(new Error("手动模拟创建失败"));
          });
          const create = a.adapter.createFile.bind(a.adapter);
          a.adapter.createFile = async (path, opts) => {
            await gate;
            if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
            return create(path, opts);
          };
          const pending = Promise.resolve(
            finderActions.newFile.run(store, DEFAULT_CONFIG, {})
          ).then(
            () => null,
            (error) => ({ error })
          );
          yield frame("发起根目录新建，暂缓返回");
          async function finish() {
            release();
            const failure = await pending;
            if (failure) throw failure.error;
          }
          if (control) {
            await finish();
            yield frame("先完成根目录新建");
          }
          await get().navigate("/dir");
          get().selectSingle("/dir/x");
          yield frame("进入 /dir，选中 x");
          if (!control) await finish();
          const s = get();
          yield frame(
            control ? "检查导航后的选区" : "允许新建返回，检查选区",
            s.currentPath === "/dir" &&
              s.selectedPaths.size === 1 &&
              s.selectedPaths.has("/dir/x") &&
              s.focusedPath === "/dir/x" &&
              s.editingPath === null
          );
          break;
        }
        case "C04": {
          await searchOld(store);
          if (!get().search.results?.includes("/old")) throw new Error("初始搜索未命中");
          yield frame("搜索 old，等待命中 /old");
          const b = source("B", { new: "2" });
          await get().setLocations([{ ...b, id: control ? "B" : "A" }]);
          const s = get();
          yield frame(
            "挂载仅含 /new 的 B",
            !s.search.results?.includes("/old") && !!s.cache[s.currentLocationId]?.entries["/new"]
          );
          break;
        }
        case "C05": {
          for (const name of ["B", "C"]) {
            await get().setLocation(name);
            yield frame(`访问 ${name}`);
          }
          await get().goBack();
          yield frame("从 C 后退到 B");
          await get().setLocations(control ? locations : locations.slice(1));
          const { history: h, currentLocationId } = get();
          yield frame(
            control ? "保留 A" : "移除 A",
            currentLocationId === "B" &&
              h.entries[h.index]?.locationId === "B" &&
              h.entries[h.index + 1]?.locationId === "C"
          );
        }
      }
    } catch (error) {
      yield { ...frame("操作中断"), interrupted: true };
      throw error;
    } finally {
      store.destroy();
    }
  }
  const iterator = steps();
  return {
    iterator,
    fail: () => fail(),
    close: () => {
      release();
      return iterator.return(undefined);
    },
  };
}

import { describe, expect, it } from "vitest";

import { actionTargets, finderActions } from "../../src/actions/actions.js";
import { MemoryAdapter } from "../../src/adapters/memory/memoryAdapter.js";
import { DEFAULT_CONFIG } from "../../src/core/config.js";
import type { FinderConfig } from "../../src/core/config.js";
import { createFinderStore } from "../../src/core/store/createFinderStore.js";

const flush = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

async function setup(config: Partial<FinderConfig> = {}) {
  const store = createFinderStore({
    adapter: new MemoryAdapter({
      seed: { docs: { "a.md": "a" }, "notes.txt": "n" },
    }),
  });
  await flush();
  return { store, config: { ...DEFAULT_CONFIG, ...config } };
}

describe("actionTargets", () => {
  it("prefers an unselected context target, otherwise the selection", async () => {
    const { store } = await setup();
    const state = store.getState();
    expect(actionTargets(state, {})).toEqual([]);
    expect(actionTargets(state, { targetPath: "/docs" })).toEqual(["/docs"]);
    state.setSelection(["/notes.txt", "/docs"]);
    expect(actionTargets(store.getState(), { targetPath: "/docs" }).sort()).toEqual([
      "/docs",
      "/notes.txt",
    ]);
    expect(actionTargets(store.getState(), { targetPath: "/other" })).toEqual(["/other"]);
  });
});

describe("finderActions.isEnabled", () => {
  it("reflects history, selection and capabilities", async () => {
    const { store, config } = await setup();
    const s = () => store.getState();
    expect(finderActions.back.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.up.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.rename.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.delete.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.paste.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.newFolder.isEnabled(s(), config, {})).toBe(true);
    expect(finderActions.selectAll.isEnabled(s(), config, {})).toBe(true);

    s().setSelection(["/notes.txt"]);
    expect(finderActions.rename.isEnabled(s(), config, {})).toBe(true);
    expect(finderActions.delete.isEnabled(s(), config, {})).toBe(true);
    expect(finderActions.open.isEnabled(s(), config, {})).toBe(false); // 选中普通文件且未配置 onOpen
    expect(finderActions.open.isEnabled(s(), { ...config, onOpen: () => {} }, {})).toBe(true);

    s().setSelection(["/notes.txt", "/docs"]);
    expect(finderActions.rename.isEnabled(s(), config, {})).toBe(false);

    s().copyToClipboard(["/notes.txt"]);
    expect(finderActions.paste.isEnabled(s(), config, {})).toBe(true);
  });

  it("selectAll is disabled in single selection mode", async () => {
    const { store, config } = await setup({ selectionMode: "single" });
    expect(finderActions.selectAll.isEnabled(store.getState(), config, {})).toBe(false);
  });

  it("respects item-level permissions for rename, delete, cut and paste", async () => {
    const base = new MemoryAdapter({
      seed: {
        docs: { "a.md": "a" },
        "locked.txt": "locked",
      },
    });
    const store = createFinderStore({
      adapter: {
        list: async (path, opts) => {
          const res = await base.list(path, opts);
          return {
            ...res,
            items: res.items.map((item) => {
              if (item.path === "/locked.txt") {
                return { ...item, permissions: { canRename: false, canDelete: false } };
              }
              if (item.path === "/docs") {
                return { ...item, permissions: { canWrite: false } };
              }
              return item;
            }),
          };
        },
        copy: base.copy.bind(base),
        move: base.move.bind(base),
        delete: base.delete.bind(base),
        createDirectory: base.createDirectory.bind(base),
        createFile: base.createFile.bind(base),
      },
    });
    await flush();
    const config = DEFAULT_CONFIG;
    const s = () => store.getState();

    s().setSelection(["/locked.txt"]);
    expect(finderActions.rename.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.delete.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.cut.isEnabled(s(), config, {})).toBe(false);
    expect(finderActions.copy.isEnabled(s(), config, {})).toBe(true);

    s().copyToClipboard(["/locked.txt"]);
    expect(finderActions.paste.isEnabled(s(), config, {})).toBe(true);
    expect(finderActions.paste.isEnabled(s(), config, { targetPath: "/docs" })).toBe(false);
  });
});

describe("paste conflict resolution", () => {
  it("supports replace, skip and rename on cross-directory copy and move", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        "a.txt": "new-content",
        target: { "a.txt": "old-content" },
      },
    });
    const store = createFinderStore({ adapter });
    await flush();
    await store.getState().loadDirectory("/target");

    // 1. skip：目标保持旧内容
    store.getState().copyToClipboard(["/a.txt"]);
    await store.getState().paste("/target", { conflictResolution: "skip" });
    expect(await (await adapter.readFile("/target/a.txt")).text()).toBe("old-content");

    // 2. rename：保留两者并生成副本
    await store.getState().paste("/target", { conflictResolution: "rename" });
    expect(await (await adapter.readFile("/target/a (1).txt")).text()).toBe("new-content");

    // 3. replace：覆盖目标内容
    await store.getState().paste("/target", { conflictResolution: "replace" });
    expect(await (await adapter.readFile("/target/a.txt")).text()).toBe("new-content");

    // 4. move + replace：源被移除且目标更新
    await adapter.writeFile("/a.txt", "moved-content");
    await store.getState().refresh();
    store.getState().cutToClipboard(["/a.txt"]);
    await store.getState().paste("/target", { conflictResolution: "replace" });
    expect(await (await adapter.readFile("/target/a.txt")).text()).toBe("moved-content");
    expect((await adapter.list("/")).items.some((i) => i.path === "/a.txt")).toBe(false);
  });
});

describe("finderActions.run", () => {
  it("open navigates into directories and opens files", async () => {
    const opened: string[] = [];
    const { store, config } = await setup({
      onOpen: (item) => {
        opened.push(item.path);
      },
    });
    await finderActions.open.run(store, config, { targetPath: "/docs" });
    expect(store.getState().currentPath).toBe("/docs");
    await finderActions.up.run(store, config, {});
    expect(store.getState().currentPath).toBe("/");
    await finderActions.open.run(store, config, { targetPath: "/notes.txt" });
    expect(opened).toEqual(["/notes.txt"]);
  });

  it("newFolder and newFile create, select with focus sync and start editing", async () => {
    const { store, config } = await setup();
    store.getState().selectSingle("/notes.txt");

    await finderActions.newFolder.run(store, config, {});
    const afterFolder = store.getState();
    expect(afterFolder.editingPath).toBe("/untitled folder");
    expect([...afterFolder.selectedPaths]).toEqual(["/untitled folder"]);
    expect(afterFolder.focusedPath).toBe("/untitled folder");
    expect(afterFolder.anchorPath).toBe("/untitled folder");

    await finderActions.newFile.run(store, config, {});
    const afterFile = store.getState();
    expect(afterFile.editingPath).toBe("/untitled.txt");
    expect([...afterFile.selectedPaths]).toEqual(["/untitled.txt"]);
    expect(afterFile.focusedPath).toBe("/untitled.txt");
    expect(afterFile.anchorPath).toBe("/untitled.txt");
  });

  it("loadMore follows the listing cursor", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({
        seed: { "a.txt": "", "b.txt": "", "c.txt": "" },
        pageSize: 2,
      }),
    });
    await flush();
    const config = DEFAULT_CONFIG;
    expect(finderActions.loadMore.isEnabled(store.getState(), config, {})).toBe(true);
    await finderActions.loadMore.run(store, config, {});
    await flush();
    expect(finderActions.loadMore.isEnabled(store.getState(), config, {})).toBe(false);
    expect(store.getState().cache.default?.directories["/"]?.paths).toHaveLength(3);
  });

  it("paste into a directory target", async () => {
    const { store, config } = await setup();
    store.getState().copyToClipboard(["/notes.txt"]);
    await finderActions.paste.run(store, config, { targetPath: "/docs" });
    await flush();
    const adapter = store.getState().locations[0]?.adapter;
    expect((await adapter?.list("/docs"))?.items.map((i) => i.name).sort()).toEqual([
      "a.md",
      "notes.txt",
    ]);
  });
});

describe("ActionContext.targets 与默认名称", () => {
  it("显式 targets 优先于右键目标和当前选区", async () => {
    const { store } = await setup();
    store.getState().selectSingle("/docs");
    expect(
      actionTargets(store.getState(), { targets: ["/notes.txt"], targetPath: "/docs" })
    ).toEqual(["/notes.txt"]);
    expect(finderActions.delete.isEnabled(store.getState(), DEFAULT_CONFIG, { targets: [] })).toBe(
      true
    );
  });

  it("defaultNames 决定新建时的默认名称", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({ seed: { 新建文件夹: {} } }),
      defaultNames: { directory: "新建文件夹", file: "新建 文本文档.txt" },
    });
    await flush();
    await finderActions.newFolder.run(store, DEFAULT_CONFIG, {});
    await finderActions.newFile.run(store, DEFAULT_CONFIG, {});
    const names = store.getState().cache.default?.directories["/"]?.paths ?? [];
    expect(names).toEqual(expect.arrayContaining(["/新建文件夹 (1)", "/新建 文本文档.txt"]));
  });
});

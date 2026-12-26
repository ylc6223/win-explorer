import { describe, expect, it } from "vitest";

import { MemoryAdapter } from "../../../src/adapters/memory/memoryAdapter.js";
import { FinderError } from "../../../src/core/errors.js";
import { createFinderStore } from "../../../src/core/store/createFinderStore.js";
import { previewTransferConflicts } from "../../../src/core/store/operations.js";
import { createControlledAdapter, file, flush, listing } from "../../helpers/controlledAdapter.js";
import { createFaultyAdapter } from "../../helpers/faultyAdapter.js";

/** 读取指定文本文件内容 */
async function readText(adapter: MemoryAdapter, path: string): Promise<string> {
  return (await adapter.readFile(path)).text();
}

/** 列出指定目录下的全部名称（排序后便于断言） */
async function listNames(adapter: MemoryAdapter, dir: string): Promise<string[]> {
  return (await adapter.list(dir)).items.map((item) => item.name).sort();
}

describe("replace 覆盖安全与批内同名防重", () => {
  it("复制替换时若第二步 copy 失败，应自动回滚保留原目标且不留备份文件", async () => {
    const memory = new MemoryAdapter({
      seed: {
        "a.txt": "new-content",
        target: { "a.txt": "old-content" },
      },
    });
    const faulty = createFaultyAdapter(memory, {
      rules: [
        {
          method: "copy",
          from: "/a.txt",
          to: "/target/a.txt",
          error: new FinderError("permission", "Disk write denied", { path: "/target/a.txt" }),
        },
      ],
    });
    const store = createFinderStore({ adapter: faulty.adapter });
    await flush();
    await store.getState().loadDirectory("/target");

    const result = await store.getState().copy(["/a.txt"], "/target", {
      conflictResolution: "replace",
    });

    expect(result.ok).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.path).toBe("/a.txt");
    expect(result.failed[0]?.error.code).toBe("permission");

    // 原目标文件与源文件均应完好，且不残留临时备份文件
    expect(await readText(memory, "/target/a.txt")).toBe("old-content");
    expect(await readText(memory, "/a.txt")).toBe("new-content");
    expect(await listNames(memory, "/target")).toEqual(["a.txt"]);
  });

  it("移动替换时若第二步 move 失败，应自动回滚保留原目标且不留备份文件", async () => {
    const memory = new MemoryAdapter({
      seed: {
        "a.txt": "new-content",
        target: { "a.txt": "old-content" },
      },
    });
    const faulty = createFaultyAdapter(memory, {
      rules: [
        {
          method: "move",
          from: "/a.txt",
          to: "/target/a.txt",
          error: new FinderError("unknown", "Network interrupted", { path: "/target/a.txt" }),
        },
      ],
    });
    const store = createFinderStore({ adapter: faulty.adapter });
    await flush();
    await store.getState().loadDirectory("/target");

    const result = await store.getState().move(["/a.txt"], "/target", {
      conflictResolution: "replace",
    });

    expect(result.ok).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.path).toBe("/a.txt");

    expect(await readText(memory, "/target/a.txt")).toBe("old-content");
    expect(await readText(memory, "/a.txt")).toBe("new-content");
    expect(await listNames(memory, "/target")).toEqual(["a.txt"]);
  });

  it("写入失败且回滚也失败时，旧内容保留在备份路径且错误信息中携带备份路径", async () => {
    const memory = new MemoryAdapter({
      seed: {
        "a.txt": "new-content",
        target: { "a.txt": "old-content" },
      },
    });
    const faulty = createFaultyAdapter(memory, {
      rules: [
        {
          method: "copy",
          from: "/a.txt",
          to: "/target/a.txt",
          error: new FinderError("unknown", "Copy failed", { path: "/target/a.txt" }),
        },
        {
          // 拦截回滚：把备份名改回 /target/a.txt
          method: "move",
          from: /^\/target\/a\.txt\.~we-replace-/,
          to: "/target/a.txt",
          error: new FinderError("permission", "Rollback denied", { path: "/target/a.txt" }),
        },
      ],
    });
    const store = createFinderStore({ adapter: faulty.adapter });
    await flush();
    await store.getState().loadDirectory("/target");

    const result = await store.getState().copy(["/a.txt"], "/target", {
      conflictResolution: "replace",
    });

    expect(result.ok).toEqual([]);
    expect(result.failed).toHaveLength(1);

    // 找到留在磁盘上的备份文件，确认旧内容未丢失且错误信息里带上了该路径
    const targetNames = await listNames(memory, "/target");
    const backupName = targetNames.find((name) => name.startsWith("a.txt.~we-replace-"));
    expect(backupName).toBeDefined();
    const backupPath = `/target/${backupName}`;
    expect(await readText(memory, backupPath)).toBe("old-content");
    expect(result.failed[0]?.error.message).toContain(backupPath);
  });

  it("源路径位于被替换目标内部时（如把 /文档/文档 复制或移动到 / 替换 /文档），应直接拒绝且不删任何内容", async () => {
    const memory = new MemoryAdapter({
      seed: {
        文档: {
          "keep.txt": "parent-sibling",
          文档: {
            "inner.txt": "inner-data",
          },
        },
      },
    });
    const store = createFinderStore({ adapter: memory });
    await flush();
    await store.getState().loadDirectory("/文档");

    const copyResult = await store.getState().copy(["/文档/文档"], "/", {
      conflictResolution: "replace",
    });
    expect(copyResult.ok).toEqual([]);
    expect(copyResult.failed).toHaveLength(1);
    expect(await readText(memory, "/文档/keep.txt")).toBe("parent-sibling");
    expect(await readText(memory, "/文档/文档/inner.txt")).toBe("inner-data");

    const moveResult = await store.getState().move(["/文档/文档"], "/", {
      conflictResolution: "replace",
    });
    expect(moveResult.ok).toEqual([]);
    expect(moveResult.failed).toHaveLength(1);
    expect(await readText(memory, "/文档/keep.txt")).toBe("parent-sibling");
    expect(await readText(memory, "/文档/文档/inner.txt")).toBe("inner-data");
  });

  it("同一批次移动两个不同目录下的同名文件到空目录（concurrency: 1），后来者应直接失败并保留在原位置", async () => {
    const memory = new MemoryAdapter({
      seed: {
        a: { "foo.txt": "from-a" },
        b: { "foo.txt": "from-b" },
        target: {},
      },
    });
    const store = createFinderStore({ adapter: memory, concurrency: 1 });
    await flush();
    await store.getState().loadDirectory("/target");

    const result = await store.getState().move(["/a/foo.txt", "/b/foo.txt"], "/target", {
      conflictResolution: "replace",
    });

    expect(result.ok).toEqual(["/a/foo.txt"]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.path).toBe("/b/foo.txt");
    expect(result.failed[0]?.error.code).toBe("conflict");

    // 目标只保留第一项写入的内容，第二项留在原位置不受影响
    expect(await listNames(memory, "/target")).toEqual(["foo.txt"]);
    expect(await readText(memory, "/target/foo.txt")).toBe("from-a");
    expect(await readText(memory, "/b/foo.txt")).toBe("from-b");
    expect(await listNames(memory, "/a")).toEqual([]);
  });

  it("同一批次复制两个不同目录下的同名文件到空目录（concurrency: 1），后来者应直接失败不覆盖前者", async () => {
    const memory = new MemoryAdapter({
      seed: {
        a: { "foo.txt": "from-a" },
        b: { "foo.txt": "from-b" },
        target: {},
      },
    });
    const store = createFinderStore({ adapter: memory, concurrency: 1 });
    await flush();
    await store.getState().loadDirectory("/target");

    const result = await store.getState().copy(["/a/foo.txt", "/b/foo.txt"], "/target", {
      conflictResolution: "replace",
    });

    expect(result.ok).toEqual(["/a/foo.txt"]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.path).toBe("/b/foo.txt");
    expect(result.failed[0]?.error.code).toBe("conflict");

    expect(await listNames(memory, "/target")).toEqual(["foo.txt"]);
    expect(await readText(memory, "/target/foo.txt")).toBe("from-a");
  });

  it("并发（concurrency: 4）批内同名且目标已存在时，旧目标仅被替换一次，后来者直接失败不触发额外写入", async () => {
    const ctrl = createControlledAdapter();
    const store = createFinderStore({ adapter: ctrl.adapter, concurrency: 4 });
    ctrl.resolveNext("list", listing());
    await flush();

    const loadTarget = store.getState().loadDirectory("/target");
    ctrl.resolveNext("list", listing(file("/target/foo.txt")));
    await loadTarget;

    const opPromise = store.getState().copy(["/a/foo.txt", "/b/foo.txt"], "/target", {
      conflictResolution: "replace",
    });
    await flush();

    // 应只为第一项发起“将旧目标改名备份”的 move，不应出现第二项的 move 或 copy
    expect(ctrl.pending("move")).toHaveLength(1);
    const backupMove = ctrl.pending("move")[0];
    expect(backupMove?.args[0]).toBe("/target/foo.txt");
    const backupPath = backupMove?.args[1] as string;
    expect(backupPath).toMatch(/^\/target\/foo\.txt\.~we-replace-/);
    expect(ctrl.pending("copy")).toHaveLength(0);

    // 完成备份改名 -> 应发起第一项的 copy
    backupMove?.resolve(file(backupPath));
    await flush();
    expect(ctrl.pending("copy")).toHaveLength(1);
    expect(ctrl.pending("copy")[0]?.args.slice(0, 2)).toEqual(["/a/foo.txt", "/target/foo.txt"]);

    // 完成第一项的 copy -> 应发起删除备份
    ctrl.resolveNext("copy", file("/target/foo.txt"));
    await flush();
    expect(ctrl.pending("delete")).toHaveLength(1);
    expect(ctrl.pending("delete")[0]?.args[0]).toBe(backupPath);
    ctrl.resolveNext("delete", undefined);
    await flush();

    // 刷新受影响目录的 list
    while (ctrl.pending("list").length > 0) {
      ctrl.resolveNext("list", listing(file("/target/foo.txt")));
      await flush();
    }

    const result = await opPromise;
    expect(result.ok).toEqual(["/a/foo.txt"]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.path).toBe("/b/foo.txt");
    expect(result.failed[0]?.error.code).toBe("conflict");

    // 整个过程绝未调用针对 /b/foo.txt 的 copy
    expect(ctrl.calls.filter((c) => c.method === "copy")).toHaveLength(1);
  });

  it("适配器不支持 move 时，copy + replace 应直接报 unsupported 且不删除旧目标", async () => {
    const memory = new MemoryAdapter({
      seed: {
        "a.txt": "new-content",
        target: { "a.txt": "old-content" },
      },
    });
    const faulty = createFaultyAdapter(memory, { omit: ["move"] });
    const store = createFinderStore({ adapter: faulty.adapter });
    await flush();
    await store.getState().loadDirectory("/target");

    const result = await store.getState().copy(["/a.txt"], "/target", {
      conflictResolution: "replace",
    });

    expect(result.ok).toEqual([]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.error.code).toBe("unsupported");
    expect(await readText(memory, "/target/a.txt")).toBe("old-content");
    expect(faulty.calls.filter((c) => c.method === "delete")).toHaveLength(0);
  });

  it("正常替换成功后不应残留备份文件；若仅删除备份失败，替换仍算成功", async () => {
    const memory = new MemoryAdapter({
      seed: {
        "a.txt": "new-a",
        "b.txt": "new-b",
        target: { "a.txt": "old-a", "b.txt": "old-b" },
      },
    });
    const faulty = createFaultyAdapter(memory, {
      rules: [
        {
          method: "delete",
          from: /^\/target\/b\.txt\.~we-replace-/,
          error: new FinderError("permission", "Cannot remove backup"),
        },
      ],
    });
    const store = createFinderStore({ adapter: faulty.adapter });
    await flush();
    await store.getState().loadDirectory("/target");

    const resA = await store.getState().copy(["/a.txt"], "/target", {
      conflictResolution: "replace",
    });
    expect(resA.failed).toEqual([]);
    expect(await readText(memory, "/target/a.txt")).toBe("new-a");
    expect(await listNames(memory, "/target")).toEqual(["a.txt", "b.txt"]);

    const resB = await store.getState().copy(["/b.txt"], "/target", {
      conflictResolution: "replace",
    });
    expect(resB.ok).toEqual(["/b.txt"]);
    expect(resB.failed).toEqual([]);
    expect(await readText(memory, "/target/b.txt")).toBe("new-b");
    const namesAfterB = await listNames(memory, "/target");
    expect(namesAfterB.some((n) => n.startsWith("b.txt.~we-replace-"))).toBe(true);
  });
});

describe("previewTransferConflicts", () => {
  it("只列出需要用户处理的同名项，跳过同目录和放进自己的情况", async () => {
    const store = createFinderStore({
      adapter: new MemoryAdapter({
        seed: { a: { "x.txt": "1", "y.txt": "2" }, b: { "x.txt": "3" }, "x.txt": "4" },
      }),
    });
    await store.getState().loadDirectory("/");
    await store.getState().loadDirectory("/b");
    expect(previewTransferConflicts(store.getState(), ["/a/x.txt", "/a/y.txt"], "/b")).toEqual([
      "/a/x.txt",
    ]);
    expect(previewTransferConflicts(store.getState(), ["/x.txt", "/b/x.txt"], "/")).toEqual([
      "/b/x.txt",
    ]);
    expect(previewTransferConflicts(store.getState(), ["/a"], "/a")).toEqual([]);
  });
});

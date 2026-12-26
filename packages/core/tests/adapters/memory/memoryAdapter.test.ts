import { describe, expect, it } from "vitest";

import { MemoryAdapter } from "../../../src/adapters/memory/memoryAdapter.js";
import type { MemoryPersistence } from "../../../src/adapters/memory/memoryAdapter.js";
import { createSessionStorageAdapter } from "../../../src/adapters/memory/persist.js";
import { VirtualFS } from "../../../src/adapters/memory/virtualFs.js";
import { FinderError } from "../../../src/core/errors.js";
import { CONTRACT_SEED, describeAdapterContract } from "../../helpers/adapterContract.js";

describeAdapterContract("MemoryAdapter", {
  create: () => new MemoryAdapter({ seed: CONTRACT_SEED }),
});

describeAdapterContract("MemoryAdapter (latency)", {
  create: () => new MemoryAdapter({ seed: CONTRACT_SEED, latency: 1 }),
});

describeAdapterContract("MemoryAdapter (paginated)", {
  create: () => new MemoryAdapter({ seed: CONTRACT_SEED, pageSize: 1 }),
});

function fakePersistence(): MemoryPersistence & { saves: number } {
  let json: string | null = null;
  return {
    saves: 0,
    load: () => json,
    save(value) {
      json = value;
      this.saves++;
    },
  };
}

describe("MemoryAdapter persistence", () => {
  it("saves after mutations and reloads from the snapshot", async () => {
    const persist = fakePersistence();
    const first = new MemoryAdapter({ seed: CONTRACT_SEED, persist });
    await first.createFile("/docs/saved.txt", { content: "keep me" });
    expect(persist.saves).toBe(1);

    const second = new MemoryAdapter({ seed: {}, persist });
    await expect((await second.readFile("/docs/saved.txt")).text()).resolves.toBe("keep me");
    expect((await second.list("/")).items.map((i) => i.name).sort()).toEqual(["docs", "notes.txt"]);
  });

  it("falls back to the seed when the snapshot is corrupt", async () => {
    const persist: MemoryPersistence = { load: () => "{oops", save() {} };
    const adapter = new MemoryAdapter({ seed: CONTRACT_SEED, persist });
    expect((await adapter.list("/")).items).toHaveLength(2);
  });

  it("createSessionStorageAdapter uses the given storage", async () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    } as unknown as Storage;
    const adapter = createSessionStorageAdapter({
      storage,
      key: "k",
      seed: CONTRACT_SEED,
    });
    await adapter.createDirectory("/x");
    expect([...map.keys()]).toContain("k");
  });
});

describe("MemoryAdapter latency + abort", () => {
  it("rejects with aborted when the signal fires mid-flight", async () => {
    const adapter = new MemoryAdapter({ seed: CONTRACT_SEED, latency: 50 });
    const controller = new AbortController();
    const promise = adapter.list("/", { signal: controller.signal });
    controller.abort();
    await expect(promise).rejects.toSatisfy((e) => FinderError.is(e, "aborted"));
  });
});

describe("VirtualFS", () => {
  it("does not treat /foo2 as a child of /foo", () => {
    const fs = new VirtualFS({ seed: { foo: { a: "1" }, foo2: "2" } });
    expect(fs.list("/foo").map((i) => i.name)).toEqual(["a"]);
    expect(
      fs
        .list("/")
        .map((i) => i.name)
        .sort()
    ).toEqual(["foo", "foo2"]);
  });

  it("round-trips through JSON", () => {
    const fs = new VirtualFS({ seed: { a: { b: { c: "deep" } }, top: "t" } });
    const clone = VirtualFS.fromJSON(JSON.stringify(fs.toJSON()));
    expect(clone.read("/a/b/c")).toBe("deep");
    expect(clone.list("/a").map((i) => i.name)).toEqual(["b"]);
    expect(clone.get("/")?.kind).toBe("directory");
  });

  it("moving a directory rewrites every descendant", () => {
    const fs = new VirtualFS({ seed: { a: { b: { c: "x" } } } });
    fs.move("/a", "/z");
    expect(fs.get("/a")).toBeUndefined();
    expect(fs.get("/a/b/c")).toBeUndefined();
    expect(fs.read("/z/b/c")).toBe("x");
    expect(fs.get("/z/b/c")?.name).toBe("c");
  });

  it("refuses to delete or move the root", () => {
    const fs = new VirtualFS();
    expect(() => {
      fs.delete("/");
    }).toThrow(FinderError);
    expect(() => fs.move("/", "/x")).toThrow(FinderError);
  });
});

describe("MemoryAdapter binary content", () => {
  const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0xfe, 0x80, 0x0d, 0x0a]);

  it("keeps the original bytes and MIME type of a written Blob", async () => {
    const adapter = new MemoryAdapter({ seed: {} });
    const item = await adapter.writeFile("/logo.png", new Blob([BYTES], { type: "image/png" }));
    expect(item.size).toBe(BYTES.byteLength);
    expect(item.mimeType).toBe("image/png");

    const blob = await adapter.readFile("/logo.png");
    expect(blob.type).toBe("image/png");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(BYTES);
  });

  it("keeps binary content intact through a persisted snapshot", async () => {
    const persist = fakePersistence();
    const first = new MemoryAdapter({ seed: {}, persist });
    await first.createFile("/bin.dat", {
      content: new Blob([BYTES], { type: "application/octet-stream" }),
    });

    const second = new MemoryAdapter({ persist });
    const blob = await second.readFile("/bin.dat");
    expect(blob.type).toBe("application/octet-stream");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(BYTES);
  });

  it("still reads text-only snapshots saved by older versions", async () => {
    const legacy = JSON.stringify({
      v: 1,
      nodes: [{ item: { path: "/a.txt", name: "a.txt", kind: "file" }, content: "旧内容" }],
    });
    const fs = VirtualFS.fromJSON(legacy);
    expect(fs.read("/a.txt")).toBe("旧内容");
  });
});

describe("MemoryAdapter persistence batching and failures", () => {
  it("merges several changes in one task into a single save", async () => {
    const persist = fakePersistence();
    const adapter = new MemoryAdapter({ seed: {}, persist });
    await Promise.all([
      adapter.createDirectory("/a"),
      adapter.createDirectory("/b"),
      adapter.createDirectory("/c"),
    ]);
    expect(persist.saves).toBe(1);
  });

  it("waits persistDelayMs before saving and flush() writes immediately", async () => {
    const persist = fakePersistence();
    const adapter = new MemoryAdapter({ seed: {}, persist, persistDelayMs: 10_000 });
    await adapter.createDirectory("/a");
    await adapter.createDirectory("/b");
    expect(persist.saves).toBe(0);
    adapter.flush();
    expect(persist.saves).toBe(1);
    expect(persist.load()).toContain('"/b"');
    adapter.dispose();
  });

  it("reports quota errors through onPersistError instead of throwing", async () => {
    const errors: FinderError[] = [];
    const quota = Object.assign(new Error("quota"), { name: "QuotaExceededError" });
    const adapter = new MemoryAdapter({
      seed: {},
      persist: {
        load: () => null,
        save: () => {
          throw quota;
        },
      },
      onPersistError: (error) => errors.push(error),
    });
    await expect(adapter.createDirectory("/a")).resolves.toMatchObject({ path: "/a" });
    await Promise.resolve();
    expect(errors).toHaveLength(1);
    expect(errors[0]?.code).toBe("quota_exceeded");
    expect((await adapter.list("/")).items.map((i) => i.name)).toEqual(["a"]);
  });

  it("uses win-explorer as the default storage key", async () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    } as unknown as Storage;
    const adapter = createSessionStorageAdapter({ storage, seed: {} });
    await adapter.createDirectory("/x");
    expect([...map.keys()]).toEqual(["win-explorer"]);
  });
});

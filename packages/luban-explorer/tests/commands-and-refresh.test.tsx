import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type FileItem, FinderError } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type LubanExplorerAdapter, LubanFileExplorer } from "../src";

afterEach(cleanup);

function createNavigationFixture() {
  const adapter = new MemoryAdapter({
    seed: {
      sub: {
        "child.txt": "child",
      },
      "root.txt": "root",
    },
  });

  const listFilesByTag = vi.fn(
    async (): Promise<FileItem[]> => [
      { path: "/sub/child.txt", name: "child.txt", kind: "file", size: 5, modifiedAt: 1000 },
    ]
  );
  const listTags = vi.fn(async () => [
    { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
  ]);
  const listDrives = vi.fn(async () => [
    {
      id: "public",
      label: "public",
      rootPath: "/",
      usedBytes: 10,
      totalBytes: 100,
    },
  ]);

  const lubanAdapter: LubanExplorerAdapter = {
    drives: { list: listDrives },
    tags: {
      list: listTags,
      listFilesByTag,
    },
  };

  return { adapter, lubanAdapter, listFilesByTag, listTags, listDrives };
}

describe("P1-1 命令表收口：导航与刷新统一经命令表执行", () => {
  it("标签模式下按 F5、点导航栏刷新、点操作菜单刷新都会重新请求标签结果", async () => {
    const { adapter, lubanAdapter, listFilesByTag } = createNavigationFixture();
    const { container } = render(
      <LubanFileExplorer
        adapter={adapter}
        lubanAdapter={lubanAdapter}
        defaultSidebarOpen
        defaultViewMode="details"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("root.txt")).toBeTruthy();
    });

    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(1);
      expect(screen.getByText("child.txt")).toBeTruthy();
    });

    // 1. 按 F5 刷新
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.keyDown(content, { key: "F5" });
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(2);
    });

    // 2. 点击导航栏刷新按钮
    fireEvent.click(screen.getByRole("button", { name: "刷新" }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(3);
    });

    // 3. 点击命令栏“操作 -> 刷新”菜单项
    const actionsBtn = screen.getByRole("button", { name: "操作" });
    fireEvent.pointerDown(actionsBtn, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "刷新" }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(4);
    });
  });

  it("标签模式下点击导航栏后退和上一级会退出标签模式并正常切换目录", async () => {
    const { adapter, lubanAdapter } = createNavigationFixture();
    const { container } = render(
      <LubanFileExplorer
        adapter={adapter}
        lubanAdapter={lubanAdapter}
        defaultSidebarOpen
        defaultViewMode="details"
      />
    );

    await waitFor(() => {
      expect(screen.getByText("sub")).toBeTruthy();
    });

    // 进入 /sub
    fireEvent.doubleClick(container.querySelector('[data-path="/sub"]') as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText("child.txt")).toBeTruthy();
    });

    // 打开标签模式
    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "true"
      );
    });

    // 点“后退”：应退出标签模式并回到 /
    fireEvent.click(screen.getByRole("button", { name: "后退" }));
    await waitFor(() => {
      expect(screen.getByText("root.txt")).toBeTruthy();
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "false"
      );
    });

    // 点“前进”回到 /sub，再开标签模式，点“上一级”退出标签模式并回到 /
    fireEvent.click(screen.getByRole("button", { name: "前进" }));
    await waitFor(() => {
      expect(screen.getByText("child.txt")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "true"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "上一级" }));
    await waitFor(() => {
      expect(screen.getByText("root.txt")).toBeTruthy();
      expect(screen.getByRole("button", { name: /紧急/ }).getAttribute("aria-pressed")).toBe(
        "false"
      );
    });
  });
});

describe("P0-2 通用变更信号 mutationSeq：操作成功后按需刷新扩展数据", () => {
  it("标签模式下删除文件后自动重拉标签结果、标签计数和磁盘列表", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        sub: {
          "a.txt": "a",
          "b.txt": "b",
        },
      },
    });
    const tagged = new Set(["/sub/a.txt", "/sub/b.txt"]);
    const origDelete = adapter.delete.bind(adapter);
    adapter.delete = async (path, opts) => {
      await origDelete(path, opts);
      tagged.delete(path);
    };

    const listFilesByTag = vi.fn(
      async (): Promise<FileItem[]> =>
        [...tagged].map((path) => ({
          path,
          name: path.split("/").pop() ?? path,
          kind: "file" as const,
          size: 1,
          modifiedAt: 1000,
        }))
    );
    const listTags = vi.fn(async () => [
      { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: tagged.size },
    ]);
    const listDrives = vi.fn(async () => [
      {
        id: "public",
        label: "public",
        rootPath: "/",
        usedBytes: tagged.size * 1024 ** 3,
        totalBytes: 100 * 1024 ** 3,
      },
    ]);

    const { container } = render(
      <LubanFileExplorer
        adapter={adapter}
        lubanAdapter={{
          drives: { list: listDrives },
          tags: { list: listTags, listFilesByTag },
        }}
        defaultSidebarOpen
        defaultViewMode="details"
      />
    );

    await waitFor(() => {
      expect(listTags).toHaveBeenCalledTimes(1);
      expect(listDrives).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(1);
      expect(screen.getByText("a.txt")).toBeTruthy();
      expect(screen.getByText("b.txt")).toBeTruthy();
    });

    // 删除 a.txt
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(container.querySelector('[data-path="/sub/a.txt"]') as HTMLElement);
    fireEvent.keyDown(content, { key: "Delete" });
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "删除" }));

    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(2);
      expect(listTags).toHaveBeenCalledTimes(2);
      expect(listDrives).toHaveBeenCalledTimes(2);
      expect(screen.queryByText("a.txt")).toBeNull();
      expect(screen.getByText("b.txt")).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: /紧急/ }).textContent).toContain("1");
  });

  it("删除失败时（result.ok 为空）不触发扩展数据重拉；未传 lubanAdapter 时删除正常完成", async () => {
    const failAdapter = new MemoryAdapter({ seed: { "a.txt": "a" } });
    failAdapter.delete = async () => {
      throw new FinderError("permission", "denied");
    };
    const listFilesByTag = vi.fn(
      async (): Promise<FileItem[]> => [
        { path: "/a.txt", name: "a.txt", kind: "file", size: 1, modifiedAt: 1000 },
      ]
    );
    const listTags = vi.fn(async () => [
      { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
    ]);
    const listDrives = vi.fn(async () => [
      { id: "public", label: "public", rootPath: "/", usedBytes: 10, totalBytes: 100 },
    ]);

    const first = render(
      <LubanFileExplorer
        adapter={failAdapter}
        lubanAdapter={{
          drives: { list: listDrives },
          tags: { list: listTags, listFilesByTag },
        }}
        defaultSidebarOpen
        defaultViewMode="details"
        onError={() => false}
      />
    );

    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(listFilesByTag).toHaveBeenCalledTimes(1);
    });

    const content = first.container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(first.container.querySelector('[data-path="/a.txt"]') as HTMLElement);
    fireEvent.keyDown(content, { key: "Delete" });
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "删除" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(listFilesByTag).toHaveBeenCalledTimes(1);
    expect(listTags).toHaveBeenCalledTimes(1);
    expect(listDrives).toHaveBeenCalledTimes(1);
    first.unmount();

    // 未传入 lubanAdapter 时删除正常完成
    const plainAdapter = new MemoryAdapter({ seed: { "plain.txt": "ok" } });
    const second = render(<LubanFileExplorer adapter={plainAdapter} defaultViewMode="details" />);
    await waitFor(() => {
      expect(screen.getByText("plain.txt")).toBeTruthy();
    });
    const plainContent = second.container.querySelector(
      '[data-slot="explorer-content"]'
    ) as HTMLElement;
    fireEvent.click(second.container.querySelector('[data-path="/plain.txt"]') as HTMLElement);
    fireEvent.keyDown(plainContent, { key: "Delete" });
    const plainDialog = await screen.findByRole("dialog");
    fireEvent.click(within(plainDialog).getByRole("button", { name: "删除" }));
    await waitFor(() => {
      expect(screen.queryByText("plain.txt")).toBeNull();
    });
  });
});

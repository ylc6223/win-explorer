import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type FileItem, FinderError } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LubanFileExplorer, createLubanAdapter } from "../src";

afterEach(cleanup);

function createCrossDirTagFixture() {
  const baseAdapter = new MemoryAdapter({
    seed: {
      sub: {
        "model.glb": "1234567890", // 10 bytes
      },
      other: {
        "spec.pdf": "12345", // 5 bytes
      },
      "root-only-1.txt": "outside-1",
      "root-only-2.txt": "outside-2",
      "urgent-root.png": "1234", // 4 bytes
    },
  });

  const taggedItems: FileItem[] = [
    {
      path: "/sub/model.glb",
      name: "model.glb",
      kind: "file",
      size: 10,
      modifiedAt: 2000,
    },
    {
      path: "/urgent-root.png",
      name: "urgent-root.png",
      kind: "file",
      size: 4,
      modifiedAt: 3000,
    },
    {
      path: "/other/spec.pdf",
      name: "spec.pdf",
      kind: "file",
      size: 5,
      modifiedAt: 1000,
    },
  ];

  const adapter = createLubanAdapter(baseAdapter, {
    tags: {
      list: async () => [
        { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 3 },
      ],
      listFilesByTag: async () => taggedItems,
    },
  });

  return { adapter, baseAdapter, taggedItems };
}

describe("P0-1 标签模式选区、连选、删除确认与汇总", () => {
  it("Ctrl+A 只选中屏幕上显示的条目，Delete 仅提交这 3 个屏幕上的条目", async () => {
    const { adapter, baseAdapter } = createCrossDirTagFixture();
    const deletedPaths: string[] = [];
    const origDelete = baseAdapter.delete.bind(baseAdapter);
    baseAdapter.delete = async (path, opts) => {
      deletedPaths.push(path);
      return origDelete(path, opts);
    };
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultSidebarOpen defaultViewMode="details" />
    );

    await waitFor(() => {
      expect(screen.getByText("root-only-1.txt")).toBeTruthy();
    });

    // 进入“紧急”标签视图
    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByText("model.glb")).toBeTruthy();
      expect(screen.getByText("spec.pdf")).toBeTruthy();
      expect(screen.getByText("urgent-root.png")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.keyDown(content, { key: "a", ctrlKey: true });

    await waitFor(() => {
      const selected = [...container.querySelectorAll('[data-selected="true"]')].map((el) =>
        el.getAttribute("data-path")
      );
      expect(selected.sort()).toEqual(["/other/spec.pdf", "/sub/model.glb", "/urgent-root.png"]);
    });

    // 状态栏显示 3 项及准确总大小（10 + 4 + 5 = 19 B）
    const statusBar = container.querySelector('[data-slot="status-bar"]') as HTMLElement;
    expect(statusBar.textContent).toContain("已选择 3 项");
    expect(statusBar.textContent).toContain("19 B");

    // Delete 确认弹窗显示“删除 3 个项目”，确认后实际删除的目标严格等于屏幕上的 3 个条目
    fireEvent.keyDown(content, { key: "Delete" });
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("删除 3 个项目");
    fireEvent.click(within(dialog).getByRole("button", { name: "删除" }));

    await waitFor(() => {
      expect(deletedPaths.sort()).toEqual([
        "/other/spec.pdf",
        "/sub/model.glb",
        "/urgent-root.png",
      ]);
    });
  });

  it("鼠标与键盘 Shift 连选均按屏幕顺序跨目录生效，命令栏业务插槽拿到完整子目录条目", async () => {
    const { adapter } = createCrossDirTagFixture();
    const onPrimaryClick = vi.fn();
    const { container } = render(
      <LubanFileExplorer
        adapter={adapter}
        defaultSidebarOpen
        defaultViewMode="details"
        renderCommandBarActions={(ctx) => (
          <button type="button" onClick={() => onPrimaryClick(ctx)}>
            打开工具
          </button>
        )}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("root-only-1.txt")).toBeTruthy();
    });

    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByText("model.glb")).toBeTruthy();
    });

    // 默认按名称升序：model.glb、spec.pdf、urgent-root.png
    const modelRow = container.querySelector('[data-path="/sub/model.glb"]') as HTMLElement;
    const urgentRow = container.querySelector('[data-path="/urgent-root.png"]') as HTMLElement;

    // 鼠标 Shift 连选跨目录的首尾两项
    fireEvent.click(modelRow);
    fireEvent.click(urgentRow, { shiftKey: true });

    await waitFor(() => {
      const selected = [...container.querySelectorAll('[data-selected="true"]')].map((el) =>
        el.getAttribute("data-path")
      );
      expect(selected.sort()).toEqual(["/other/spec.pdf", "/sub/model.glb", "/urgent-root.png"]);
    });

    // 主按钮回调能够读取尚未进入目录缓存的子目录条目
    fireEvent.click(screen.getByRole("button", { name: "打开工具" }));
    expect(onPrimaryClick).toHaveBeenCalledTimes(1);
    const paths = onPrimaryClick.mock.calls[0]?.[0].selectedItems
      .map((item: FileItem) => item.path)
      .sort();
    expect(paths).toEqual(["/other/spec.pdf", "/sub/model.glb", "/urgent-root.png"]);

    // 键盘 Shift+ArrowDown 跨目录连选
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(modelRow);
    fireEvent.keyDown(content, { key: "ArrowDown", shiftKey: true });

    await waitFor(() => {
      const selected = [...container.querySelectorAll('[data-selected="true"]')].map((el) =>
        el.getAttribute("data-path")
      );
      expect(selected.sort()).toEqual(["/other/spec.pdf", "/sub/model.glb"]);
    });

    // 状态栏总大小只统计这两项（10 + 5 = 15 B）
    const statusBar = container.querySelector('[data-slot="status-bar"]') as HTMLElement;
    expect(statusBar.textContent).toContain("已选择 2 项");
    expect(statusBar.textContent).toContain("15 B");
  });

  it("标签模式下点选或全选跨目录条目时，onSelectionChange 也能收到完整的屏幕选中项", async () => {
    const { adapter } = createCrossDirTagFixture();
    const onSelectionChange = vi.fn();
    const { container } = render(
      <LubanFileExplorer
        adapter={adapter}
        defaultSidebarOpen
        defaultViewMode="details"
        onSelectionChange={onSelectionChange}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("root-only-1.txt")).toBeTruthy();
    });

    // 切到“紧急”标签视图
    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByText("model.glb")).toBeTruthy();
    });

    // 点选尚未加载目录缓存的子目录文件
    const modelRow = container.querySelector('[data-path="/sub/model.glb"]') as HTMLElement;
    fireEvent.click(modelRow);

    await waitFor(() => {
      const lastCall = onSelectionChange.mock.calls.at(-1)?.[0] as FileItem[] | undefined;
      expect(lastCall?.map((item) => item.path)).toEqual(["/sub/model.glb"]);
    });

    // Ctrl+A 全选时，回调收到全部 3 个屏幕条目
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.keyDown(content, { key: "a", ctrlKey: true });

    await waitFor(() => {
      const lastCall = onSelectionChange.mock.calls.at(-1)?.[0] as FileItem[] | undefined;
      expect(lastCall?.map((item) => item.path).sort()).toEqual([
        "/other/spec.pdf",
        "/sub/model.glb",
        "/urgent-root.png",
      ]);
    });
  });
});

describe("P0-3 内联错误去重与宿主 onError 接管", () => {
  it("list、tagFilter、rename 失败只在界面原位提示，不再弹出多余 Toast", async () => {
    const baseAdapter = new MemoryAdapter({ seed: { "a.txt": "a" } });
    const origList = baseAdapter.list.bind(baseAdapter);
    let failList = true;
    baseAdapter.list = async (path, opts) => {
      if (failList) throw new FinderError("permission", "denied");
      return origList(path, opts);
    };
    const origMove = baseAdapter.move.bind(baseAdapter);
    baseAdapter.move = async (from, to, opts) => {
      if (to.endsWith("/denied.txt")) throw new FinderError("permission", "denied");
      return origMove(from, to, opts);
    };

    const adapter = createLubanAdapter(baseAdapter, {
      tags: {
        list: async () => [
          { id: "urgent", name: "紧急", color: "var(--luban-tag-urgent)", count: 1 },
        ],
        listFilesByTag: async () => {
          throw new FinderError("unknown", "tag boom");
        },
      },
    });

    const onError = vi.fn();
    const { container } = render(
      <LubanFileExplorer
        adapter={adapter}
        defaultSidebarOpen
        defaultViewMode="details"
        onError={onError}
      />
    );

    // 1. list 失败：内容区有重试提示，但没有 Toast，宿主 onError 被调用
    await waitFor(() => {
      expect(screen.getByText(/无法打开此文件夹/)).toBeTruthy();
      expect(onError).toHaveBeenCalled();
    });
    expect(container.querySelector('[data-slot="toast"]')).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();

    // 恢复目录加载并重试
    failList = false;
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    await waitFor(() => {
      expect(screen.getByText("a.txt")).toBeTruthy();
    });

    // 2. rename 失败：输入框下方有错误，但不弹 Toast
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(container.querySelector('[data-path="/a.txt"]') as HTMLElement);
    fireEvent.keyDown(content, { key: "F2" });
    const input = (await waitFor(() => {
      const el = container.querySelector('input[aria-label="重命名"]');
      expect(el).not.toBeNull();
      return el;
    })) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "denied.txt" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("权限");
    });
    expect(document.querySelectorAll('[role="status"], [data-slot="toast"]').length).toBe(0);
    fireEvent.keyDown(input, { key: "Escape" });

    // 3. tagFilter 失败：内容区显示重试，但不弹 Toast
    fireEvent.click(await screen.findByRole("button", { name: /紧急/ }));
    await waitFor(() => {
      expect(screen.getByText(/加载标签文件失败/)).toBeTruthy();
    });
    expect(document.querySelectorAll('[role="status"], [data-slot="toast"]').length).toBe(0);
  });

  it("宿主 onError 返回 false 时拦截原本会弹出的内置错误 Toast", async () => {
    const adapter = new MemoryAdapter({ seed: { "a.txt": "a" } });
    adapter.delete = async () => {
      throw new FinderError("permission", "cannot delete");
    };
    const onError = vi.fn(() => false);
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultViewMode="details" onError={onError} />
    );

    await waitFor(() => {
      expect(screen.getByText("a.txt")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(container.querySelector('[data-path="/a.txt"]') as HTMLElement);
    fireEvent.keyDown(content, { key: "Delete" });
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "删除" }));

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ code: "permission" }),
        expect.objectContaining({ operation: "delete" })
      );
    });
    expect(screen.queryByText(/删除失败/)).toBeNull();
  });

  it("drives.list 与 tags.list 加载失败时经 reportError 弹出提示且不崩溃，宿主可拦截", async () => {
    const baseAdapter = new MemoryAdapter({ seed: { "a.txt": "a" } });
    const failingAdapter = createLubanAdapter(baseAdapter, {
      drives: {
        list: async () => {
          throw new FinderError("unknown", "drives boom");
        },
      },
      tags: {
        list: async () => {
          throw new FinderError("permission", "tags denied");
        },
      },
    });

    const first = render(<LubanFileExplorer adapter={failingAdapter} defaultSidebarOpen />);
    await waitFor(() => {
      expect(screen.getByText(/加载磁盘列表失败/)).toBeTruthy();
      expect(screen.getByText(/加载标签列表失败/)).toBeTruthy();
    });
    expect(screen.getByText("a.txt")).toBeTruthy();
    first.unmount();

    const onError = vi.fn(() => false);
    render(<LubanFileExplorer adapter={failingAdapter} defaultSidebarOpen onError={onError} />);
    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ operation: "drivesList" })
      );
      expect(onError).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ operation: "tagsList" })
      );
    });
    expect(screen.queryByText(/加载磁盘列表失败/)).toBeNull();
    expect(screen.queryByText(/加载标签列表失败/)).toBeNull();
  });
});

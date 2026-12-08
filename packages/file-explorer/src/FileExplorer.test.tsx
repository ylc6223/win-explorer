// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import type { FileItem } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type ExplorerViewMode, FileExplorer } from "./index";

afterEach(() => {
  cleanup();
});

function createDemoAdapter() {
  return new MemoryAdapter({
    seed: {
      文档: {
        "方案.md": "# 方案",
        "纪要.txt": "会议纪要",
      },
      项目资料: {
        "设计稿.png": "png-bytes",
      },
      "这是一个非常非常长的文件名用于测试换行与截断效果.pdf": "pdf-content",
      "说明.txt": "hello world",
    },
  });
}

describe("FileExplorer 第二批：大图标视图、双击交互与状态栏切换", () => {
  it("默认渲染详细信息视图，点击状态栏按钮可在详细信息与大图标视图之间切换", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    // 等待初始目录加载完成
    await waitFor(() => {
      expect(within(container).getByText("4 个项目")).toBeTruthy();
    });

    const detailsBtn = within(container).getByRole("button", { name: "详细信息" });
    const largeIconsBtn = within(container).getByRole("button", { name: "大图标" });

    expect(detailsBtn.getAttribute("aria-pressed")).toBe("true");
    expect(largeIconsBtn.getAttribute("aria-pressed")).toBe("false");
    expect(within(container).getByRole("table", { name: "文件列表" })).toBeTruthy();

    // 切换到大图标视图
    fireEvent.click(largeIconsBtn);

    expect(detailsBtn.getAttribute("aria-pressed")).toBe("false");
    expect(largeIconsBtn.getAttribute("aria-pressed")).toBe("true");
    expect(within(container).queryByRole("table", { name: "文件列表" })).toBeNull();

    const list = within(container).getByRole("list", { name: "文件列表" });
    const listItems = within(list).getAllByRole("listitem");
    expect(listItems).toHaveLength(4);
    expect(
      listItems.some(
        (el) =>
          el.getAttribute("title") === "这是一个非常非常长的文件名用于测试换行与截断效果.pdf" &&
          el.getAttribute("data-path") === "/这是一个非常非常长的文件名用于测试换行与截断效果.pdf"
      )
    ).toBe(true);

    // 切回详细信息视图
    fireEvent.click(detailsBtn);

    expect(detailsBtn.getAttribute("aria-pressed")).toBe("true");
    expect(largeIconsBtn.getAttribute("aria-pressed")).toBe("false");
    expect(within(container).getByRole("table", { name: "文件列表" })).toBeTruthy();
  });

  it("大图标视图与详细信息视图复用同一份排序结果（切换视图不丢失排序）", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    await waitFor(() => {
      expect(within(container).getByRole("table", { name: "文件列表" })).toBeTruthy();
    });

    // 点击“名称”列头将默认升序反转为降序
    const nameHeaderBtn = within(container).getByRole("button", { name: "名称" });
    fireEvent.click(nameHeaderBtn);

    const detailsPaths = Array.from(container.querySelectorAll("tbody tr[data-path]")).map((el) =>
      el.getAttribute("data-path")
    );
    expect(detailsPaths).toHaveLength(4);

    // 切换到大图标视图后顺序必须保持完全一致
    fireEvent.click(within(container).getByRole("button", { name: "大图标" }));
    const largeIconPaths = Array.from(container.querySelectorAll("ul li[data-path]")).map((el) =>
      el.getAttribute("data-path")
    );
    expect(largeIconPaths).toEqual(detailsPaths);
  });

  it("在详细信息视图中双击文件夹进入子目录，双击普通文件触发 onOpenFile", async () => {
    const adapter = createDemoAdapter();
    const onOpenFile = vi.fn<(item: FileItem) => void>();
    const { container } = render(<FileExplorer adapter={adapter} onOpenFile={onOpenFile} />);

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    // 双击普通文件：不跳转目录，仅回调 onOpenFile
    const fileRow = container.querySelector('tbody tr[data-path="/说明.txt"]');
    expect(fileRow).toBeTruthy();
    fireEvent.doubleClick(fileRow as Element);

    expect(onOpenFile).toHaveBeenCalledTimes(1);
    expect(onOpenFile.mock.calls[0]?.[0]).toMatchObject({
      path: "/说明.txt",
      name: "说明.txt",
      kind: "file",
    });
    expect(within(container).getByText("4 个项目")).toBeTruthy();

    // 双击文件夹：导航进入子目录，不触发 onOpenFile
    const folderRow = container.querySelector('tbody tr[data-path="/文档"]');
    expect(folderRow).toBeTruthy();
    fireEvent.doubleClick(folderRow as Element);

    await waitFor(() => {
      expect(within(container).getByText("方案.md")).toBeTruthy();
    });
    expect(within(container).getByText("2 个项目")).toBeTruthy();
    expect(onOpenFile).toHaveBeenCalledTimes(1);
  });

  it("在大图标视图中双击文件夹进入子目录，双击普通文件触发 onOpenFile", async () => {
    const adapter = createDemoAdapter();
    const onOpenFile = vi.fn<(item: FileItem) => void>();
    const { container } = render(
      <FileExplorer adapter={adapter} defaultViewMode="large-icons" onOpenFile={onOpenFile} />
    );

    await waitFor(() => {
      expect(within(container).getByRole("list", { name: "文件列表" })).toBeTruthy();
    });

    // 双击普通文件
    const fileItem = container.querySelector('ul li[data-path="/说明.txt"]');
    expect(fileItem).toBeTruthy();
    fireEvent.doubleClick(fileItem as Element);

    expect(onOpenFile).toHaveBeenCalledTimes(1);
    expect(onOpenFile.mock.calls[0]?.[0]).toMatchObject({
      path: "/说明.txt",
      name: "说明.txt",
      kind: "file",
    });

    // 双击文件夹进入子目录
    const folderItem = container.querySelector('ul li[data-path="/项目资料"]');
    expect(folderItem).toBeTruthy();
    fireEvent.doubleClick(folderItem as Element);

    await waitFor(() => {
      expect(within(container).getByText("设计稿.png")).toBeTruthy();
    });
    expect(within(container).getByText("1 个项目")).toBeTruthy();
    expect(onOpenFile).toHaveBeenCalledTimes(1);
  });

  it("受控 viewMode 模式下点击状态栏按钮会通知外部且遵循受控值", async () => {
    const adapter = createDemoAdapter();
    const onViewModeChange = vi.fn<(mode: ExplorerViewMode) => void>();
    const { container, rerender } = render(
      <FileExplorer adapter={adapter} viewMode="details" onViewModeChange={onViewModeChange} />
    );

    await waitFor(() => {
      expect(within(container).getByRole("table", { name: "文件列表" })).toBeTruthy();
    });

    fireEvent.click(within(container).getByRole("button", { name: "大图标" }));
    expect(onViewModeChange).toHaveBeenCalledTimes(1);
    expect(onViewModeChange).toHaveBeenCalledWith("large-icons");
    // 外部尚未更新 viewMode，组件应继续渲染 details
    expect(within(container).getByRole("table", { name: "文件列表" })).toBeTruthy();

    rerender(
      <FileExplorer adapter={adapter} viewMode="large-icons" onViewModeChange={onViewModeChange} />
    );
    expect(within(container).getByRole("list", { name: "文件列表" })).toBeTruthy();
  });

  it("同页多个 FileExplorer 实例的视图模式与目录导航完全隔离", async () => {
    const adapterA = createDemoAdapter();
    const adapterB = createDemoAdapter();
    const { getByTestId } = render(
      <div>
        <div data-testid="explorer-a">
          <FileExplorer adapter={adapterA} />
        </div>
        <div data-testid="explorer-b">
          <FileExplorer adapter={adapterB} />
        </div>
      </div>
    );

    const instanceA = getByTestId("explorer-a");
    const instanceB = getByTestId("explorer-b");

    await waitFor(() => {
      expect(within(instanceA).getByText("4 个项目")).toBeTruthy();
      expect(within(instanceB).getByText("4 个项目")).toBeTruthy();
    });

    // 仅在实例 A 中切换为大图标并双击进入“文档”
    fireEvent.click(within(instanceA).getByRole("button", { name: "大图标" }));
    expect(within(instanceA).getByRole("list", { name: "文件列表" })).toBeTruthy();
    expect(within(instanceB).getByRole("table", { name: "文件列表" })).toBeTruthy();

    const folderInA = instanceA.querySelector('ul li[data-path="/文档"]');
    expect(folderInA).toBeTruthy();
    fireEvent.doubleClick(folderInA as Element);

    await waitFor(() => {
      expect(within(instanceA).getByText("2 个项目")).toBeTruthy();
    });

    // 实例 B 的视图模式与当前目录均不受影响
    expect(within(instanceB).getByRole("table", { name: "文件列表" })).toBeTruthy();
    expect(within(instanceB).getByText("4 个项目")).toBeTruthy();
    expect(
      within(instanceB).getByRole("button", { name: "详细信息" }).getAttribute("aria-pressed")
    ).toBe("true");
  });
});

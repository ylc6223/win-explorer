// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import type { FileItem, FileSystemAdapter, ListResult } from "@win-explorer/core";
import { FinderError } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as FileExplorerModule from "../src/index";
import { type ExplorerViewMode, FileExplorer } from "../src/index";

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

  it("点击类型列升序和降序时，同类文件相邻且按名称排列", async () => {
    const names = ["a.txt", "b.pdf", "c.TXT", "d.jpg", "e.jpeg"];
    const adapter: FileSystemAdapter = {
      list: async () => ({
        items: names.map((name) => ({ name, path: `/${name}`, kind: "file" })),
      }),
    };
    const { container } = render(<FileExplorer adapter={adapter} />);
    const table = within(await within(container).findByRole("table"));
    const button = table.getByRole("button", { name: "类型" });
    const rows = () =>
      table
        .getAllByRole("row")
        .slice(1)
        .map((row) => {
          const cells = within(row).getAllByRole("cell");
          return [cells[0]?.textContent, cells[2]?.textContent];
        });
    fireEvent.click(button);
    const ascending = rows();
    for (const pair of [
      [
        ["a.txt", "文本文档"],
        ["c.TXT", "文本文档"],
      ],
      [
        ["d.jpg", "JPEG 图像"],
        ["e.jpeg", "JPEG 图像"],
      ],
    ]) {
      const index = ascending.findIndex(([name]) => name === pair[0]?.[0]);
      expect(ascending.slice(index, index + 2)).toEqual(pair);
    }
    fireEvent.click(button);
    expect(rows()).toEqual([...ascending].reverse());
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

interface PendingListRequest {
  path: string;
  signal?: AbortSignal;
  resolve: (result: ListResult) => void;
  reject: (error: unknown) => void;
}

function createDeferredAdapter() {
  const pending: PendingListRequest[] = [];
  const adapter: FileSystemAdapter = {
    list: vi.fn((path: string, opts?: { signal?: AbortSignal }) => {
      return new Promise<ListResult>((resolve, reject) => {
        pending.push({ path, signal: opts?.signal, resolve, reject });
      });
    }),
  };
  return { adapter, pending };
}

describe("FileExplorer 第三批：顶部导航栏、面包屑与列表边界状态", () => {
  it("导航按钮（后退 / 前进 / 上一级 / 刷新）状态与流转正确", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        文档: {
          历史归档: {
            "归档.md": "# 归档",
          },
          "方案.md": "# 方案",
        },
        空文件夹: {},
      },
    });
    const listSpy = vi.spyOn(adapter, "list");
    const { container } = render(<FileExplorer adapter={adapter} />);

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    await waitFor(() => {
      expect(within(content).getByText("文档")).toBeTruthy();
    });

    const backBtn = within(container).getByRole("button", { name: "后退" }) as HTMLButtonElement;
    const forwardBtn = within(container).getByRole("button", { name: "前进" }) as HTMLButtonElement;
    const upBtn = within(container).getByRole("button", { name: "上一级" }) as HTMLButtonElement;
    const refreshBtn = within(container).getByRole("button", { name: "刷新" }) as HTMLButtonElement;

    // 初始在根目录：后退、前进、上一级均禁用，刷新可用
    expect(backBtn.disabled).toBe(true);
    expect(forwardBtn.disabled).toBe(true);
    expect(upBtn.disabled).toBe(true);
    expect(refreshBtn.disabled).toBe(false);

    // 依次进入 /文档 -> /文档/历史归档
    fireEvent.doubleClick(container.querySelector('tbody tr[data-path="/文档"]') as Element);
    await waitFor(() => {
      expect(within(content).getByText("历史归档")).toBeTruthy();
    });
    expect(backBtn.disabled).toBe(false);
    expect(forwardBtn.disabled).toBe(true);
    expect(upBtn.disabled).toBe(false);

    fireEvent.doubleClick(
      container.querySelector('tbody tr[data-path="/文档/历史归档"]') as Element
    );
    await waitFor(() => {
      expect(within(container).getByText("归档.md")).toBeTruthy();
    });

    // 后退回到 /文档，此时前进可用
    fireEvent.click(backBtn);
    await waitFor(() => {
      expect(within(container).getByText("方案.md")).toBeTruthy();
    });
    expect(forwardBtn.disabled).toBe(false);

    // 前进回到 /文档/历史归档
    fireEvent.click(forwardBtn);
    await waitFor(() => {
      expect(within(container).getByText("归档.md")).toBeTruthy();
    });
    expect(forwardBtn.disabled).toBe(true);

    // 点击两次上一级返回根目录，根目录时上一级自动禁用
    fireEvent.click(upBtn);
    await waitFor(() => {
      expect(within(container).getByText("方案.md")).toBeTruthy();
    });
    fireEvent.click(upBtn);
    await waitFor(() => {
      expect(within(content).getByText("空文件夹")).toBeTruthy();
    });
    expect(upBtn.disabled).toBe(true);

    // 点击刷新会重新请求当前目录并看到外部新增的文件
    const listCountBeforeRefresh = listSpy.mock.calls.length;
    await adapter.createFile("/新增文件.txt");
    fireEvent.click(refreshBtn);

    await waitFor(() => {
      expect(within(container).getByText("新增文件.txt")).toBeTruthy();
    });
    expect(listSpy.mock.calls.length).toBeGreaterThan(listCountBeforeRefresh);
  });

  it("点击面包屑上级目录可直接跳转并写入历史，深路径不挤压搜索框", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        一级目录: {
          二级目录: {
            三级目录: {
              四级目录: {
                五级目录: {
                  六级目录: {
                    "深层文件.txt": "deep",
                  },
                },
              },
            },
          },
        },
      },
    });
    const { container } = render(
      <FileExplorer
        adapter={adapter}
        initialPath="/一级目录/二级目录/三级目录/四级目录/五级目录/六级目录"
      />
    );

    await waitFor(() => {
      expect(within(container).getByText("深层文件.txt")).toBeTruthy();
    });

    const addressNav = within(container).getByRole("navigation", { name: "地址栏" });
    const currentCrumbBtn = within(addressNav).getByRole("button", { name: "六级目录" });
    const backBtn = within(container).getByRole("button", { name: "后退" }) as HTMLButtonElement;

    expect(currentCrumbBtn.getAttribute("aria-current")).toBe("page");
    expect(backBtn.disabled).toBe(true);

    // 点击当前目录面包屑不重复写入历史
    fireEvent.click(currentCrumbBtn);
    expect(backBtn.disabled).toBe(true);

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;

    // 点击上级目录“二级目录”直接跳转并压入历史
    fireEvent.click(within(addressNav).getByRole("button", { name: "二级目录" }));
    await waitFor(() => {
      expect(within(content).getByText("三级目录")).toBeTruthy();
    });
    expect(backBtn.disabled).toBe(false);

    // 点后退可回到刚才的六级目录
    fireEvent.click(backBtn);
    await waitFor(() => {
      expect(within(content).getByText("深层文件.txt")).toBeTruthy();
    });

    // 点击根目录“此电脑”直接跳回 /
    fireEvent.click(within(addressNav).getByRole("button", { name: "此电脑" }));
    await waitFor(() => {
      expect(within(content).getByText("一级目录")).toBeTruthy();
    });

    // 深路径下搜索框保持 shrink-0，地址栏基于 Breadcrumb 基础组件限制溢出截断
    const searchInput = within(container).getByRole("textbox", { name: "搜索" });
    expect(searchInput.closest(".we-explorer-search")?.className).toContain("we:shrink-0");
    expect(addressNav.getAttribute("data-slot")).toBe("breadcrumb");
    expect(addressNav.className).toContain("we:overflow-hidden");
    expect(addressNav.querySelector('[data-slot="breadcrumb-list"]')).toBeTruthy();
    expect(addressNav.querySelectorAll('[data-slot="breadcrumb-separator"]').length).toBe(0);
  });

  it("空目录在详细信息视图保留四列表头并居中提示，大图标视图同样提示且无表头", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        空文件夹: {},
      },
    });
    const { container } = render(<FileExplorer adapter={adapter} initialPath="/空文件夹" />);

    await waitFor(() => {
      expect(within(container).getByText("此文件夹为空。")).toBeTruthy();
    });
    expect(within(container).getByText("0 个项目")).toBeTruthy();

    // 详细信息视图下应保留表头
    const table = within(container).getByRole("table", { name: "文件列表" });
    expect(within(table).getByRole("columnheader", { name: "名称" })).toBeTruthy();
    expect(within(table).getByRole("columnheader", { name: "修改日期" })).toBeTruthy();
    expect(within(table).getByRole("columnheader", { name: "类型" })).toBeTruthy();
    expect(within(table).getByRole("columnheader", { name: "大小" })).toBeTruthy();
    expect(container.querySelectorAll("tbody tr")).toHaveLength(0);

    // 切换至大图标视图：不渲染表格表头，仍展示空目录提示
    fireEvent.click(within(container).getByRole("button", { name: "大图标" }));
    expect(within(container).queryByRole("table", { name: "文件列表" })).toBeNull();
    expect(within(container).getByText("此文件夹为空。")).toBeTruthy();
  });

  it("慢网络切目录显示加载提示、晚返回的旧目录不覆盖当前视图，连续刷新取消旧请求", async () => {
    const { adapter, pending } = createDeferredAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    // 初始加载中
    expect(within(container).getAllByText("正在加载...").length).toBeGreaterThanOrEqual(1);
    expect(pending).toHaveLength(1);
    expect(pending[0]?.path).toBe("/");

    pending[0]?.resolve({
      items: [
        { path: "/慢目录", name: "慢目录", kind: "directory" },
        { path: "/快目录", name: "快目录", kind: "directory" },
      ],
    });
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    await waitFor(() => {
      expect(within(content).getByText("慢目录")).toBeTruthy();
    });

    // 先进入“慢目录”，未返回时内容区展示加载中
    fireEvent.doubleClick(container.querySelector('tbody tr[data-path="/慢目录"]') as Element);
    await waitFor(() => {
      expect(within(container).getAllByText("正在加载...").length).toBeGreaterThanOrEqual(1);
    });
    const slowReq = pending[1];
    expect(slowReq?.path).toBe("/慢目录");

    // 不等“慢目录”返回，点击面包屑回根目录并立即进入“快目录”
    const addressNav = within(container).getByRole("navigation", { name: "地址栏" });
    fireEvent.click(within(addressNav).getByRole("button", { name: "此电脑" }));
    await waitFor(() => {
      expect(within(content).getByText("快目录")).toBeTruthy();
    });
    fireEvent.doubleClick(container.querySelector('tbody tr[data-path="/快目录"]') as Element);
    const fastReq = pending[2];
    expect(fastReq?.path).toBe("/快目录");

    // 快目录先返回，慢目录后返回：当前视图始终保持为快目录内容
    fastReq?.resolve({
      items: [{ path: "/快目录/fast.txt", name: "fast.txt", kind: "file", size: 12 }],
    });
    await waitFor(() => {
      expect(within(container).getByText("fast.txt")).toBeTruthy();
    });

    slowReq?.resolve({
      items: [{ path: "/慢目录/slow.txt", name: "slow.txt", kind: "file", size: 24 }],
    });
    await waitFor(() => {
      expect(within(container).getByText("fast.txt")).toBeTruthy();
    });
    expect(within(container).queryByText("slow.txt")).toBeNull();

    // 连续点击两次刷新，前一次刷新请求的 AbortSignal 被中止
    const refreshBtn = within(container).getByRole("button", { name: "刷新" });
    fireEvent.click(refreshBtn);
    const firstRefresh = pending[3];
    expect(firstRefresh?.signal?.aborted).toBe(false);

    fireEvent.click(refreshBtn);
    const secondRefresh = pending[4];
    expect(firstRefresh?.signal?.aborted).toBe(true);
    expect(secondRefresh?.signal?.aborted).toBe(false);

    secondRefresh?.resolve({
      items: [{ path: "/快目录/refreshed.txt", name: "refreshed.txt", kind: "file", size: 36 }],
    });
    await waitFor(() => {
      expect(within(container).getByText("refreshed.txt")).toBeTruthy();
    });
  });

  it("目录加载失败时显示可读错误提示与重试按钮，点击重试可恢复列表", async () => {
    let shouldFail = true;
    const listMock = vi.fn(async (): Promise<ListResult> => {
      if (shouldFail) {
        throw new FinderError("unknown", "服务器暂不可用");
      }
      return {
        items: [{ path: "/恢复文件.txt", name: "恢复文件.txt", kind: "file", size: 64 }],
      };
    });
    const adapter: FileSystemAdapter = { list: listMock };
    const { container } = render(<FileExplorer adapter={adapter} />);

    // 首次报错展示可读错误信息与重试按钮
    await waitFor(() => {
      expect(within(container).getByRole("alert").textContent).toBe("无法打开此文件夹：请稍后重试");
    });
    const retryBtn = within(container).getByRole("button", { name: "重试" });
    expect(retryBtn).toBeTruthy();

    // 解除错误后点击重试恢复目录内容
    shouldFail = false;
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(within(container).getByText("恢复文件.txt")).toBeTruthy();
    });
    expect(within(container).queryByRole("alert")).toBeNull();
    expect(listMock).toHaveBeenCalledTimes(2);
  });

  it("目录包含隐藏文件时，底部状态栏计数与列表实际可见项数保持一致", async () => {
    const adapter = new MemoryAdapter({
      seed: {
        ".env": "SECRET=1",
        ".gitkeep": "",
        "可见文档.txt": "hello",
        子目录: {},
      },
    });
    const { container } = render(<FileExplorer adapter={adapter} />);

    // 默认 showHidden 为 false：仅展示“子目录”和“可见文档.txt” 2 项
    await waitFor(() => {
      expect(within(container).getByText("2 个项目")).toBeTruthy();
    });

    const rows = container.querySelectorAll("tbody tr[data-path]");
    expect(rows).toHaveLength(2);
    expect(within(container).queryByText(".env")).toBeNull();
    expect(within(container).queryByText(".gitkeep")).toBeNull();
  });
});

describe("FileExplorer M2 第二批：鼠标点选、项目复选框、失焦态、状态栏与 onSelectionChange", () => {
  it("详细信息视图支持单击、Ctrl/Cmd 加选、Shift 连选、Ctrl+Shift 追加与空白区取消", async () => {
    const adapter = createDemoAdapter();
    const onSelectionChange = vi.fn<(items: FileItem[]) => void>();
    const { container } = render(
      <FileExplorer adapter={adapter} onSelectionChange={onSelectionChange} />
    );

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const rows = Array.from(container.querySelectorAll("tbody tr[data-path]"));
    expect(rows).toHaveLength(4);
    // 默认排序：["/文档", "/项目资料", "/说明.txt", "/这是一个非常非常长的文件名...pdf"]
    const [row0, row1, row2, row3] = rows as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    expect(row0.className).toContain("we:w-fit");

    // 单击第 1 项
    fireEvent.click(row0);
    expect(row0.getAttribute("data-selected")).toBe("true");
    expect(row0.getAttribute("data-focused")).toBe("true");
    expect(onSelectionChange).toHaveBeenLastCalledWith([
      expect.objectContaining({ path: "/文档" }),
    ]);

    // Shift 单击第 3 项：连选 0..2
    fireEvent.click(row2, { shiftKey: true });
    expect(row0.getAttribute("data-selected")).toBe("true");
    expect(row1.getAttribute("data-selected")).toBe("true");
    expect(row2.getAttribute("data-selected")).toBe("true");
    expect(row3.getAttribute("data-selected")).toBe("false");

    // Ctrl 单击第 2 项：取消第 2 项选中
    fireEvent.click(row1, { ctrlKey: true });
    expect(row0.getAttribute("data-selected")).toBe("true");
    expect(row1.getAttribute("data-selected")).toBe("false");
    expect(row2.getAttribute("data-selected")).toBe("true");

    // Cmd 单击第 4 项：加选第 4 项
    fireEvent.click(row3, { metaKey: true });
    expect(row3.getAttribute("data-selected")).toBe("true");

    // 点击滚动容器空白处清空选择
    const scrollContainer = container.querySelector(
      '[data-slot="details-viewport"]'
    ) as HTMLElement;
    fireEvent.click(scrollContainer);
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);
    expect(onSelectionChange).toHaveBeenLastCalledWith([]);
  });

  it("项目复选框可独立切换多选、双击不误打开文件，表头复选框支持全选与取消全选", async () => {
    const adapter = createDemoAdapter();
    const onOpenFile = vi.fn<(item: FileItem) => void>();
    const { container } = render(<FileExplorer adapter={adapter} onOpenFile={onOpenFile} />);

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const noteCheckbox = within(container).getByRole("checkbox", { name: "选择 说明.txt" });
    const folderCheckbox = within(container).getByRole("checkbox", { name: "选择 文档" });
    const selectAllCheckbox = within(container).getByRole("checkbox", { name: "全选" });

    // 勾选两项复选框：互相累加而不清空已选，表头全选复选框应呈半选态
    fireEvent.click(noteCheckbox);
    fireEvent.click(folderCheckbox);
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(2);
    expect(selectAllCheckbox.getAttribute("data-state")).toBe("indeterminate");

    // 双击复选框不会误触发 onOpenFile
    fireEvent.doubleClick(noteCheckbox);
    expect(onOpenFile).not.toHaveBeenCalled();

    // 点击表头全选复选框：全部 4 项选中
    fireEvent.click(selectAllCheckbox);
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(4);
    expect(selectAllCheckbox.getAttribute("data-state")).toBe("checked");

    // 再次点击表头全选复选框：取消全选
    fireEvent.click(selectAllCheckbox);
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);
    expect(selectAllCheckbox.getAttribute("data-state")).toBe("unchecked");
  });

  it("大图标视图支持点选、左上角复选框切换，并在切换视图时保留选中状态", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} defaultViewMode="large-icons" />);

    await waitFor(() => {
      expect(within(container).getByRole("list", { name: "文件列表" })).toBeTruthy();
    });

    const noteItem = container.querySelector('ul li[data-path="/说明.txt"]') as HTMLElement;
    const folderCheckbox = within(container).getByRole("checkbox", { name: "选择 文档" });

    fireEvent.click(noteItem);
    expect(noteItem.getAttribute("data-selected")).toBe("true");

    fireEvent.click(folderCheckbox);
    expect(container.querySelectorAll('ul li[data-selected="true"]')).toHaveLength(2);

    // 切回详细信息视图，原有 2 项选中保持不变
    fireEvent.click(within(container).getByRole("button", { name: "详细信息" }));
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(2);
  });

  it("状态栏严格按 Windows 11 规则显示单选/多选文案，且仅全为文件时显示累计大小", async () => {
    const adapter: FileSystemAdapter = {
      list: async () => ({
        items: [
          { path: "/目录", name: "目录", kind: "directory" },
          { path: "/预算表.xlsx", name: "预算表.xlsx", kind: "file", size: 48 * 1024 },
          { path: "/汇报.pptx", name: "汇报.pptx", kind: "file", size: 1024 * 1024 },
        ],
      }),
    };
    const { container } = render(<FileExplorer adapter={adapter} />);

    await waitFor(() => {
      expect(within(container).getByText("3 个项目")).toBeTruthy();
    });

    const dirRow = container.querySelector('tbody tr[data-path="/目录"]') as HTMLElement;
    const xlsxRow = container.querySelector('tbody tr[data-path="/预算表.xlsx"]') as HTMLElement;
    const pptxRow = container.querySelector('tbody tr[data-path="/汇报.pptx"]') as HTMLElement;
    const footer = container.querySelector("footer") as HTMLElement;

    // 选中 1 个文件：显示“选中 1 个项目” + “48.0 KB”
    fireEvent.click(xlsxRow);
    expect(footer.textContent).toContain("选中 1 个项目");
    expect(footer.textContent).toContain("48.0 KB");

    // 加选第 2 个文件：显示“已选择 2 个项目” + “1.05 MB”
    fireEvent.click(pptxRow, { ctrlKey: true });
    expect(footer.textContent).toContain("已选择 2 个项目");
    expect(footer.textContent).toContain("1.05 MB");

    // 再加选 1 个文件夹：混含目录后不再显示大小
    fireEvent.click(dirRow, { ctrlKey: true });
    expect(footer.textContent).toContain("已选择 3 个项目");
    expect(footer.textContent).not.toContain("MB");
    expect(footer.textContent).not.toContain("KB");

    // 仅选文件夹：显示“选中 1 个项目”，无大小
    fireEvent.click(dirRow);
    expect(footer.textContent).toContain("选中 1 个项目");
    expect(footer.textContent).not.toContain("B");
  });

  it("焦点移出组件后切换为失焦选中态，重新聚焦恢复激活选中态", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(
      <div>
        <button type="button">外部按钮</button>
        <FileExplorer adapter={adapter} />
      </div>
    );

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const explorerLayout = container.querySelector("[data-active]") as HTMLElement;
    const noteRow = container.querySelector('tbody tr[data-path="/说明.txt"]') as HTMLElement;
    const outsideButton = within(container).getByRole("button", { name: "外部按钮" });

    // 点击行后组件进入激活态，行使用激活蓝底
    fireEvent.click(noteRow);
    expect(explorerLayout.getAttribute("data-active")).toBe("true");
    expect(noteRow.className).toContain("we:bg-(--we-explorer-item-selected-bg)");

    // 将焦点移到组件外部按钮，组件切换为失焦态，行切为失焦灰底
    fireEvent.blur(explorerLayout, { relatedTarget: outsideButton });
    expect(explorerLayout.getAttribute("data-active")).toBe("false");
    expect(noteRow.className).toContain("we:bg-(--we-explorer-item-inactive-bg)");
  });
});

describe("FileExplorer M2 第三批：焦点框区分、拖拽框选、键盘导航与焦点隔离", () => {
  it("纯鼠标操作不显示 1px 黑色焦点框，按方向键后显示，再次鼠标点击收起", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const explorerLayout = container.querySelector("[data-active]") as HTMLElement;
    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    const row0 = container.querySelector('tbody tr[data-path="/文档"]') as HTMLElement;

    // 鼠标点选：激活态，不显示黑色焦点框
    fireEvent.pointerDown(row0);
    fireEvent.click(row0);
    expect(explorerLayout.getAttribute("data-focus-visible")).toBe("false");
    expect(row0.className).not.toContain("we:border-(--we-explorer-item-focus-border)");
    expect(row0.className).toContain("we:border-(--we-explorer-item-selected-border)");

    // 按下方向键：进入键盘焦点模式，新焦点行亮出黑色焦点框
    fireEvent.keyDown(content, { key: "ArrowDown" });
    const row1 = container.querySelector('tbody tr[data-path="/项目资料"]') as HTMLElement;
    expect(explorerLayout.getAttribute("data-focus-visible")).toBe("true");
    expect(row1.className).toContain("we:border-(--we-explorer-item-focus-border)");

    // 再次鼠标点击：黑框自动收起
    fireEvent.pointerDown(row0);
    fireEvent.click(row0);
    expect(explorerLayout.getAttribute("data-focus-visible")).toBe("false");
    expect(row0.className).not.toContain("we:border-(--we-explorer-item-focus-border)");
  });

  it("详细信息视图支持方向键、Shift 连选、Ctrl+方向键+Space、Home/End、Ctrl+A、Esc 与目录快捷键", async () => {
    const adapter = createDemoAdapter();
    const onOpenFile = vi.fn<(item: FileItem) => void>();
    const { container } = render(<FileExplorer adapter={adapter} onOpenFile={onOpenFile} />);

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    content.focus();

    // 无焦点时按 ArrowDown 选中第 1 项（/文档）
    fireEvent.keyDown(content, { key: "ArrowDown" });
    expect(
      container.querySelector('tbody tr[data-path="/文档"]')?.getAttribute("data-selected")
    ).toBe("true");

    // Shift+ArrowDown 连选前两项
    fireEvent.keyDown(content, { key: "ArrowDown", shiftKey: true });
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(2);

    // Ctrl+ArrowDown 只移焦点到第 3 项（/说明.txt），不改已选
    fireEvent.keyDown(content, { key: "ArrowDown", ctrlKey: true });
    const noteRow = container.querySelector('tbody tr[data-path="/说明.txt"]') as HTMLElement;
    expect(noteRow.getAttribute("data-focused")).toBe("true");
    expect(noteRow.getAttribute("data-selected")).toBe("false");

    // 按 Space 切换当前焦点项选中
    fireEvent.keyDown(content, { key: " " });
    expect(noteRow.getAttribute("data-selected")).toBe("true");
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(3);

    // End 跳到最后一项单选，Home 跳回第一项单选
    fireEvent.keyDown(content, { key: "End" });
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(1);
    fireEvent.keyDown(content, { key: "Home" });
    expect(
      container.querySelector('tbody tr[data-path="/文档"]')?.getAttribute("data-selected")
    ).toBe("true");

    // Ctrl+A 全选，Escape 取消选择
    fireEvent.keyDown(content, { key: "a", ctrlKey: true });
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(4);
    fireEvent.keyDown(content, { key: "Escape" });
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);

    // 选中单个文件夹按 Enter 进入，按 Backspace 返回上一级，按 Alt+ArrowRight 前进，Alt+ArrowLeft 后退
    fireEvent.keyDown(content, { key: "ArrowDown" });
    fireEvent.keyDown(content, { key: "Enter" });
    await waitFor(() => {
      expect(within(container).getByText("方案.md")).toBeTruthy();
    });

    // 在子目录按 ArrowDown 选第一个文件并按 Enter 触发 onOpenFile
    fireEvent.keyDown(content, { key: "ArrowDown" });
    fireEvent.keyDown(content, { key: "Enter" });
    expect(onOpenFile).toHaveBeenCalledTimes(1);

    // Backspace 返回根目录
    fireEvent.keyDown(content, { key: "Backspace" });
    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    // Alt+ArrowLeft 后退回 /文档，Alt+ArrowUp 回根目录
    fireEvent.keyDown(content, { key: "ArrowLeft", altKey: true });
    await waitFor(() => {
      expect(within(container).getByText("方案.md")).toBeTruthy();
    });
    fireEvent.keyDown(content, { key: "ArrowUp", altKey: true });
    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });
  });

  it("大图标视图支持二维网格左右上下方向键导航", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} defaultViewMode="large-icons" />);

    await waitFor(() => {
      expect(within(container).getByRole("list", { name: "文件列表" })).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    const list = within(container).getByRole("list", { name: "文件列表" });
    list.dataset.columns = "2";
    content.focus();

    // index 0 (/文档) -> ArrowRight -> index 1 (/项目资料) -> ArrowDown (+2) -> index 3 (长 PDF)
    fireEvent.keyDown(content, { key: "ArrowDown" });
    fireEvent.keyDown(content, { key: "ArrowRight" });
    expect(
      container.querySelector('ul li[data-path="/项目资料"]')?.getAttribute("data-selected")
    ).toBe("true");

    fireEvent.keyDown(content, { key: "ArrowDown" });
    expect(
      container
        .querySelector('ul li[data-path="/这是一个非常非常长的文件名用于测试换行与截断效果.pdf"]')
        ?.getAttribute("data-selected")
    ).toBe("true");

    fireEvent.keyDown(content, { key: "ArrowLeft" });
    expect(
      container.querySelector('ul li[data-path="/说明.txt"]')?.getAttribute("data-selected")
    ).toBe("true");
  });

  it("空白处拖拽框选可实时选中相交行、松手保留选中，拖动中按 Esc 取消并恢复原选中", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const viewport = container.querySelector('[data-slot="details-viewport"]') as HTMLElement;
    const thead = container.querySelector("thead") as HTMLElement;
    const rows = Array.from(container.querySelectorAll("tbody tr[data-path]")) as HTMLElement[];

    // 模拟真实布局坐标：viewport 宽 800 高 400，表头高 27px，4 行高度各 28px（位于 x: 0..616, y: 32..144）
    viewport.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 800,
        bottom: 400,
        width: 800,
        height: 400,
        x: 0,
        y: 0,
        toJSON: () => {},
      }) as DOMRect;
    thead.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 800,
        bottom: 27,
        width: 800,
        height: 27,
        x: 0,
        y: 0,
        toJSON: () => {},
      }) as DOMRect;
    rows.forEach((row, index) => {
      const top = 32 + index * 28;
      row.getBoundingClientRect = () =>
        ({
          left: 14,
          top,
          right: 616,
          bottom: top + 28,
          width: 602,
          height: 28,
          x: 14,
          y: top,
          toJSON: () => {},
        }) as DOMRect;
    });

    // 从行左侧 14px 留白边缘 (6, 40) 向右下 (80, 95) 拖动同样可直接起手框选
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 9, clientX: 6, clientY: 40 });
    fireEvent.pointerMove(window, { pointerId: 9, clientX: 80, clientY: 95 });
    expect(container.querySelector('[data-slot="marquee"]')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(3);
    fireEvent.pointerUp(window, { pointerId: 9, clientX: 80, clientY: 95 });
    fireEvent.click(viewport);
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(3);

    // 从右侧空白区 (700, 95) 向上拖到表头区域 (500, 5)：蓝框上边界应止于表头底边 27px，不覆盖表头
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, clientX: 700, clientY: 95 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 500, clientY: 5 });

    const marqueeEl = container.querySelector('[data-slot="marquee"]') as HTMLElement;
    expect(marqueeEl).toBeTruthy();
    expect(Number.parseFloat(marqueeEl.style.top)).toBe(27);
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(3);

    // 松手并触发紧随的 click：蓝框消失，3 行选中保留
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 500, clientY: 95 });
    fireEvent.click(viewport);
    expect(container.querySelector('[data-slot="marquee"]')).toBeNull();
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(3);

    // 再次框选并按 Esc 取消：恢复拖动前的 3 行选中状态
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 2, clientX: 700, clientY: 120 });
    fireEvent.pointerMove(window, { pointerId: 2, clientX: 500, clientY: 135 });
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(container.querySelector('[data-slot="marquee"]')).toBeNull();
    expect(container.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(3);
  });

  it("框选期间忽略后续触控指针，避免覆盖会话与泄漏窗口监听器；滚到底时停止自动滚动空转", async () => {
    const adapter = createDemoAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    await waitFor(() => {
      expect(within(container).getByText("说明.txt")).toBeTruthy();
    });

    const viewport = container.querySelector('[data-slot="details-viewport"]') as HTMLElement;
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      right: 800,
      bottom: 200,
      width: 800,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    Object.defineProperty(viewport, "scrollHeight", { value: 200, configurable: true });
    Object.defineProperty(viewport, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(viewport, "scrollTop", { value: 0, writable: true, configurable: true });

    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    const rafQueue: FrameRequestCallback[] = [];
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        rafQueue.push(cb);
        return rafQueue.length;
      });

    try {
      // 第一根指针在空白处按下
      fireEvent.pointerDown(viewport, { button: 0, pointerId: 10, clientX: 700, clientY: 100 });
      const addedAfterFirst = addSpy.mock.calls.length;

      // 第二根指针在空白处按下：应被忽略，不新增窗口监听器
      fireEvent.pointerDown(viewport, { button: 0, pointerId: 11, clientX: 720, clientY: 120 });
      expect(addSpy.mock.calls.length).toBe(addedAfterFirst);

      // 第一根指针拖到底部边缘外侧触发自动滚动调度
      fireEvent.pointerMove(window, { pointerId: 10, clientX: 700, clientY: 250 });
      expect(rafSpy).toHaveBeenCalledTimes(1);

      // 执行该帧回调：因 scrollHeight === clientHeight 无法继续滚动，不应再续约下一帧
      const tick = rafQueue.shift();
      tick?.(16);
      expect(rafSpy).toHaveBeenCalledTimes(1);

      // 第二根指针松手不应提前结束第一根指针的框选
      fireEvent.pointerUp(window, { pointerId: 11 });
      expect(container.querySelector('[data-slot="marquee"]')).not.toBeNull();

      // 第一根指针松手后正常结束并清理全部 4 个窗口监听器
      fireEvent.pointerUp(window, { pointerId: 10 });
      expect(container.querySelector('[data-slot="marquee"]')).toBeNull();
      expect(removeSpy.mock.calls.length).toBeGreaterThanOrEqual(4);
    } finally {
      addSpy.mockRestore();
      removeSpy.mockRestore();
      rafSpy.mockRestore();
    }
  });

  it("焦点在外部输入框或组件内部搜索框时不抢快捷键，双实例键盘操作完全隔离", async () => {
    const adapterA = createDemoAdapter();
    const adapterB = createDemoAdapter();
    const { getByTestId, getByLabelText } = render(
      <div>
        <input aria-label="外部输入框" />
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
      expect(within(instanceA).getByText("说明.txt")).toBeTruthy();
      expect(within(instanceB).getByText("说明.txt")).toBeTruthy();
    });

    // 1. 外部输入框按键不触发组件全选
    const externalInput = getByLabelText("外部输入框");
    externalInput.focus();
    fireEvent.keyDown(externalInput, { key: "a", ctrlKey: true });
    expect(instanceA.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);
    expect(instanceB.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);

    // 2. 实例 A 内部搜索框按键不触发实例 A 的列表选择
    const searchInputA = within(instanceA).getByRole("textbox", { name: "搜索" });
    searchInputA.focus();
    fireEvent.keyDown(searchInputA, { key: "ArrowDown" });
    expect(instanceA.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);

    // 3. 实例 A 主内容区按 Ctrl+A，不影响实例 B
    const contentA = instanceA.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    const text = editor.appendChild(document.createElement("span"));
    contentA.appendChild(editor);
    expect(fireEvent.keyDown(text, { key: "a", ctrlKey: true })).toBe(true);
    expect(instanceA.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);
    editor.remove();

    contentA.focus();
    fireEvent.keyDown(contentA, { key: "a", ctrlKey: true });
    expect(instanceA.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(4);
    expect(instanceB.querySelectorAll('tbody tr[data-selected="true"]')).toHaveLength(0);
  });
});

describe("包公开导出边界", () => {
  it("仅对外暴露公开组件，不再泄漏内部 useFinderStore 或 FinderProvider", () => {
    expect(FileExplorerModule.FileExplorer).toBe(FileExplorer);
    expect("useFinderStore" in FileExplorerModule).toBe(false);
    expect("useFinderStoreApi" in FileExplorerModule).toBe(false);
    expect("FinderProvider" in FileExplorerModule).toBe(false);
  });
});

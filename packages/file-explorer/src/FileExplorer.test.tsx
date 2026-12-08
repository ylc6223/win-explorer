// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import type { FileItem, FileSystemAdapter, ListResult } from "@win-explorer/core";
import { FinderError } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { WinBreadcrumb, type WinBreadcrumbItem } from "@win-explorer/ui";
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

    await waitFor(() => {
      expect(within(container).getByText("文档")).toBeTruthy();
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
      expect(within(container).getByText("历史归档")).toBeTruthy();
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
      expect(within(container).getByText("空文件夹")).toBeTruthy();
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

    // 点击上级目录“二级目录”直接跳转并压入历史
    fireEvent.click(within(addressNav).getByRole("button", { name: "二级目录" }));
    await waitFor(() => {
      expect(within(container).getByText("三级目录")).toBeTruthy();
    });
    expect(backBtn.disabled).toBe(false);

    // 点后退可回到刚才的六级目录
    fireEvent.click(backBtn);
    await waitFor(() => {
      expect(within(container).getByText("深层文件.txt")).toBeTruthy();
    });

    // 点击根目录“此电脑”直接跳回 /
    fireEvent.click(within(addressNav).getByRole("button", { name: "此电脑" }));
    await waitFor(() => {
      expect(within(container).getByText("一级目录")).toBeTruthy();
    });

    // 深路径下搜索框保持 shrink-0 且地址栏基于 Breadcrumb 原语具备截断约束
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
    await waitFor(() => {
      expect(within(container).getByText("慢目录")).toBeTruthy();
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
      expect(within(container).getByText("快目录")).toBeTruthy();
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
      expect(within(container).getByRole("alert").textContent).toContain("服务器暂不可用");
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
});

describe("WinBreadcrumb 封装层行为", () => {
  const sampleItems: WinBreadcrumbItem[] = [
    { id: "/", label: "此电脑" },
    { id: "/docs", label: "文档" },
    { id: "/docs/2026", label: "2026" },
    { id: "/docs/2026/final", label: "终版" },
  ];

  it("基于 shadcn Breadcrumb 原语渲染结构，点击上级触发回调，点击当前项不触发", () => {
    const onItemClick = vi.fn();
    const { container } = render(<WinBreadcrumb items={sampleItems} onItemClick={onItemClick} />);

    const nav = within(container).getByRole("navigation", { name: "面包屑导航" });
    expect(nav.getAttribute("data-slot")).toBe("breadcrumb");
    expect(nav.querySelector('[data-slot="breadcrumb-list"]')).toBeTruthy();
    expect(nav.querySelectorAll('[data-slot="breadcrumb-item"]')).toHaveLength(4);
    expect(nav.querySelectorAll('[data-slot="breadcrumb-separator"]')).toHaveLength(3);

    // 点击当前最后一项不触发回调
    const currentBtn = within(nav).getByRole("button", { name: "终版" });
    expect(currentBtn.getAttribute("aria-current")).toBe("page");
    fireEvent.click(currentBtn);
    expect(onItemClick).not.toHaveBeenCalled();

    // 点击上级项触发回调并传回原条目和索引
    fireEvent.click(within(nav).getByRole("button", { name: "文档" }));
    expect(onItemClick).toHaveBeenCalledTimes(1);
    expect(onItemClick).toHaveBeenCalledWith(sampleItems[1], 1);
  });

  it("超出最大可见段数时将前置祖先收进省略号按钮，并支持分隔箭头点击扩展", () => {
    const onOverflowClick = vi.fn();
    const onSeparatorClick = vi.fn();
    const { container } = render(
      <WinBreadcrumb
        items={sampleItems}
        maxVisibleItems={2}
        onOverflowClick={onOverflowClick}
        onSeparatorClick={onSeparatorClick}
      />
    );

    const nav = within(container).getByRole("navigation", { name: "面包屑导航" });
    // 前两项被折叠进省略号按钮，末尾两项可见
    expect(within(nav).queryByRole("button", { name: "此电脑" })).toBeNull();
    expect(within(nav).queryByRole("button", { name: "文档" })).toBeNull();
    expect(within(nav).getByRole("button", { name: "2026" })).toBeTruthy();
    expect(within(nav).getByRole("button", { name: "终版" })).toBeTruthy();

    const overflowBtn = within(nav).getByRole("button", { name: "更多路径" });
    expect(overflowBtn.querySelector('[data-slot="breadcrumb-ellipsis"]')).toBeTruthy();
    fireEvent.click(overflowBtn);
    expect(onOverflowClick).toHaveBeenCalledTimes(1);
    expect(onOverflowClick).toHaveBeenCalledWith(sampleItems.slice(0, 2));

    // 分隔箭头按钮可交互并传回对应项和原始索引
    const chevronBtn = within(nav).getByRole("button", { name: "展开 2026" });
    fireEvent.click(chevronBtn);
    expect(onSeparatorClick).toHaveBeenCalledTimes(1);
    expect(onSeparatorClick).toHaveBeenCalledWith(sampleItems[2], 2);
  });
});

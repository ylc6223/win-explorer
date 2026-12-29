import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LubanFileExplorer } from "../src";

afterEach(cleanup);

function createNestedFixture() {
  const adapter = new MemoryAdapter({
    seed: {
      docs: {
        sub: {
          "deep.txt": "deep-content",
        },
        "guide.md": "guide-content",
        "readme.txt": "readme-content",
      },
      media: {
        "photo.png": "img",
      },
      "root-a.txt": "aaa",
      "root-b.txt": "bbb",
    },
  });

  const origList = adapter.list.bind(adapter);
  const listSpy = vi.spyOn(adapter, "list").mockImplementation(async (path, opts) => {
    const result = await origList(path, opts);
    return {
      ...result,
      items: result.items.map((item) => {
        if (item.path === "/docs/guide.md") {
          return { ...item, size: 4096 };
        }
        if (item.path === "/docs/readme.txt") {
          return { ...item, size: 1024 };
        }
        if (item.path === "/root-a.txt") {
          return { ...item, size: 2048 };
        }
        if (item.path === "/root-b.txt") {
          return { ...item, size: 8192 };
        }
        return item;
      }),
    };
  });

  return { adapter, listSpy };
}

async function selectLayoutMode(label: string) {
  const layoutBtn = screen.getByRole("button", { name: "布局" });
  fireEvent.pointerDown(layoutBtn, { button: 0, ctrlKey: false });
  const item = await screen.findByRole("menuitemradio", { name: label });
  fireEvent.click(item);
}

describe("LubanFileExplorer 分栏视图（Miller Columns）", () => {
  it("支持通过命令栏布局下拉切换到分栏视图，且文件夹显示右箭头", async () => {
    const { adapter } = createNestedFixture();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultViewMode="medium-icons" />
    );

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    await selectLayoutMode("分栏");

    const columnsView = container.querySelector('[data-slot="columns-view"]');
    expect(columnsView).toBeTruthy();
    expect(container.querySelectorAll('[data-slot="columns-pane"]')).toHaveLength(1);

    const docsRow = container.querySelector('li[data-path="/docs"]') as HTMLElement;
    const rootFileRow = container.querySelector('li[data-path="/root-a.txt"]') as HTMLElement;
    expect(docsRow.querySelector('[data-luban-icon="column-chevron"]')).toBeTruthy();
    expect(rootFileRow.querySelector('[data-luban-icon="column-chevron"]')).toBeNull();
  });

  it("支持通过空白处右键布局子菜单切换到分栏视图", async () => {
    const { adapter } = createNestedFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="list" />);

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    const contextArea = container.querySelector(
      '[data-slot="explorer-context-area"]'
    ) as HTMLElement;
    fireEvent.contextMenu(contextArea);

    const layoutSubTrigger = await screen.findByRole("menuitem", { name: "布局" });
    fireEvent.pointerMove(layoutSubTrigger);
    fireEvent.click(layoutSubTrigger);

    const columnsRadio = await screen.findByRole("menuitemradio", { name: "分栏" });
    fireEvent.click(columnsRadio);

    expect(container.querySelector('[data-slot="columns-view"]')).toBeTruthy();
  });

  it("单击文件夹展开子列，单击普通文件收起更深列并联动右侧预览面板", async () => {
    const { adapter } = createNestedFixture();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultViewMode="columns" defaultPreviewOpen />
    );

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    // 展开第 2 列（/docs）
    fireEvent.click(container.querySelector('li[data-path="/docs"]') as HTMLElement);
    await waitFor(() => {
      expect(container.querySelector('[data-column-path="/docs"]')).toBeTruthy();
      expect(screen.getByText("sub")).toBeTruthy();
    });

    // 展开第 3 列（/docs/sub）
    fireEvent.click(container.querySelector('li[data-path="/docs/sub"]') as HTMLElement);
    await waitFor(() => {
      expect(container.querySelector('[data-column-path="/docs/sub"]')).toBeTruthy();
      expect(screen.getByText("deep.txt")).toBeTruthy();
    });
    expect(container.querySelectorAll('[data-slot="columns-pane"]')).toHaveLength(3);

    // 祖先目录保持展开链路标记
    expect(container.querySelector('li[data-path="/docs"]')?.getAttribute("data-expanded")).toBe(
      "true"
    );
    expect(
      container.querySelector('li[data-path="/docs/sub"]')?.getAttribute("data-expanded")
    ).toBe("true");

    // 单击第 2 列的普通文件 guide.md：第 3 列收起，右侧预览面板联动展示
    fireEvent.click(container.querySelector('li[data-path="/docs/guide.md"]') as HTMLElement);
    await waitFor(() => {
      expect(container.querySelectorAll('[data-slot="columns-pane"]')).toHaveLength(2);
    });
    expect(container.querySelector('[data-column-path="/docs/sub"]')).toBeNull();

    const previewPane = container.querySelector('[data-slot="preview-pane"]') as HTMLElement;
    expect(within(previewPane).getByRole("heading", { name: "guide.md" })).toBeTruthy();
  });

  it("支持方向键上下移动与左右切列", async () => {
    const { adapter } = createNestedFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="columns" />);

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    const content = container.querySelector('[data-slot="explorer-content"]') as HTMLElement;
    fireEvent.click(container.querySelector('li[data-path="/docs"]') as HTMLElement);

    await waitFor(() => {
      expect(screen.getByText("sub")).toBeTruthy();
      expect(screen.getByText("guide.md")).toBeTruthy();
    });

    // ArrowRight 进入 /docs 子列第 1 项（目录优先 -> sub）
    fireEvent.keyDown(content, { key: "ArrowRight" });
    await waitFor(() => {
      expect(
        container.querySelector('li[data-path="/docs/sub"]')?.getAttribute("data-selected")
      ).toBe("true");
    });

    // ArrowDown 移到同列第 2 项（guide.md）
    fireEvent.keyDown(content, { key: "ArrowDown" });
    expect(
      container.querySelector('li[data-path="/docs/guide.md"]')?.getAttribute("data-selected")
    ).toBe("true");

    // ArrowLeft 返回父列 /docs
    fireEvent.keyDown(content, { key: "ArrowLeft" });
    expect(container.querySelector('li[data-path="/docs"]')?.getAttribute("data-selected")).toBe(
      "true"
    );
  });

  it("支持非首列多选并正确弹出条目右键菜单", async () => {
    const { adapter } = createNestedFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="columns" />);

    await waitFor(() => {
      expect(screen.getByText("docs")).toBeTruthy();
    });

    fireEvent.click(container.querySelector('li[data-path="/docs"]') as HTMLElement);
    await waitFor(() => {
      expect(screen.getByText("guide.md")).toBeTruthy();
      expect(screen.getByText("readme.txt")).toBeTruthy();
    });

    const guideRow = container.querySelector('li[data-path="/docs/guide.md"]') as HTMLElement;
    const readmeRow = container.querySelector('li[data-path="/docs/readme.txt"]') as HTMLElement;

    // 多选（单击 guide.md + Ctrl 单击 readme.txt）
    fireEvent.click(guideRow);
    fireEvent.click(readmeRow, { ctrlKey: true });
    expect(guideRow.getAttribute("data-selected")).toBe("true");
    expect(readmeRow.getAttribute("data-selected")).toBe("true");

    // 在非首列条目上右键弹出条目菜单（包含快捷操作条与“复制文件地址”）
    fireEvent.contextMenu(guideRow);
    expect(await screen.findByRole("menuitem", { name: "打开" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "复制文件地址" })).toBeTruthy();
    expect(document.querySelector('[data-slot="context-menu-quick-bar"]')).toBeTruthy();
  });

  it("从分栏视图切回详细信息视图时保留排序规则与选中状态", async () => {
    const { adapter } = createNestedFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("root-a.txt")).toBeTruthy();
    });

    // 先在详细信息视图按大小降序排序（root-b 8KB 在 root-a 2KB 前）
    fireEvent.click(screen.getByRole("button", { name: "大小" }));
    fireEvent.click(container.querySelector('[data-path="/root-b.txt"]') as HTMLElement);

    // 切到分栏视图
    await selectLayoutMode("分栏");
    const rootOrderInColumns = Array.from(
      container.querySelectorAll('[data-column-index="0"] li[data-path]')
    ).map((el) => el.getAttribute("data-path"));
    expect(rootOrderInColumns).toEqual(["/media", "/docs", "/root-b.txt", "/root-a.txt"]);
    expect(
      container.querySelector('li[data-path="/root-b.txt"]')?.getAttribute("data-selected")
    ).toBe("true");

    // 再切回详细信息视图，排序与选中保持一致
    await selectLayoutMode("详细信息");
    const rootOrderInDetails = Array.from(container.querySelectorAll("[data-path]")).map((el) =>
      el.getAttribute("data-path")
    );
    expect(rootOrderInDetails).toEqual(["/media", "/docs", "/root-b.txt", "/root-a.txt"]);
    expect(
      container.querySelector('[data-path="/root-b.txt"]')?.getAttribute("data-selected")
    ).toBe("true");
  });
});

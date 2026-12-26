import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LubanFileExplorer, type LubanFileMeta } from "../src";

afterEach(cleanup);

function createFixture() {
  const adapter = new MemoryAdapter({
    seed: {
      empty: {},
      alpha: { "nested.txt": "nested" },
      "beta.png": "image-bytes",
      "zeta.pdf": "pdf-bytes",
      "gamma.txt": "gamma",
    },
  });

  const origList = adapter.list.bind(adapter);
  adapter.list = async (path, opts) => {
    const result = await origList(path, opts);
    return {
      ...result,
      items: result.items.map((item) => {
        if (item.path === "/beta.png") {
          const meta: Record<string, unknown> = {
            resolution: "1920 × 1080",
            previewDetails: [
              { label: "色彩空间", value: "sRGB" },
              { label: "空字段", value: "" },
            ],
          } satisfies LubanFileMeta;
          return {
            ...item,
            mimeType: "image/png",
            thumbnailUrl: "data:image/png;base64,iVBORw0KGgo=",
            size: 2048,
            modifiedAt: Date.UTC(2026, 5, 10, 8, 30),
            createdAt: Date.UTC(2026, 5, 1, 9, 0),
            meta,
          };
        }
        if (item.path === "/zeta.pdf") {
          return {
            ...item,
            size: 4096,
            modifiedAt: Date.UTC(2026, 5, 12, 10, 0),
          };
        }
        if (item.path === "/gamma.txt") {
          return {
            ...item,
            size: 1024,
            modifiedAt: Date.UTC(2026, 5, 8, 12, 0),
          };
        }
        return item;
      }),
    };
  };

  return adapter;
}

async function selectLayoutMode(label: string) {
  const layoutBtn = screen.getByRole("button", { name: "布局" });
  fireEvent.pointerDown(layoutBtn, { button: 0, ctrlKey: false });
  const item = await screen.findByRole("menuitemradio", { name: label });
  fireEvent.click(item);
}

describe("LubanFileExplorer 五种内容视图与排序", () => {
  it("通过布局下拉切换五种视图，并保留当前排序和选中状态", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} defaultViewMode="details" />);

    await waitFor(() => {
      expect(screen.getByText("beta.png")).toBeTruthy();
    });

    // 状态栏显示总数
    expect(container.querySelector('[data-slot="status-bar"]')?.textContent).toContain(
      "5 个项目文件"
    );

    // 选中 beta.png
    const betaRow = container.querySelector('[data-path="/beta.png"]') as HTMLElement;
    fireEvent.click(betaRow);
    expect(betaRow.getAttribute("data-selected")).toBe("true");
    expect(container.querySelector('[data-slot="status-bar"]')?.textContent).toContain(
      "已选择 1 项"
    );

    // 在详细信息视图点击“大小”列头降序排序（目录优先且按降序排在最前：empty -> alpha，之后 zeta 4KB -> beta 2KB -> gamma 1KB）
    fireEvent.click(screen.getByRole("button", { name: "大小" }));
    const getOrder = () =>
      Array.from(container.querySelectorAll("[data-path]")).map((el) =>
        el.getAttribute("data-path")
      );
    expect(getOrder()).toEqual(["/empty", "/alpha", "/zeta.pdf", "/beta.png", "/gamma.txt"]);

    // 依次切换到大图标、中图标、小图标、列表视图，校验槽位、排序与选中态保持不变
    await selectLayoutMode("大图标");
    expect(container.querySelector('[data-slot="large-icons-view"]')).not.toBeNull();
    expect(getOrder()).toEqual(["/empty", "/alpha", "/zeta.pdf", "/beta.png", "/gamma.txt"]);
    expect(container.querySelector('[data-path="/beta.png"]')?.getAttribute("data-selected")).toBe(
      "true"
    );

    await selectLayoutMode("中图标");
    expect(container.querySelector('[data-slot="medium-icons-view"]')).not.toBeNull();
    expect(container.querySelector('[data-path="/beta.png"]')?.getAttribute("data-selected")).toBe(
      "true"
    );

    await selectLayoutMode("小图标");
    expect(container.querySelector('[data-slot="small-icons-view"]')).not.toBeNull();
    expect(container.querySelector('[data-path="/beta.png"]')?.getAttribute("data-selected")).toBe(
      "true"
    );

    await selectLayoutMode("列表");
    expect(container.querySelector('[data-slot="list-view"]')).not.toBeNull();
    expect(getOrder()).toEqual(["/empty", "/alpha", "/zeta.pdf", "/beta.png", "/gamma.txt"]);
    expect(container.querySelector('[data-path="/beta.png"]')?.getAttribute("data-selected")).toBe(
      "true"
    );

    // 再次切回详细信息并再次点击“大小”切换为升序
    await selectLayoutMode("详细信息");
    expect(container.querySelector('[data-slot="details-view"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "大小" }));
    expect(getOrder()).toEqual(["/alpha", "/empty", "/gamma.txt", "/beta.png", "/zeta.pdf"]);
  });

  it("空目录展示提示，加载出错展示重试按钮且点击后可恢复", async () => {
    const adapter = createFixture();
    const { container } = render(<LubanFileExplorer adapter={adapter} initialPath="/empty" />);

    await waitFor(() => {
      expect(screen.getByText("此文件夹为空")).toBeTruthy();
    });
    expect(container.querySelector('[data-slot="status-bar"]')?.textContent).toContain(
      "0 个项目文件"
    );

    // 模拟首次加载失败，点击重试后恢复
    let shouldFail = true;
    const flakyAdapter = new MemoryAdapter({ seed: { "ok.txt": "ok" } });
    const rawList = flakyAdapter.list.bind(flakyAdapter);
    flakyAdapter.list = vi.fn(async (path, opts) => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error("network down");
      }
      return rawList(path, opts);
    });

    const second = render(<LubanFileExplorer key="flaky" adapter={flakyAdapter} />);
    const retryBtn = await within(second.container).findByRole("button", { name: "重试" });
    fireEvent.click(retryBtn);
    await waitFor(() => {
      expect(within(second.container).getByText("ok.txt")).toBeTruthy();
    });
  });
});

describe("LubanFileExplorer 右侧预览与详情面板", () => {
  it("支持空选提示、图片缩略图、meta 扩展字段展示，并过滤空值与 undefined", async () => {
    const adapter = createFixture();
    const { container } = render(
      <LubanFileExplorer adapter={adapter} defaultPreviewOpen defaultViewMode="details" />
    );

    const previewPane = container.querySelector('[data-slot="preview-pane"]') as HTMLElement;
    expect(previewPane).not.toBeNull();
    expect(within(previewPane).getByText("选择一个文件或文件夹以查看预览和详情")).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText("beta.png")).toBeTruthy();
    });

    // 单选带缩略图和 meta 扩展字段的图片文件
    fireEvent.click(container.querySelector('[data-path="/beta.png"]') as HTMLElement);
    const img = within(previewPane).getByAltText("beta.png") as HTMLImageElement;
    expect(img.getAttribute("src")).toContain("data:image/png;base64");
    expect(within(previewPane).getByText("分辨率")).toBeTruthy();
    expect(within(previewPane).getByText("1920 × 1080")).toBeTruthy();
    expect(within(previewPane).getByText("色彩空间")).toBeTruthy();
    expect(within(previewPane).getByText("sRGB")).toBeTruthy();
    expect(within(previewPane).queryByText("空字段")).toBeNull();
    expect(previewPane.textContent).not.toContain("undefined");

    // 切换到无 resolution 的普通文件，不显示空的“分辨率”标签
    fireEvent.click(container.querySelector('[data-path="/gamma.txt"]') as HTMLElement);
    expect(within(previewPane).queryByText("分辨率")).toBeNull();
    expect(within(previewPane).queryByText("色彩空间")).toBeNull();
    expect(previewPane.textContent).not.toContain("undefined");
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type CommandBarMetrics,
  computeCommandOverflowIds,
  readCommandBarMetrics,
} from "../src/components/command-bar/CommandBar";
import { FileExplorer } from "../src/index";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function createBaseMemoryAdapter() {
  return new MemoryAdapter({
    seed: {
      Documents: {
        "report.docx": "doc",
        "budget.xlsx": "xls",
      },
      "readme.md": "root-readme",
      "photo.jpg": "img",
    },
  });
}

function openRadixMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  fireEvent.click(trigger);
}

describe("M4 第三批：外部驱动搜索框与窄屏命令栏溢出", () => {
  it("适配器未实现 search 时，搜索框禁用置灰，且 Ctrl/Cmd+F 不聚焦", async () => {
    const base = createBaseMemoryAdapter();
    const noSearchAdapter: FileSystemAdapter = {
      list: base.list.bind(base),
      stat: base.stat?.bind(base),
    };

    const { container } = render(<FileExplorer adapter={noSearchAdapter} initialPath="/" />);
    await within(container).findByText("readme.md");

    const searchInput = within(container).getByRole<HTMLInputElement>("textbox", { name: "搜索" });
    expect(searchInput.disabled).toBe(true);
    expect(searchInput.placeholder).toBe("当前数据源不支持搜索");

    const content = container.querySelector<HTMLElement>('[data-slot="explorer-content"]');
    expect(content).toBeTruthy();
    if (content) {
      content.focus();
      fireEvent.keyDown(content, { key: "f", ctrlKey: true });
      expect(document.activeElement).not.toBe(searchInput);
      fireEvent.keyDown(content, { key: "f", metaKey: true });
      expect(document.activeElement).not.toBe(searchInput);
    }
  });

  it("适配器实现 search 时，支持防抖调用外部搜索、空结果提示、清空/Esc 还原与 Ctrl+F 聚焦", async () => {
    const base = createBaseMemoryAdapter();
    const searchSpy = vi.fn(
      async (
        query: string,
        opts?: { path?: string; signal?: AbortSignal }
      ): Promise<FileItem[]> => {
        const res = await base.list(opts?.path ?? "/");
        return res.items.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()));
      }
    );
    const searchableAdapter: FileSystemAdapter = {
      list: base.list.bind(base),
      stat: base.stat?.bind(base),
      search: searchSpy,
    };

    const { container } = render(<FileExplorer adapter={searchableAdapter} initialPath="/" />);
    await within(container).findByText("readme.md");

    const searchInput = within(container).getByRole<HTMLInputElement>("textbox", { name: "搜索" });
    expect(searchInput.disabled).toBe(false);

    // 按 Ctrl+F 聚焦搜索框
    const content = container.querySelector<HTMLElement>('[data-slot="explorer-content"]');
    expect(content).toBeTruthy();
    if (content) {
      fireEvent.keyDown(content, { key: "f", ctrlKey: true });
    }
    expect(document.activeElement).toBe(searchInput);

    // 输入关键词，等待防抖完成并展示匹配项
    fireEvent.change(searchInput, { target: { value: "readme" } });
    expect(within(container).getAllByText("正在搜索...").length).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith("readme", expect.objectContaining({ path: "/" }));
      expect(within(container).getByText("readme.md")).toBeTruthy();
      expect(within(container).queryByText("photo.jpg")).toBeNull();
      expect(within(container).getByText("1 个项目")).toBeTruthy();
    });

    // 输入无匹配关键词，详细信息视图保留表头并提示无匹配项
    fireEvent.change(searchInput, { target: { value: "zzzz-not-found" } });
    await waitFor(() => {
      expect(within(container).getByText("没有与搜索条件匹配的项。")).toBeTruthy();
      expect(within(container).getByText("0 个项目")).toBeTruthy();
    });

    // 点击清空按钮立即恢复完整列表
    const clearBtn = within(container).getByRole("button", { name: "清空搜索" });
    fireEvent.click(clearBtn);
    await waitFor(() => {
      expect(searchInput.value).toBe("");
      expect(within(container).getByText("photo.jpg")).toBeTruthy();
      expect(within(container).getByText("3 个项目")).toBeTruthy();
    });

    // 再次输入后按 Esc 退出搜索
    fireEvent.change(searchInput, { target: { value: "photo" } });
    await waitFor(() => {
      expect(within(container).queryByText("readme.md")).toBeNull();
    });
    fireEvent.keyDown(searchInput, { key: "Escape" });
    await waitFor(() => {
      expect(searchInput.value).toBe("");
      expect(within(container).getByText("readme.md")).toBeTruthy();
    });
  });

  it("搜索失败时弹出轻量错误提示，并保留原目录列表不冲掉当前内容", async () => {
    const base = createBaseMemoryAdapter();
    const searchableAdapter: FileSystemAdapter = {
      list: base.list.bind(base),
      stat: base.stat?.bind(base),
      search: async () => {
        throw new Error("搜索服务暂时不可用");
      },
    };

    const { container } = render(<FileExplorer adapter={searchableAdapter} initialPath="/" />);
    await within(container).findByText("readme.md");

    const searchInput = within(container).getByRole<HTMLInputElement>("textbox", { name: "搜索" });
    fireEvent.change(searchInput, { target: { value: "not-matched" } });

    await waitFor(() => {
      expect(within(container).getByText("搜索失败：请稍后重试")).toBeTruthy();
    });
    // 原目录列表保持完整，不变成空白报错页也不退化为本地筛选
    expect(within(container).getByText("readme.md")).toBeTruthy();
    expect(within(container).getByText("photo.jpg")).toBeTruthy();
    expect(searchInput.value).toBe("not-matched");
  });

  it("切换目录时自动清空旧目录的搜索关键词", async () => {
    const base = createBaseMemoryAdapter();
    const searchableAdapter: FileSystemAdapter = {
      list: base.list.bind(base),
      stat: base.stat?.bind(base),
      search: async (query, opts) => {
        const res = await base.list(opts?.path ?? "/");
        return res.items.filter((item) => item.name.includes(query));
      },
    };

    const { container } = render(<FileExplorer adapter={searchableAdapter} initialPath="/" />);
    const main = container.querySelector("main") as HTMLElement;
    await within(main).findByText("Documents");

    const searchInput = within(container).getByRole<HTMLInputElement>("textbox", { name: "搜索" });
    fireEvent.change(searchInput, { target: { value: "Documents" } });
    await waitFor(() => {
      expect(within(main).getByText("Documents")).toBeTruthy();
      expect(within(main).queryByText("readme.md")).toBeNull();
    });

    // 双击进入 Documents 目录后，搜索框自动清空并显示新目录完整内容
    fireEvent.doubleClick(within(main).getByText("Documents"));
    await waitFor(() => {
      expect(searchInput.value).toBe("");
      expect(within(main).getByText("report.docx")).toBeTruthy();
      expect(within(main).getByText("budget.xlsx")).toBeTruthy();
    });
  });

  it("computeCommandOverflowIds 按从右往左顺序依次收纳命令按钮", () => {
    const metrics: CommandBarMetrics = {
      inset: 7,
      gap: 8,
      labelWidth: 85,
      iconWidth: 40,
      dividerWidth: 1,
      overflowWidth: 48,
    };
    const compute = (width: number) => computeCommandOverflowIds(width, metrics);
    expect(compute(0)).toEqual([]);
    expect(compute(800)).toEqual([]);
    expect(compute(550)).toEqual(["view"]);
    expect(compute(450)).toEqual(["view", "sort"]);
    expect(compute(360)).toEqual(["view", "sort", "delete"]);
    expect(compute(340)).toEqual(["view", "sort", "delete", "rename"]);
    expect(compute(160)).toEqual(["view", "sort", "delete", "rename", "paste", "copy", "cut"]);
    // 按钮变宽后，同样的宽度要收纳更多按钮
    expect(computeCommandOverflowIds(550, { ...metrics, iconWidth: 60 })).toEqual(["view", "sort"]);
  });

  it("readCommandBarMetrics 从 CSS 变量读取尺寸，变量缺失时返回 null", () => {
    const el = document.createElement("div");
    document.body.append(el);
    expect(readCommandBarMetrics(el)).toBeNull();

    el.style.setProperty("--we-explorer-command-inset", "7px");
    el.style.setProperty("--we-explorer-command-button-gap", "8px");
    el.style.setProperty("--we-explorer-command-label-width", "85px");
    el.style.setProperty("--we-explorer-command-icon-width", "40px");
    el.style.setProperty("--we-explorer-command-divider-width", "1px");
    el.style.setProperty("--we-explorer-command-overflow-width", "48px");
    expect(readCommandBarMetrics(el)).toEqual({
      inset: 7,
      gap: 8,
      labelWidth: 85,
      iconWidth: 40,
      dividerWidth: 1,
      overflowWidth: 48,
    });
    el.remove();
  });

  it("命令栏变窄时自动收纳按钮进 ... 菜单，可正常触发操作，拉宽后自动还原", async () => {
    let commandBarWidth = 360;
    const observerCallbacks: Array<() => void> = [];

    class MockResizeObserver {
      private readonly cb: () => void;
      constructor(cb: ResizeObserverCallback) {
        this.cb = () => cb([], this as unknown as ResizeObserver);
        observerCallbacks.push(this.cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {
        const idx = observerCallbacks.indexOf(this.cb);
        if (idx >= 0) observerCallbacks.splice(idx, 1);
      }
    }

    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get(this: HTMLElement) {
        if (this.dataset.slot === "command-bar") {
          return commandBarWidth;
        }
        return origClientWidth?.get ? origClientWidth.get.call(this) : 0;
      },
    });

    // jsdom 不加载样式表，这里把 explorer.css 里命令栏的尺寸变量原样注入
    const commandVars = readFileSync(
      resolve(__dirname, "../src/styles/explorer.css"),
      "utf8"
    ).match(/--we-explorer-command-[\w-]+:\s*[^;]+;/g);
    expect(commandVars?.length).toBeGreaterThan(0);
    const style = document.createElement("style");
    style.textContent = `[data-slot="command-bar"] { ${commandVars?.join(" ")} }`;
    document.head.append(style);

    try {
      const adapter = createBaseMemoryAdapter();
      const { container } = render(<FileExplorer adapter={adapter} initialPath="/" />);
      await within(container).findByText("readme.md");

      const commandBar = container.querySelector<HTMLElement>('[data-slot="command-bar"]');
      expect(commandBar).toBeTruthy();
      if (!commandBar) return;

      // 420px 宽度下，查看、排序、删除应被收纳，主栏不再渲染它们，“查看更多”按钮启用
      expect(within(commandBar).queryByRole("button", { name: "查看" })).toBeNull();
      expect(within(commandBar).queryByRole("button", { name: "排序" })).toBeNull();
      expect(within(commandBar).queryByRole("button", { name: "删除" })).toBeNull();

      const moreBtn = within(commandBar).getByRole<HTMLButtonElement>("button", {
        name: "查看更多",
      });
      expect(moreBtn.disabled).toBe(false);

      // 选中一个文件后打开 “...” 菜单并点击被收纳的“删除”项，能正常弹出删除确认框
      fireEvent.click(within(container).getByText("readme.md"));
      openRadixMenu(moreBtn);

      const deleteMenuItem = await screen.findByRole("menuitem", { name: /删除/ });
      expect(screen.getByRole("menuitem", { name: "排序" })).toBeTruthy();
      expect(screen.getByRole("menuitem", { name: "查看" })).toBeTruthy();

      fireEvent.click(deleteMenuItem);
      const dialog = await screen.findByRole("dialog");
      expect(dialog).toBeTruthy();
      fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });

      // 容器拉宽到 800px 后，按钮全部还原回主栏，“查看更多”回到禁用态
      commandBarWidth = 800;
      act(() => {
        for (const cb of [...observerCallbacks]) cb();
      });

      expect(within(commandBar).getByRole("button", { name: "查看" })).toBeTruthy();
      expect(within(commandBar).getByRole("button", { name: "排序" })).toBeTruthy();
      expect(within(commandBar).getByRole("button", { name: "删除" })).toBeTruthy();
      expect(
        within(commandBar).getByRole<HTMLButtonElement>("button", { name: "查看更多" }).disabled
      ).toBe(true);
    } finally {
      if (origClientWidth) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
      }
      style.remove();
      vi.unstubAllGlobals();
    }
  });
});

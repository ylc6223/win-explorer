// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAncestorPaths } from "../src/components/sidebar/SidebarNav";
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  clampSidebarWidth,
} from "../src/hooks/useSidebarResize";
import { FileExplorer } from "../src/index";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function createNestedAdapter() {
  return new MemoryAdapter({
    seed: {
      项目资料: {
        "2026": {
          设计稿: {
            终版: {
              "定稿.fig": "fig",
            },
          },
          "预算.xlsx": "xlsx",
        },
        "说明.txt": "readme",
      },
      空目录: {},
      "根目录文件.md": "root-file",
    },
  });
}

describe("M4 第一批：左侧多级目录树与侧栏拖拽调宽", () => {
  it("getAncestorPaths 能按从浅到深返回全部祖先目录", () => {
    expect(getAncestorPaths("/")).toEqual([]);
    expect(getAncestorPaths("/项目资料")).toEqual(["/"]);
    expect(getAncestorPaths("/项目资料/2026/设计稿/终版")).toEqual([
      "/",
      "/项目资料",
      "/项目资料/2026",
      "/项目资料/2026/设计稿",
    ]);
  });

  it("clampSidebarWidth 会限制最小与最大宽度", () => {
    expect(clampSidebarWidth(50, 1000)).toBe(MIN_SIDEBAR_WIDTH);
    expect(clampSidebarWidth(600, 1000)).toBe(MAX_SIDEBAR_WIDTH);
    expect(clampSidebarWidth(350, 500)).toBe(250);
    expect(clampSidebarWidth(220, 1000)).toBe(220);
  });

  it("挂载后默认展开根目录，只显示文件夹并高亮当前节点", async () => {
    const adapter = createNestedAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    const tree = within(container).getByRole("tree", { name: "目录树" });

    await waitFor(() => {
      expect(within(tree).getByText("项目资料")).toBeTruthy();
      expect(within(tree).getByText("空目录")).toBeTruthy();
    });

    // 普通文件不会出现在左侧目录树中
    expect(within(tree).queryByText("根目录文件.md")).toBeNull();

    // 根目录“此电脑”当前被选中，且初始未聚焦在侧栏（失焦态）
    const sidebar = container.querySelector('[data-slot="sidebar-nav"]') as HTMLElement;
    expect(sidebar.getAttribute("data-focused")).toBe("false");
    const rootItem = tree.querySelector('[data-tree-path="/"]');
    expect(rootItem?.getAttribute("aria-selected")).toBe("true");

    // 侧栏获得焦点后切换为激活态，焦点离开后退回失焦态
    fireEvent.focus(sidebar);
    expect(sidebar.getAttribute("data-focused")).toBe("true");
    fireEvent.blur(sidebar);
    expect(sidebar.getAttribute("data-focused")).toBe("false");
  });

  it("点击展开箭头只懒加载子目录不切换当前目录；空目录展开后隐藏箭头", async () => {
    const adapter = createNestedAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    const tree = within(container).getByRole("tree", { name: "目录树" });
    await waitFor(() => {
      expect(within(tree).getByText("项目资料")).toBeTruthy();
    });

    // 点击“项目资料”的展开箭头
    const expandProjectBtn = within(tree).getByRole("button", { name: "展开 项目资料" });
    fireEvent.click(expandProjectBtn);

    await waitFor(() => {
      expect(within(tree).getByText("2026")).toBeTruthy();
    });

    // 当前主视图仍停留在根目录（未跳转）
    const rootItem = tree.querySelector('[data-tree-path="/"]');
    expect(rootItem?.getAttribute("aria-selected")).toBe("true");
    expect(within(tree).queryByText("说明.txt")).toBeNull();

    // 点击折叠箭头可收起子节点
    const collapseProjectBtn = within(tree).getByRole("button", { name: "折叠 项目资料" });
    fireEvent.click(collapseProjectBtn);
    expect(within(tree).queryByText("2026")).toBeNull();

    // 展开无子文件夹的“空目录”后，确认无子文件夹自动隐藏展开箭头
    const expandEmptyBtn = within(tree).getByRole("button", { name: "展开 空目录" });
    fireEvent.click(expandEmptyBtn);
    await waitFor(() => {
      expect(within(tree).queryByRole("button", { name: /空目录/ })).toBeNull();
    });
  });

  it("点击目录树行跳转目录；主视图进入深层目录时自动展开祖先路径并高亮", async () => {
    const adapter = createNestedAdapter();
    const { container } = render(
      <FileExplorer adapter={adapter} initialPath="/项目资料/2026/设计稿/终版" />
    );

    const tree = within(container).getByRole("tree", { name: "目录树" });

    // 深层初始路径下，沿途祖先全部自动展开，终版节点高亮
    await waitFor(() => {
      expect(within(tree).getByText("终版")).toBeTruthy();
    });

    const deepNode = tree.querySelector('[data-tree-path="/项目资料/2026/设计稿/终版"]');
    expect(deepNode?.getAttribute("aria-selected")).toBe("true");

    // 点击“2026”跳转到对应目录
    fireEvent.click(within(tree).getByText("2026"));

    await waitFor(() => {
      const yearNode = tree.querySelector('[data-tree-path="/项目资料/2026"]');
      expect(yearNode?.getAttribute("aria-selected")).toBe("true");
      expect(within(container).getByText("预算.xlsx")).toBeTruthy();
    });
  });

  it("拖拽侧栏右边缘分隔线可调整宽度并受边界限制，双击恢复默认宽度", async () => {
    const adapter = createNestedAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    const sidebar = container.querySelector<HTMLElement>('[data-slot="sidebar-nav"]');
    const resizer = within(container).getByRole("separator", { name: "调整导航窗格宽度" });
    expect(sidebar).toBeTruthy();

    // 向右拖动 60px：154 + 60 = 214px
    fireEvent.pointerDown(resizer, { button: 0, clientX: 154 });
    expect(resizer.getAttribute("data-resizing")).toBe("true");

    fireEvent.pointerMove(window, { clientX: 214 });
    expect(sidebar?.style.width).toBe(`${DEFAULT_SIDEBAR_WIDTH + 60}px`);

    // 向左大幅拖动超出最小值，应钳制在 MIN_SIDEBAR_WIDTH
    fireEvent.pointerMove(window, { clientX: 0 });
    expect(sidebar?.style.width).toBe(`${MIN_SIDEBAR_WIDTH}px`);

    // 结束拖动
    fireEvent.pointerUp(window);
    expect(resizer.getAttribute("data-resizing")).toBe("false");

    // 双击分隔线恢复默认宽度（清除内联 width，交回 CSS 令牌）
    fireEvent.doubleClick(resizer);
    expect(sidebar?.style.width).toBe("");
  });

  it("容器变窄时按可用空间收紧侧栏并保留用户设定宽度，拉宽后自动恢复", async () => {
    let layoutWidth = 1000;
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
        if (this.hasAttribute("data-active")) {
          return layoutWidth;
        }
        return origClientWidth?.get ? origClientWidth.get.call(this) : 0;
      },
    });

    const notifyResize = (nextWidth: number) => {
      layoutWidth = nextWidth;
      act(() => {
        for (const cb of [...observerCallbacks]) cb();
      });
    };

    try {
      const adapter = createNestedAdapter();
      const { container } = render(<FileExplorer adapter={adapter} />);

      const sidebar = container.querySelector<HTMLElement>('[data-slot="sidebar-nav"]');
      const resizer = within(container).getByRole("separator", { name: "调整导航窗格宽度" });
      expect(sidebar).toBeTruthy();

      // 1. 未自定义宽度时，极窄容器也会收紧默认宽度，拉宽后重新交回默认 CSS 令牌
      expect(sidebar?.style.width).toBe("");
      notifyResize(260);
      expect(sidebar?.style.width).toBe("130px");
      notifyResize(1000);
      expect(sidebar?.style.width).toBe("");

      // 2. 在 1000px 容器下拉宽侧栏到 374px（154 + 220）
      fireEvent.pointerDown(resizer, { button: 0, clientX: 154 });
      fireEvent.pointerMove(window, { clientX: 374 });
      fireEvent.pointerUp(window);
      expect(sidebar?.style.width).toBe("374px");

      // 3. 容器缩到 500px 时，侧栏自动收紧到 250px（容器一半），同步更新无障碍属性
      notifyResize(500);
      expect(sidebar?.style.width).toBe("250px");
      expect(resizer.getAttribute("aria-valuenow")).toBe("250");
      expect(resizer.getAttribute("aria-valuemax")).toBe("250");

      // 4. 在受限状态下仅点击分隔线未拖动，不应覆盖先前记忆的 374px
      fireEvent.pointerDown(resizer, { button: 0, clientX: 250 });
      fireEvent.pointerUp(window);

      // 5. 容器先拉宽到 700px（限制为 350px），再拉宽回 1000px，恢复到 374px
      notifyResize(700);
      expect(sidebar?.style.width).toBe("350px");
      notifyResize(1000);
      expect(sidebar?.style.width).toBe("374px");

      // 6. 再次缩到 500px（实际 250px）后向左拖动 50px，应以当前 250px 为起点更新为 200px
      notifyResize(500);
      expect(sidebar?.style.width).toBe("250px");
      fireEvent.pointerDown(resizer, { button: 0, clientX: 250 });
      fireEvent.pointerMove(window, { clientX: 200 });
      fireEvent.pointerUp(window);
      expect(sidebar?.style.width).toBe("200px");

      // 拉宽回 1000px 后保留用户最新设置的 200px
      notifyResize(1000);
      expect(sidebar?.style.width).toBe("200px");

      // 双击分隔线清除自定义宽度
      fireEvent.doubleClick(resizer);
      expect(sidebar?.style.width).toBe("");
    } finally {
      if (origClientWidth) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
      }
      vi.unstubAllGlobals();
    }
  });

  it("支持侧栏键盘导航：上下切换、右键展开/进入子节点、左键折叠/回父级、Home/End 跳转", async () => {
    const adapter = createNestedAdapter();
    const { container } = render(<FileExplorer adapter={adapter} />);

    const sidebar = container.querySelector('[data-slot="sidebar-nav"]') as HTMLElement;
    const tree = within(container).getByRole("tree", { name: "目录树" });

    await waitFor(() => {
      expect(within(tree).getByText("项目资料")).toBeTruthy();
      expect(within(tree).getByText("空目录")).toBeTruthy();
    });

    fireEvent.focus(sidebar);

    // 初始在 "/"，按 ArrowDown 移动到第一个子文件夹（按名称排序：空目录、项目资料）
    fireEvent.keyDown(sidebar, { key: "ArrowDown" });
    await waitFor(() => {
      expect(tree.querySelector('[data-tree-path="/空目录"]')?.getAttribute("aria-selected")).toBe(
        "true"
      );
    });

    // 再按 ArrowDown 移动到“项目资料”
    fireEvent.keyDown(sidebar, { key: "ArrowDown" });
    await waitFor(() => {
      expect(
        tree.querySelector('[data-tree-path="/项目资料"]')?.getAttribute("aria-selected")
      ).toBe("true");
    });

    // 按 ArrowRight 展开“项目资料”（懒加载出 2026，仍停留在 /项目资料）
    fireEvent.keyDown(sidebar, { key: "ArrowRight" });
    await waitFor(() => {
      expect(within(tree).getByText("2026")).toBeTruthy();
    });
    expect(tree.querySelector('[data-tree-path="/项目资料"]')?.getAttribute("aria-selected")).toBe(
      "true"
    );

    // 再次按 ArrowRight 进入第一个子目录“2026”
    fireEvent.keyDown(sidebar, { key: "ArrowRight" });
    await waitFor(() => {
      expect(
        tree.querySelector('[data-tree-path="/项目资料/2026"]')?.getAttribute("aria-selected")
      ).toBe("true");
    });

    // “2026”未展开时按 ArrowLeft 回到父级“项目资料”
    fireEvent.keyDown(sidebar, { key: "ArrowLeft" });
    await waitFor(() => {
      expect(
        tree.querySelector('[data-tree-path="/项目资料"]')?.getAttribute("aria-selected")
      ).toBe("true");
    });

    // “项目资料”当前已展开，按 ArrowLeft 折叠它
    fireEvent.keyDown(sidebar, { key: "ArrowLeft" });
    await waitFor(() => {
      expect(within(tree).queryByText("2026")).toBeNull();
    });

    // 按 Home 回到根节点“/”，按 End 跳到最后一个可见节点
    fireEvent.keyDown(sidebar, { key: "Home" });
    await waitFor(() => {
      expect(tree.querySelector('[data-tree-path="/"]')?.getAttribute("aria-selected")).toBe(
        "true"
      );
    });

    fireEvent.keyDown(sidebar, { key: "End" });
    await waitFor(() => {
      expect(
        tree.querySelector('[data-tree-path="/项目资料"]')?.getAttribute("aria-selected")
      ).toBe("true");
    });
  });

  it("在 React StrictMode 双重挂载下，深层目录树仍能正常展开并加载完成而不卡在加载中", async () => {
    const adapter = createNestedAdapter();
    const { container } = render(
      <StrictMode>
        <FileExplorer adapter={adapter} initialPath="/项目资料/2026/设计稿/终版" />
      </StrictMode>
    );

    const tree = await within(container).findByRole("tree");
    await waitFor(() => {
      expect(within(tree).getByText("终版")).toBeTruthy();
      expect(within(tree).queryByText("正在加载...")).toBeNull();
    });
  });
});

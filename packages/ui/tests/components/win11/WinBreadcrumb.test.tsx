// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WinBreadcrumb, type WinBreadcrumbItem } from "../../../src/components/win11/WinBreadcrumb";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const sampleItems: WinBreadcrumbItem[] = [
  { id: "/", label: "此电脑" },
  { id: "/docs", label: "文档" },
  { id: "/docs/2026", label: "2026" },
  { id: "/docs/2026/final", label: "终版" },
];

/** 在 jsdom 中为面包屑容器和每一段注入可控的模拟宽度与 ResizeObserver */
function setupLayoutMeasurementMock(options: {
  initialContainerWidth: number;
  widthByLabel: Record<string, number>;
  separatorWidth?: number;
}) {
  let containerWidth = options.initialContainerWidth;
  const separatorWidth = options.separatorWidth ?? 24;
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
  const origOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");

  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      // listContainerRef 是包住 <ol data-slot="breadcrumb-list"> 的容器
      if (this.firstElementChild?.getAttribute("data-slot") === "breadcrumb-list") {
        return containerWidth;
      }
      return origClientWidth?.get ? origClientWidth.get.call(this) : 0;
    },
  });

  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      if (this.parentElement?.dataset.weCrumbId !== undefined) {
        const text = this.textContent?.trim() ?? "";
        return options.widthByLabel[text] ?? 60;
      }
      if (this.dataset.slot === "breadcrumb-separator") {
        return separatorWidth;
      }
      return origOffsetWidth?.get ? origOffsetWidth.get.call(this) : 0;
    },
  });

  return {
    resize(nextWidth: number) {
      containerWidth = nextWidth;
      act(() => {
        for (const cb of [...observerCallbacks]) {
          cb();
        }
      });
    },
    restore() {
      if (origClientWidth) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
      }
      if (origOffsetWidth) {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", origOffsetWidth);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "offsetWidth");
      }
      vi.unstubAllGlobals();
    },
  };
}

describe("WinBreadcrumb 封装层行为", () => {
  it("基于 shadcn Breadcrumb 基础组件渲染结构，点击上级触发回调，点击当前项不触发", () => {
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
    expect(within(nav).queryByRole("button", { name: "此电脑" })).toBeNull();
    expect(within(nav).queryByRole("button", { name: "文档" })).toBeNull();
    expect(within(nav).getByRole("button", { name: "2026" })).toBeTruthy();
    expect(within(nav).getByRole("button", { name: "终版" })).toBeTruthy();

    const overflowBtn = within(nav).getByRole("button", { name: "更多路径" });
    expect(overflowBtn.querySelector('[data-slot="breadcrumb-ellipsis"]')).toBeTruthy();
    fireEvent.click(overflowBtn);
    expect(onOverflowClick).toHaveBeenCalledTimes(1);
    expect(onOverflowClick).toHaveBeenCalledWith(sampleItems.slice(0, 2));

    const chevronBtn = within(nav).getByRole("button", { name: "展开 2026" });
    fireEvent.click(chevronBtn);
    expect(onSeparatorClick).toHaveBeenCalledTimes(1);
    expect(onSeparatorClick).toHaveBeenCalledWith(sampleItems[2], 2);
  });

  it("容器变窄时自动将前置路径折叠进省略号，拉宽后自动恢复", () => {
    // 每段总宽（含 24px 分隔符）：此电脑 84 + 文档 74 + 2026 74 + 终版 60 = 292px
    const layout = setupLayoutMeasurementMock({
      initialContainerWidth: 200,
      widthByLabel: {
        此电脑: 60,
        文档: 50,
        "2026": 50,
        终版: 60,
      },
    });

    try {
      const { container } = render(<WinBreadcrumb items={sampleItems} />);
      const nav = within(container).getByRole("navigation", { name: "面包屑导航" });

      // 200px 空间下：预留 31px 省略号 + 终版 60 + 2026 74 = 165 <= 200；再加文档 74 超出 -> 折叠前 2 项
      expect(within(nav).getByRole("button", { name: "更多路径" })).toBeTruthy();
      expect(within(nav).queryByRole("button", { name: "此电脑" })).toBeNull();
      expect(within(nav).queryByRole("button", { name: "文档" })).toBeNull();
      expect(within(nav).getByRole("button", { name: "2026" })).toBeTruthy();
      expect(within(nav).getByRole("button", { name: "终版" })).toBeTruthy();

      // 容器拉宽到 350px 后，全部 4 项恢复显示，省略号消失
      layout.resize(350);
      expect(within(nav).queryByRole("button", { name: "更多路径" })).toBeNull();
      expect(within(nav).getByRole("button", { name: "此电脑" })).toBeTruthy();
      expect(within(nav).getByRole("button", { name: "文档" })).toBeTruthy();
      expect(within(nav).getByRole("button", { name: "2026" })).toBeTruthy();
      expect(within(nav).getByRole("button", { name: "终版" })).toBeTruthy();
    } finally {
      layout.restore();
    }
  });

  it("文字被挤到不可见时仍按完整宽度折叠，空间刚好够用时恢复上级", () => {
    const layout = setupLayoutMeasurementMock({
      initialContainerWidth: 0,
      widthByLabel: { 此电脑: 59, 文档: 45, 历史归档: 73 },
    });
    const items = [...sampleItems.slice(0, 2), { id: "/docs/archive", label: "历史归档" }];
    try {
      const { getByRole, queryByRole } = render(<WinBreadcrumb items={items} />);
      // 模拟窄屏下文字的可见宽度。按钮左右内边距合计为 17px。
      for (const [name, visible, full] of [
        ["此电脑", 0, 42],
        ["文档", 0, 28],
        ["历史归档", 23, 56],
      ] as const) {
        const button = getByRole("button", { name });
        const label = within(button).getByText(name);
        Object.defineProperty(button, "offsetWidth", { value: visible + 17 });
        Object.defineProperty(label, "clientWidth", { value: visible });
        Object.defineProperty(label, "scrollWidth", { value: full });
      }
      layout.resize(122);
      expect(getByRole("button", { name: "更多路径" }).title).toBe("此电脑 > 文档");
      expect(getByRole("button", { name: "历史归档" })).toBeTruthy();
      // 31 + 45 + 24 + 73 = 173，完整路径需要 225px。
      layout.resize(172);
      expect(queryByRole("button", { name: "文档" })).toBeNull();
      layout.resize(173);
      expect(getByRole("button", { name: "文档" })).toBeTruthy();
      layout.resize(224);
      expect(getByRole("button", { name: "更多路径" }).title).toBe("此电脑");
      layout.resize(225);
      expect(queryByRole("button", { name: "更多路径" })).toBeNull();
    } finally {
      layout.restore();
    }
  });

  it("同一路径 id 变更文案后清空旧宽度缓存并按最新宽度重新计算折叠", () => {
    const layout = setupLayoutMeasurementMock({
      initialContainerWidth: 220,
      widthByLabel: {
        此电脑: 50,
        文档: 40,
        超长重命名后的年度项目文件夹名称: 150,
        短名: 30,
        终版: 50,
      },
    });

    try {
      // 初始总宽：此电脑 74 + 文档 64 + 超长名 174 + 终版 50 = 362 > 220
      // 31 + 终版 50 = 81，再加超长名 174 = 255 > 220 -> 只保留末尾“终版”，前 3 项全折叠
      const longItems: WinBreadcrumbItem[] = [
        { id: "/", label: "此电脑" },
        { id: "/docs", label: "文档" },
        { id: "/docs/2026", label: "超长重命名后的年度项目文件夹名称" },
        { id: "/docs/2026/final", label: "终版" },
      ];
      const { container, rerender } = render(<WinBreadcrumb items={longItems} />);
      const nav = within(container).getByRole("navigation", { name: "面包屑导航" });

      expect(within(nav).getByRole("button", { name: "更多路径" })).toBeTruthy();
      expect(
        within(nav).queryByRole("button", { name: "超长重命名后的年度项目文件夹名称" })
      ).toBeNull();
      expect(within(nav).getByRole("button", { name: "终版" })).toBeTruthy();

      // 将同一 id (/docs/2026) 的文案改短为“短名”：
      // 新总宽：74 + 64 + (30+24) + 50 = 242 > 220；31 + 50 + 54 + 64 = 199 <= 220 -> 仅折叠第 1 项，显示“文档 / 短名 / 终版”
      const renamedItems: WinBreadcrumbItem[] = [
        { id: "/", label: "此电脑" },
        { id: "/docs", label: "文档" },
        { id: "/docs/2026", label: "短名" },
        { id: "/docs/2026/final", label: "终版" },
      ];
      rerender(<WinBreadcrumb items={renamedItems} />);

      expect(within(nav).getByRole("button", { name: "更多路径" })).toBeTruthy();
      expect(within(nav).queryByRole("button", { name: "此电脑" })).toBeNull();
      expect(within(nav).getByRole("button", { name: "文档" })).toBeTruthy();
      expect(within(nav).getByRole("button", { name: "短名" })).toBeTruthy();
      expect(within(nav).getByRole("button", { name: "终版" })).toBeTruthy();
    } finally {
      layout.restore();
    }
  });

  it("点击面包屑空白区域触发 onBackgroundClick，点击路径按钮或分隔箭头时不触发", () => {
    const onItemClick = vi.fn();
    const onSeparatorClick = vi.fn();
    const onBackgroundClick = vi.fn();

    const { container } = render(
      <WinBreadcrumb
        items={sampleItems}
        onItemClick={onItemClick}
        onSeparatorClick={onSeparatorClick}
        onBackgroundClick={onBackgroundClick}
      />
    );

    const nav = within(container).getByRole("navigation", { name: "面包屑导航" });

    fireEvent.click(within(nav).getByRole("button", { name: "文档" }));
    expect(onItemClick).toHaveBeenCalledTimes(1);
    expect(onBackgroundClick).not.toHaveBeenCalled();

    fireEvent.click(within(nav).getByRole("button", { name: "展开 文档" }));
    expect(onSeparatorClick).toHaveBeenCalledTimes(1);
    expect(onBackgroundClick).not.toHaveBeenCalled();

    fireEvent.click(within(nav).getByRole("button", { name: "终版" }));
    expect(onBackgroundClick).not.toHaveBeenCalled();

    fireEvent.click(nav);
    expect(onBackgroundClick).toHaveBeenCalledTimes(1);
  });

  it("支持通过 renderSeparator 与 renderOverflow 自定义包装分隔箭头与溢出按钮", () => {
    const { container } = render(
      <WinBreadcrumb
        items={sampleItems}
        maxVisibleItems={2}
        renderSeparator={(item, _index, defaultBtn) => (
          <span data-testid={`sep-${item.id}`}>{defaultBtn}</span>
        )}
        renderOverflow={(hiddenItems, defaultBtn) => (
          <span data-testid="overflow-wrapper" data-hidden-count={hiddenItems.length}>
            {defaultBtn}
          </span>
        )}
      />
    );

    const nav = within(container).getByRole("navigation", { name: "面包屑导航" });
    expect(within(nav).getByTestId("sep-/docs/2026")).toBeTruthy();
    expect(within(nav).queryByTestId("sep-/docs/2026/final")).toBeNull();
    expect(within(nav).getByRole("button", { name: "展开 2026" })).toBeTruthy();

    const wrapper = within(nav).getByTestId("overflow-wrapper");
    expect(wrapper.getAttribute("data-hidden-count")).toBe("2");
    expect(within(nav).getByRole("button", { name: "更多路径" })).toBeTruthy();
  });
});

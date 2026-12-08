// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WinWindowFrame, type WinWindowTabItem } from "./WinWindowFrame";

afterEach(() => {
  cleanup();
});

const SAMPLE_TABS: WinWindowTabItem[] = [
  { id: "t1", title: "此电脑" },
  { id: "t2", title: "文档" },
  { id: "t3", title: "图片", closable: false },
];

describe("WinWindowFrame 封装层行为", () => {
  it("支持单标题栏模式，正确渲染标题、内容与窗口控制按钮回调", () => {
    const onMinimize = vi.fn();
    const onMaximizeToggle = vi.fn();
    const onClose = vi.fn();

    const { container, rerender } = render(
      <WinWindowFrame
        title="文件资源管理器"
        icon={<span data-testid="win-icon">I</span>}
        onMinimize={onMinimize}
        onMaximizeToggle={onMaximizeToggle}
        onClose={onClose}
      >
        <div data-testid="body">窗口内容</div>
      </WinWindowFrame>
    );

    const view = within(container);
    expect(view.getByText("文件资源管理器")).toBeTruthy();
    expect(view.getByTestId("win-icon")).toBeTruthy();
    expect(view.getByTestId("body").textContent).toBe("窗口内容");

    fireEvent.click(view.getByRole("button", { name: "最小化" }));
    fireEvent.click(view.getByRole("button", { name: "最大化" }));
    fireEvent.click(view.getByRole("button", { name: "关闭" }));

    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(onMaximizeToggle).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <WinWindowFrame title="文件资源管理器" maximized onMaximizeToggle={onMaximizeToggle}>
        <div>窗口内容</div>
      </WinWindowFrame>
    );

    const frame = container.querySelector('[data-slot="win-window-frame"]');
    expect(frame?.getAttribute("data-maximized")).toBe("true");
    expect(view.getByRole("button", { name: "向下还原" })).toBeTruthy();
  });

  it("支持标签栏模式，处理标签切换、关闭与新建操作且不产生按钮嵌套", () => {
    const onTabChange = vi.fn();
    const onTabClose = vi.fn();
    const onTabAdd = vi.fn();

    const { container } = render(
      <WinWindowFrame
        title="文件资源管理器"
        tabs={SAMPLE_TABS}
        activeTabId="t1"
        onTabChange={onTabChange}
        onTabClose={onTabClose}
        onTabAdd={onTabAdd}
      >
        <div>内容</div>
      </WinWindowFrame>
    );

    const view = within(container);
    const tabs = view.getAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs[0]?.getAttribute("data-state")).toBe("active");

    // 点击第二个标签触发切换（Radix Tabs 响应 mouseDown / click）
    fireEvent.mouseDown(tabs[1] as HTMLElement);
    fireEvent.click(tabs[1] as HTMLElement);
    expect(onTabChange).toHaveBeenCalledWith("t2");

    // 确认 closable: false 的标签不渲染关闭按钮，可关闭标签触发 onTabClose 且不误触切换
    expect(view.queryByRole("button", { name: "关闭 图片" })).toBeNull();
    onTabChange.mockClear();
    fireEvent.click(view.getByRole("button", { name: "关闭 文档" }));
    expect(onTabClose).toHaveBeenCalledWith("t2");
    expect(onTabChange).not.toHaveBeenCalled();

    // 点击新建标签按钮
    fireEvent.click(view.getByRole("button", { name: "新建标签页" }));
    expect(onTabAdd).toHaveBeenCalledTimes(1);
  });

  it("仅在显式传入 theme 或 material 时附加 we-root，避免覆盖外层深色主题", () => {
    const { container, rerender } = render(
      <WinWindowFrame title="继承主题">
        <div>内容</div>
      </WinWindowFrame>
    );

    const frame = container.querySelector('[data-slot="win-window-frame"]');
    expect(frame?.className).not.toContain("we-root");
    expect(frame?.getAttribute("data-theme")).toBeNull();

    rerender(
      <WinWindowFrame title="独立主题" theme="win11-dark" material="solid">
        <div>内容</div>
      </WinWindowFrame>
    );

    expect(frame?.className).toContain("we-root");
    expect(frame?.getAttribute("data-theme")).toBe("win11-dark");
    expect(frame?.getAttribute("data-material")).toBe("solid");
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { MemoryAdapter } from "@win-explorer/core/memory";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileExplorer } from "../../src/index";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function createAdapter() {
  return new MemoryAdapter({
    seed: {
      "alpha.txt": "a",
      "beta.txt": "b",
      "gamma.txt": "c",
    },
  });
}

function mockViewportGeometry(viewport: HTMLElement) {
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: 600,
    bottom: 400,
    width: 600,
    height: 400,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  const items = viewport.querySelectorAll<HTMLElement>("[data-path]");
  items.forEach((item, index) => {
    vi.spyOn(item, "getBoundingClientRect").mockReturnValue({
      left: 14,
      top: 30 + index * 28,
      right: 300,
      bottom: 58 + index * 28,
      width: 286,
      height: 28,
      x: 14,
      y: 30 + index * 28,
      toJSON: () => ({}),
    });
  });
}

function startActiveMarquee(viewport: HTMLElement, pointerId = 1) {
  fireEvent.pointerDown(viewport, { button: 0, pointerId, clientX: 500, clientY: 40 });
  fireEvent.pointerMove(window, { pointerId, clientX: 120, clientY: 110 });
}

describe("useMarqueeSelection 取消框选后的松手点击边界", () => {
  it("按 Esc 取消框选后立即松手或延迟松手均保留原选择，下一次空白单击可清空选择", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const adapter = createAdapter();
    const { container } = render(<FileExplorer adapter={adapter} initialPath="/" />);
    await within(container).findByText("alpha.txt");

    const viewport = container.querySelector<HTMLElement>('[data-slot="details-viewport"]');
    expect(viewport).toBeTruthy();
    if (!viewport) return;
    mockViewportGeometry(viewport);

    // 先选中 alpha.txt
    const alphaRow = container.querySelector<HTMLElement>('tr[data-path="/alpha.txt"]');
    expect(alphaRow).toBeTruthy();
    if (!alphaRow) return;
    fireEvent.click(alphaRow);
    expect(alphaRow.getAttribute("data-selected")).toBe("true");

    // 1. 按 Esc 取消后立即松手（容器收到 click）→ 仍保留 alpha.txt
    startActiveMarquee(viewport, 1);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 120, clientY: 110 });
    fireEvent.click(viewport);
    expect(alphaRow.getAttribute("data-selected")).toBe("true");

    // 2. 按 Esc 取消后延迟 300ms 再松手（容器收到 click）→ 仍保留 alpha.txt
    startActiveMarquee(viewport, 2);
    fireEvent.keyDown(window, { key: "Escape" });
    vi.advanceTimersByTime(300);
    fireEvent.pointerUp(window, { pointerId: 2, clientX: 120, clientY: 110 });
    fireEvent.click(viewport);
    expect(alphaRow.getAttribute("data-selected")).toBe("true");

    // 3. 按 Esc 取消后移到容器外松手（无容器 click）→ 下一轮单击空白应清空选择
    startActiveMarquee(viewport, 3);
    fireEvent.keyDown(window, { key: "Escape" });
    vi.advanceTimersByTime(100);
    fireEvent.pointerUp(window, { pointerId: 3, clientX: 900, clientY: 900 });
    vi.advanceTimersByTime(20);
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 4, clientX: 500, clientY: 200 });
    fireEvent.pointerUp(window, { pointerId: 4, clientX: 500, clientY: 200 });
    fireEvent.click(viewport);
    expect(alphaRow.getAttribute("data-selected")).toBe("false");

    // 4. 按 Esc 取消后拖出浏览器窗口松手（未触发 pointerup）→ 回来单击空白应清空选择
    fireEvent.click(alphaRow);
    expect(alphaRow.getAttribute("data-selected")).toBe("true");
    startActiveMarquee(viewport, 5);
    fireEvent.keyDown(window, { key: "Escape" });
    vi.advanceTimersByTime(100);
    // 直接回来单击空白（没有上一次的 pointerup）
    fireEvent.pointerDown(viewport, { button: 0, pointerId: 6, clientX: 500, clientY: 200 });
    fireEvent.pointerUp(window, { pointerId: 6, clientX: 500, clientY: 200 });
    fireEvent.click(viewport);
    expect(alphaRow.getAttribute("data-selected")).toBe("false");

    // 5. 按 Esc 取消后窗口失焦（blur）→ 复位标记，后续单击空白可清空选择
    fireEvent.click(alphaRow);
    expect(alphaRow.getAttribute("data-selected")).toBe("true");
    startActiveMarquee(viewport, 7);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.blur(window);
    fireEvent.click(viewport);
    expect(alphaRow.getAttribute("data-selected")).toBe("false");
  });
});

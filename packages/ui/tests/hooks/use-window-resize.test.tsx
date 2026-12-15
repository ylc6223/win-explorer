// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WinWindowFrame } from "../../src/components/win11/win-window-frame";
import {
  type WindowRect,
  calculateWindowResize,
  useWindowResize,
} from "../../src/hooks/use-window-resize";

const rect = { x: 100, y: 50, width: 800, height: 600 };
const limits = { rect, bounds: { width: 1100, height: 750 }, minWidth: 500, minHeight: 320 };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("窗口边角的几何约束", () => {
  it.each([
    ["n", 100, 80, 800, 570],
    ["s", 100, 50, 800, 630],
    ["w", 120, 50, 780, 600],
    ["e", 100, 50, 820, 600],
    ["nw", 120, 80, 780, 570],
    ["ne", 100, 80, 820, 570],
    ["sw", 120, 50, 780, 630],
    ["se", 100, 50, 820, 630],
  ] as const)("拖动 %s 时只移动按下的边", (direction, x, y, width, height) => {
    expect(calculateWindowResize(limits, direction, 20, 30)).toEqual({ x, y, width, height });
  });

  it("达到最小尺寸后，继续拖动不会推走对角", () => {
    expect(calculateWindowResize(limits, "nw", 900, 900)).toEqual({
      x: 400,
      y: 330,
      width: 500,
      height: 320,
    });
    expect(calculateWindowResize(limits, "se", -900, -900)).toEqual({
      ...rect,
      width: 500,
      height: 320,
    });
  });

  it("外扩不能超过桌面四边", () => {
    expect(calculateWindowResize(limits, "nw", -900, -900)).toEqual({
      x: 0,
      y: 0,
      width: 900,
      height: 650,
    });
    expect(calculateWindowResize(limits, "se", 900, 900)).toEqual({
      ...rect,
      width: 1000,
      height: 700,
    });
  });

  it("窗口部分移出桌面时，缩小后仍能拖回", () => {
    const partlyOutside = { ...limits, rect: { ...rect, x: -610, y: 640 } };
    const next = calculateWindowResize(partlyOutside, "ne", -900, 900);
    expect(next.x + next.width).toBe(80);
    expect(next.y).toBe(710);
    expect(next.y + next.height).toBe(1240);
  });
});

function Harness({
  save,
  maximized = false,
}: { save: (value: WindowRect) => void; maximized?: boolean }) {
  const { resizeRect, onResizePointerDown } = useWindowResize({
    ...limits,
    disabled: maximized,
    onResizeEnd: save,
  });
  return (
    <WinWindowFrame maximized={maximized} onResizePointerDown={onResizePointerDown}>
      <output>{resizeRect ? JSON.stringify(resizeRect) : "未拉伸"}</output>
    </WinWindowFrame>
  );
}

function pointer(target: Element | Window, type: string, x: number, pointerId = 1) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 50 });
  Object.defineProperty(e, "pointerId", { value: pointerId });
  fireEvent(target, e);
}

function setup() {
  const save = vi.fn();
  const view = render(<Harness save={save} />);
  const west = view.container.querySelector('[data-direction="w"]');
  if (!west) throw new Error("缺少左边缘感应区");
  const raf = vi.fn(() => 1);
  vi.stubGlobal("requestAnimationFrame", raf);
  const cancel = vi.fn();
  vi.stubGlobal("cancelAnimationFrame", cancel);
  pointer(west, "pointerdown", 100);
  return { ...view, save, raf, cancel };
}

describe("拉伸交互", () => {
  it("未启用时不渲染感应区，最大化后中止并移除感应区", () => {
    const view = render(<WinWindowFrame />);
    const count = () => view.container.querySelectorAll("[data-direction]").length;
    expect(count()).toBe(0);
    view.rerender(<WinWindowFrame onResizePointerDown={vi.fn()} />);
    expect(count()).toBe(8);
    view.rerender(<WinWindowFrame maximized onResizePointerDown={vi.fn()} />);
    expect(count()).toBe(0);
  });

  it("合并同一帧的移动，提前松手仍保存最后的位置，忽略其他指针", () => {
    const { save, raf, cancel } = setup();
    pointer(window, "pointermove", 120);
    pointer(window, "pointermove", 180);
    pointer(window, "pointermove", 250, 2);
    pointer(window, "pointerup", 250, 2);
    expect(save).not.toHaveBeenCalled();
    expect(raf).toHaveBeenCalledTimes(1);
    pointer(window, "pointerup", 180);
    expect(save).toHaveBeenCalledWith({ ...rect, x: 180, width: 720 });
    expect(cancel).toHaveBeenCalledWith(1);
    pointer(window, "pointerup", 190);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it.each(["Escape", "pointercancel", "blur", "maximized", "unmount"])(
    "%s 后不提交预览，后续松手无效",
    (reason) => {
      const { save, rerender, unmount, getByRole } = setup();
      let flush = () => {};
      vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
        flush = callback;
        return 1;
      });
      pointer(window, "pointermove", 120);
      act(() => flush());
      expect(getByRole("status").textContent).toContain('"width":780');
      if (reason === "Escape") fireEvent.keyDown(window, { key: "Escape" });
      if (reason === "pointercancel") pointer(window, "pointercancel", 120);
      if (reason === "blur") fireEvent.blur(window);
      if (reason === "maximized") rerender(<Harness save={save} maximized />);
      if (reason === "unmount") unmount();
      else expect(getByRole("status").textContent).toBe("未拉伸");
      pointer(window, "pointermove", 190);
      pointer(window, "pointerup", 190);
      expect(save).not.toHaveBeenCalled();
    }
  );
});

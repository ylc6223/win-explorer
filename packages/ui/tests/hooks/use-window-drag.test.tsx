// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type UseWindowDragOptions,
  type WindowPosition,
  useWindowDrag,
} from "../../src/hooks/use-window-drag";

let rafQueue = new Map<number, FrameRequestCallback>();
let nextRafId = 1;

function flushAnimationFrames() {
  const callbacks = Array.from(rafQueue.values());
  rafQueue.clear();
  for (const callback of callbacks) {
    callback(performance.now());
  }
}

beforeEach(() => {
  rafQueue = new Map();
  nextRafId = 1;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = nextRafId++;
    rafQueue.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    rafQueue.delete(id);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.style.userSelect = "";
});

function createPointerEvent(
  type: string,
  init: {
    clientX?: number;
    clientY?: number;
    button?: number;
    pointerId?: number;
    isPrimary?: boolean;
  } = {}
): Event {
  const { clientX = 0, clientY = 0, button = 0, pointerId = 1, isPrimary = true } = init;
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY,
    button,
  });
  Object.defineProperty(event, "pointerId", { value: pointerId });
  Object.defineProperty(event, "isPrimary", { value: isPrimary });
  return event;
}

function DragHarness({
  options = {},
  windowRect,
  boundsRect,
}: {
  options?: Omit<UseWindowDragOptions, "windowRef" | "bounds"> & {
    useBoundsRef?: boolean;
    disableBounds?: boolean;
  };
  windowRect?: Partial<DOMRect>;
  boundsRect?: Partial<DOMRect>;
}) {
  const windowRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef<HTMLDivElement>(null);
  const { useBoundsRef = false, disableBounds = false, ...restOptions } = options;

  const { position, isDragging, onTitleBarPointerDown, resetPosition, setPosition, dragStyle } =
    useWindowDrag({
      ...restOptions,
      windowRef,
      bounds: disableBounds ? false : useBoundsRef ? boundsRef : "viewport",
    });

  return (
    <div
      ref={(node) => {
        boundsRef.current = node;
        if (node && boundsRect) {
          node.getBoundingClientRect = () =>
            ({
              left: 0,
              top: 0,
              right: 800,
              bottom: 600,
              width: 800,
              height: 600,
              x: 0,
              y: 0,
              toJSON: () => ({}),
              ...boundsRect,
            }) as DOMRect;
        }
      }}
    >
      <div
        ref={(node) => {
          windowRef.current = node;
          if (node && windowRect) {
            node.getBoundingClientRect = () =>
              ({
                left: 100,
                top: 100,
                right: 500,
                bottom: 400,
                width: 400,
                height: 300,
                x: 100,
                y: 100,
                toJSON: () => ({}),
                ...windowRect,
              }) as DOMRect;
          }
        }}
        data-testid="window"
        data-dragging={isDragging ? "true" : "false"}
        style={dragStyle}
      >
        <div data-testid="handle" onPointerDown={onTitleBarPointerDown}>
          标题栏
        </div>
        <span data-testid="pos">{`${position.x},${position.y}`}</span>
        <button type="button" onClick={resetPosition}>
          重置
        </button>
        <button type="button" onClick={() => setPosition({ x: 30, y: 40 })}>
          设位
        </button>
      </div>
    </div>
  );
}

describe("useWindowDrag", () => {
  it("支持非受控拖动平移、状态切换、dragStyle 输出以及手动设位与重置", () => {
    const onPositionChange = vi.fn();
    const onDragEnd = vi.fn();

    const { container } = render(
      <DragHarness
        options={{
          initialPosition: { x: 10, y: 20 },
          disableBounds: true,
          onPositionChange,
          onDragEnd,
        }}
      />
    );

    const view = within(container);
    const handle = view.getByTestId("handle");
    const win = view.getByTestId("window");

    expect(view.getByTestId("pos").textContent).toBe("10,20");
    expect(win.style.transform).toBe("translate3d(10px, 20px, 0px)");

    // 按下但未移动时不进入 isDragging 状态，方便单击/双击标题栏
    act(() => {
      handle.dispatchEvent(createPointerEvent("pointerdown", { clientX: 100, clientY: 100 }));
    });
    expect(win.getAttribute("data-dragging")).toBe("false");

    // 移动未超过默认阈值（3px）时不进入拖动状态，防止点击/双击误触
    act(() => {
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 101, clientY: 101 }));
      flushAnimationFrames();
    });
    expect(win.getAttribute("data-dragging")).toBe("false");
    expect(view.getByTestId("pos").textContent).toBe("10,20");

    // 同一帧内多次移动会被合并为一次更新
    act(() => {
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 120, clientY: 115 }));
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 150, clientY: 135 }));
      flushAnimationFrames();
    });
    expect(win.getAttribute("data-dragging")).toBe("true");
    expect(view.getByTestId("pos").textContent).toBe("60,55");
    expect(win.style.transform).toBe("translate3d(60px, 55px, 0px)");
    expect(document.body.style.userSelect).toBe("none");
    expect(onPositionChange).toHaveBeenCalledTimes(1);

    // 松开后结束拖动并触发 onDragEnd
    act(() => {
      window.dispatchEvent(createPointerEvent("pointerup", { clientX: 150, clientY: 135 }));
    });
    expect(win.getAttribute("data-dragging")).toBe("false");
    expect(document.body.style.userSelect).toBe("");
    expect(onPositionChange).toHaveBeenCalledWith({ x: 60, y: 55 });
    expect(onDragEnd).toHaveBeenCalledWith({ x: 60, y: 55 });

    // 手动设位与重置回初始位置
    fireEvent.click(view.getByRole("button", { name: "设位" }));
    expect(view.getByTestId("pos").textContent).toBe("30,40");

    fireEvent.click(view.getByRole("button", { name: "重置" }));
    expect(view.getByTestId("pos").textContent).toBe("10,20");
  });

  it("按边界容器钳制位移，顶边不越界且左右/底边至少保留可拖回区域", () => {
    const { container } = render(
      <DragHarness
        options={{
          useBoundsRef: true,
          minVisibleWidth: 80,
          minVisibleHeight: 40,
        }}
        boundsRect={{ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }}
        windowRect={{ left: 200, top: 100, right: 600, bottom: 400, width: 400, height: 300 }}
      />
    );

    const view = within(container);
    const handle = view.getByTestId("handle");

    act(() => {
      handle.dispatchEvent(createPointerEvent("pointerdown", { clientX: 300, clientY: 120 }));
    });

    // 向左上猛拖：top 不能小于 0（minDy = -100），右边至少保留 80px（minDx = 80 - 600 = -520）
    act(() => {
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: -1000, clientY: -500 }));
      flushAnimationFrames();
    });
    expect(view.getByTestId("pos").textContent).toBe("-520,-100");

    // 向右下猛拖：左边至少保留 80px（maxDx = 800 - 80 - 200 = 520），顶边最多到 600 - 40（maxDy = 560 - 100 = 460）
    act(() => {
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 2000, clientY: 2000 }));
      flushAnimationFrames();
    });
    expect(view.getByTestId("pos").textContent).toBe("520,460");

    act(() => {
      window.dispatchEvent(createPointerEvent("pointerup", { clientX: 2000, clientY: 2000 }));
    });
  });

  it("禁用状态与非左键按下不启动拖动", () => {
    const { container } = render(<DragHarness options={{ disabled: true, disableBounds: true }} />);
    const view = within(container);
    const handle = view.getByTestId("handle");

    act(() => {
      handle.dispatchEvent(createPointerEvent("pointerdown", { clientX: 10, clientY: 10 }));
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 100, clientY: 100 }));
    });
    expect(view.getByTestId("pos").textContent).toBe("0,0");

    cleanup();

    const { container: c2 } = render(<DragHarness options={{ disableBounds: true }} />);
    const view2 = within(c2);
    act(() => {
      view2
        .getByTestId("handle")
        .dispatchEvent(createPointerEvent("pointerdown", { clientX: 10, clientY: 10, button: 2 }));
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 100, clientY: 100 }));
    });
    expect(view2.getByTestId("pos").textContent).toBe("0,0");
  });

  it("支持受控模式", () => {
    function ControlledDemo() {
      const [pos, setPos] = useState<WindowPosition>({ x: 5, y: 15 });
      const { position, onTitleBarPointerDown } = useWindowDrag({
        position: pos,
        onPositionChange: setPos,
        bounds: false,
      });
      return (
        <div>
          <div data-testid="handle" onPointerDown={onTitleBarPointerDown} />
          <span data-testid="pos">{`${position.x},${position.y}`}</span>
        </div>
      );
    }

    const { container } = render(<ControlledDemo />);
    const view = within(container);

    act(() => {
      view
        .getByTestId("handle")
        .dispatchEvent(createPointerEvent("pointerdown", { clientX: 0, clientY: 0 }));
      window.dispatchEvent(createPointerEvent("pointermove", { clientX: 25, clientY: 30 }));
      window.dispatchEvent(createPointerEvent("pointerup", { clientX: 25, clientY: 30 }));
    });
    expect(view.getByTestId("pos").textContent).toBe("30,45");
  });
});

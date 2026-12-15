import { type WindowRect, type WindowSize, useWindowDrag, useWindowResize } from "@win-explorer/ui";
import { useLayoutEffect, useRef, useState } from "react";

const MIN_WIDTH = 500;
const MIN_HEIGHT = 320;

interface SavedWindow {
  rect: WindowRect;
  desktop: WindowSize;
}

function fitWindow(bounds: WindowSize, saved: SavedWindow | null): WindowRect {
  // 小桌面上保存的尺寸可能低于下限。空间恢复后重新应用下限，再按桌面大小裁定。
  const width = Math.min(
    bounds.width,
    Math.max(MIN_WIDTH, saved?.rect.width ?? Math.min(1280, bounds.width - 56))
  );
  const height = Math.min(
    bounds.height,
    Math.max(MIN_HEIGHT, saved?.rect.height ?? Math.min(800, bounds.height - 40))
  );
  const freeX = bounds.width - width;
  const freeY = bounds.height - height;
  if (!saved) return { x: freeX / 2, y: freeY / 2, width, height };

  // 标题栏仍允许把部分窗口拖出桌面。只有宿主变小时才把窗口移回可见区域。
  const { x, y } = saved.rect;
  return {
    x: bounds.width < saved.desktop.width ? Math.max(0, Math.min(freeX, x)) : x,
    y: bounds.height < saved.desktop.height ? Math.min(freeY, y) : y,
    width,
    height,
  };
}

/** 标题栏移动和边角拉伸共用桌面坐标，最大化与最小化期间保留普通窗口的位置和尺寸。 */
export function useExplorerWindow(maximized: boolean, minimized = false) {
  const desktopRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState<WindowSize>({ width: 0, height: 0 });
  const [saved, setSaved] = useState<SavedWindow | null>(null);

  useLayoutEffect(() => {
    const desktop = desktopRef.current;
    if (!desktop) return;
    const measure = () => setBounds({ width: desktop.clientWidth, height: desktop.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(desktop);
    return () => observer.disconnect();
  }, []);

  const rect = fitWindow(bounds, saved);
  const { resizeRect, onResizePointerDown } = useWindowResize({
    rect,
    bounds,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    disabled: maximized || minimized,
    onResizeEnd: (next) => setSaved({ rect: next, desktop: bounds }),
  });
  const { onTitleBarPointerDown, isDragging } = useWindowDrag({
    disabled: maximized || minimized || resizeRect !== null,
    windowRef,
    bounds: desktopRef,
    position: rect,
    onPositionChange: ({ x, y }) => setSaved({ rect: { ...rect, x, y }, desktop: bounds }),
  });

  const { x, y, width, height } = resizeRect ?? rect;
  const style = maximized
    ? undefined
    : { position: "absolute" as const, left: x, top: y, width, height };

  return {
    desktopRef,
    windowRef,
    style,
    onTitleBarPointerDown,
    onResizePointerDown: isDragging ? undefined : onResizePointerDown,
  };
}

import { memo, useSyncExternalStore } from "react";
import type { MarqueeRectStore } from "../../hooks/useMarqueeSelection";

export interface MarqueeOverlayProps {
  store: MarqueeRectStore;
}

const getServerSnapshot = () => null;

/**
 * LUBAN 风格拖拽框选矩形。
 * 独立订阅坐标变化，避免指针拖动时牵动整个文件列表重渲染。
 */
export const MarqueeOverlay = memo(function MarqueeOverlay({ store }: MarqueeOverlayProps) {
  const rect = useSyncExternalStore(store.subscribe, store.getSnapshot, getServerSnapshot);
  if (!rect) return null;

  return (
    <div
      data-slot="marquee"
      aria-hidden="true"
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
      className="le:pointer-events-none le:absolute le:z-20 le:rounded-[2px] le:border le:border-solid le:border-luban-accent le:bg-luban-selected"
    />
  );
});

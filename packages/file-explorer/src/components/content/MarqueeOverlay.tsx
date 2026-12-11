import { memo, useSyncExternalStore } from "react";
import type { MarqueeRectStore } from "../../hooks/useMarqueeSelection";

export interface MarqueeOverlayProps {
  store: MarqueeRectStore;
}

const getServerSnapshot = () => null;

/**
 * Windows 11 蓝色半透明拖拽框选矩形（消费 --we-marquee-* 与 --we-explorer-marquee-border-width 令牌）。
 * 独立订阅蓝框坐标变化，避免指针移动时牵动整个文件列表重渲染。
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
        borderWidth: "var(--we-explorer-marquee-border-width)",
      }}
      className="we:pointer-events-none we:absolute we:z-20 we:border-solid we:border-we-marquee-border we:bg-we-marquee-bg"
    />
  );
});

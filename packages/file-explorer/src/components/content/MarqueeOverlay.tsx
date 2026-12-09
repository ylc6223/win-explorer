import type { MarqueeRect } from "../../hooks/useMarqueeSelection";

export interface MarqueeOverlayProps {
  rect: MarqueeRect | null;
}

/**
 * Windows 11 蓝色半透明拖拽框选矩形（消费 --we-marquee-* 与 --we-explorer-marquee-border-width 令牌）。
 */
export function MarqueeOverlay({ rect }: MarqueeOverlayProps) {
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
}

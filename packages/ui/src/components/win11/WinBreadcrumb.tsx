import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { cn } from "@/lib/utils";
import { ChevronRightRegular } from "@fluentui/react-icons";
import * as React from "react";
import { WinButton } from "./WinButton";

export interface WinBreadcrumbItem {
  /** 唯一标识（如路径或节点 ID） */
  id: string;
  /** 展示名称 */
  label: string;
  /** 是否为当前所在层级；未传时默认最后一项为当前项 */
  isCurrent?: boolean;
  /** 可选自定义悬停提示，默认使用 label */
  title?: string;
}

export interface WinBreadcrumbProps
  extends Omit<React.ComponentPropsWithoutRef<"nav">, "children"> {
  /** 按层级顺序排列的面包屑数据 */
  items: readonly WinBreadcrumbItem[];
  /** 左侧前置图标或自定义内容 */
  leading?: React.ReactNode;
  /** 点击非当前面包屑项时触发 */
  onItemClick?: (item: WinBreadcrumbItem, index: number) => void;
  /** 点击某项后的分隔箭头时触发（提供时将箭头渲染为可交互按钮） */
  onSeparatorClick?: (item: WinBreadcrumbItem, index: number) => void;
  /** 自定义渲染某项后的分隔箭头（如包裹 WinDropdownMenuTrigger）；未传时沿用默认箭头按钮 */
  renderSeparator?: (
    item: WinBreadcrumbItem,
    index: number,
    defaultButton: React.ReactNode
  ) => React.ReactNode;
  /** 点击深路径溢出折叠“...”按钮时触发 */
  onOverflowClick?: (hiddenItems: readonly WinBreadcrumbItem[]) => void;
  /** 自定义渲染深路径溢出折叠“...”按钮（如包裹 WinDropdownMenuTrigger） */
  renderOverflow?: (
    hiddenItems: readonly WinBreadcrumbItem[],
    defaultButton: React.ReactNode
  ) => React.ReactNode;
  /** 点击面包屑右侧空白区域（非路径按钮、分隔箭头与溢出按钮）时触发 */
  onBackgroundClick?: () => void;
  /** 显式限制最多展示的末尾段数；未传时按容器宽度自动计算折叠 */
  maxVisibleItems?: number;
  /** 是否在末尾项之后继续渲染分隔箭头（默认 false） */
  showTrailingSeparator?: boolean;
  /** 溢出折叠按钮的无障碍标签 */
  overflowLabel?: string;
}

/** 实测 `...` 折叠按钮宽度（07-breadcrumb-dropdown.json · 31px） */
const OVERFLOW_BUTTON_WIDTH = 31;

function getSegmentCacheKey(item: Pick<WinBreadcrumbItem, "id" | "label">): string {
  return `${item.id}\0${item.label}`;
}

function measureSegmentWidth(item: HTMLLIElement): number {
  const button = item.querySelector("button");
  const label = button?.querySelector("span");
  if (!button || !label) return 0;

  // 路径项可能被挤得比按钮的内边距还窄。保留按钮自身的宽度，补回文字被截掉的部分。
  const width = button.offsetWidth + (label.scrollWidth - label.clientWidth);
  const next = item.nextElementSibling;
  return next instanceof HTMLElement && next.dataset.slot === "breadcrumb-separator"
    ? width + next.offsetWidth
    : width;
}

/**
 * Windows 11 风格面包屑地址栏（基于只读 shadcn Breadcrumb 基础组件与 WinButton 组合封装）。
 *
 * - 尺寸、内边距、字号与分隔箭头严格对齐 Windows 11 24H2/26H2 实测布局尺寸
 * - 路径过长时自动将靠前的上级项折叠进 `...` 按钮，保证末尾当前目录可读且不撑破容器
 */
export function WinBreadcrumb({
  items,
  leading,
  onItemClick,
  onSeparatorClick,
  renderSeparator,
  onOverflowClick,
  renderOverflow,
  onBackgroundClick,
  maxVisibleItems,
  showTrailingSeparator = false,
  overflowLabel = "更多路径",
  className,
  onClick,
  "aria-label": ariaLabel = "面包屑导航",
  ...props
}: WinBreadcrumbProps) {
  const listContainerRef = React.useRef<HTMLDivElement>(null);
  // 缓存每段（含其右侧分隔符）的自然宽度，容器拉宽时可准确恢复被折叠的项
  const segmentWidthsRef = React.useRef<Map<string, number>>(new Map());
  const [autoHiddenCount, setAutoHiddenCount] = React.useState(0);

  // items 变化时清空旧宽度缓存并重置折叠数，确保改名或切路径后按最新文案完整重测
  const itemsSignature = items.map((item) => getSegmentCacheKey(item)).join("\u0001");
  useIsomorphicLayoutEffect(() => {
    segmentWidthsRef.current.clear();
    setAutoHiddenCount(0);
  }, [itemsSignature]);

  const computeAutoHidden = React.useCallback(() => {
    if (maxVisibleItems !== undefined) return;
    const container = listContainerRef.current;
    if (!container) return;
    const availableWidth = container.clientWidth;
    // 无布局环境（如 jsdom）或元素隐藏时不执行动态折叠
    if (availableWidth <= 0 || items.length <= 1) {
      setAutoHiddenCount(0);
      return;
    }

    // 采集当前可见段的最新自然宽度（按钮项宽度 + 若紧跟分隔符则加上分隔符宽度）
    const itemNodes = container.querySelectorAll<HTMLLIElement>("[data-we-crumb-key]");
    for (const node of itemNodes) {
      const cacheKey = node.dataset.weCrumbKey;
      if (!cacheKey) continue;
      const width = measureSegmentWidth(node);
      if (width > 0) {
        segmentWidthsRef.current.set(cacheKey, width);
      }
    }

    // 若还有未测过宽度的项，暂保持完整渲染等待测量
    const widths: number[] = [];
    for (const item of items) {
      const width = segmentWidthsRef.current.get(getSegmentCacheKey(item));
      if (width === undefined) return;
      widths.push(width);
    }
    const totalWidth = widths.reduce((sum, w) => sum + w, 0);
    if (totalWidth <= availableWidth) {
      setAutoHiddenCount(0);
      return;
    }

    // 空间不足时预留 `...` 按钮宽度，从末尾往前保留尽可能多的段（至少保留当前最后一段）
    let used = OVERFLOW_BUTTON_WIDTH;
    let visibleCount = 1;
    used += widths[widths.length - 1] ?? 0;

    for (let i = widths.length - 2; i >= 0; i--) {
      const segWidth = widths[i] ?? 0;
      if (used + segWidth <= availableWidth) {
        used += segWidth;
        visibleCount++;
      } else {
        break;
      }
    }

    setAutoHiddenCount(Math.max(0, items.length - visibleCount));
  }, [items, maxVisibleItems]);

  useIsomorphicLayoutEffect(() => {
    computeAutoHidden();
  }, [computeAutoHidden, autoHiddenCount]);

  useIsomorphicLayoutEffect(() => {
    const container = listContainerRef.current;
    if (!container || maxVisibleItems !== undefined || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      computeAutoHidden();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [computeAutoHidden, maxVisibleItems]);

  const hiddenCount =
    maxVisibleItems !== undefined
      ? Math.max(0, items.length - Math.max(1, maxVisibleItems))
      : autoHiddenCount;

  const hiddenItems = hiddenCount > 0 ? items.slice(0, hiddenCount) : [];
  const visibleItems = hiddenCount > 0 ? items.slice(hiddenCount) : items;

  const handleItemClick = (item: WinBreadcrumbItem, originalIndex: number, isCurrent: boolean) => {
    if (isCurrent) return;
    onItemClick?.(item, originalIndex);
  };

  const handleContainerClick = (event: React.MouseEvent<HTMLElement>) => {
    onClick?.(event);
    if (!onBackgroundClick || event.defaultPrevented) return;
    const target = event.target;
    // 忽略来自 Radix Portal 下拉菜单等的 React 合成事件冒泡
    if (!(target instanceof Node) || !event.currentTarget.contains(target)) {
      return;
    }
    if (target instanceof Element && target.closest('button, [role="button"], a')) {
      return;
    }
    onBackgroundClick();
  };

  const defaultOverflowButton =
    hiddenItems.length > 0 ? (
      <WinButton
        variant="subtle"
        size="icon-xs"
        aria-label={overflowLabel}
        title={hiddenItems.map((item) => item.label).join(" > ")}
        onClick={onOverflowClick ? () => onOverflowClick(hiddenItems) : undefined}
        className="we:h-(--we-breadcrumb-item-height) we:w-(--we-breadcrumb-ellipsis-width) we:p-0 we:text-we-primary we:data-[state=open]:bg-we-subtle-active"
      >
        <BreadcrumbEllipsis className="we:h-(--we-breadcrumb-item-height) we:w-(--we-breadcrumb-ellipsis-width)" />
      </WinButton>
    ) : null;

  return (
    <Breadcrumb
      aria-label={ariaLabel}
      onClick={handleContainerClick}
      className={cn(
        "we:flex we:h-(--we-breadcrumb-height) we:min-w-0 we:flex-1 we:items-center we:overflow-hidden we:rounded-we-control we:border we:border-we-border-control we:bg-we-control we:px-(--we-breadcrumb-padding-inline) we:transition-colors we:duration-150 we:hover:bg-we-control-hover",
        className
      )}
      {...props}
    >
      {leading && (
        <span className="we:flex we:size-(--we-breadcrumb-item-height) we:shrink-0 we:items-center we:justify-center">
          {leading}
        </span>
      )}

      <div ref={listContainerRef} className="we:flex we:min-w-0 we:flex-1 we:overflow-hidden">
        <BreadcrumbList className="we:m-0 we:flex we:min-w-0 we:flex-1 we:flex-nowrap we:items-center we:gap-0 we:overflow-hidden we:p-0 we:text-(length:--we-font-body) we:leading-(--we-leading-body) we:text-we-primary we:sm:gap-0">
          {hiddenItems.length > 0 && (
            <BreadcrumbItem className="we:shrink-0 we:gap-0">
              {renderOverflow
                ? renderOverflow(hiddenItems, defaultOverflowButton)
                : defaultOverflowButton}
            </BreadcrumbItem>
          )}

          {visibleItems.map((item, visibleIndex) => {
            const originalIndex = hiddenCount + visibleIndex;
            const isLast = originalIndex === items.length - 1;
            const isCurrent = item.isCurrent ?? isLast;
            const showSeparator = !isLast || showTrailingSeparator;
            const interactiveSeparator = Boolean(onSeparatorClick || renderSeparator);

            const defaultSeparatorButton = interactiveSeparator ? (
              <WinButton
                variant="subtle"
                size="icon-xs"
                aria-label={`展开 ${item.label}`}
                onClick={onSeparatorClick ? () => onSeparatorClick(item, originalIndex) : undefined}
                className="we:group we:size-(--we-breadcrumb-chevron-size) we:text-we-tertiary we:data-[state=open]:bg-we-subtle-active"
              >
                <ChevronRightRegular className="we:size-3 we:transition-transform we:duration-150 we:group-data-[state=open]:rotate-90" />
              </WinButton>
            ) : null;

            return (
              <React.Fragment key={item.id}>
                <BreadcrumbItem
                  data-we-crumb-id={item.id}
                  data-we-crumb-key={getSegmentCacheKey(item)}
                  className={cn("we:min-w-0 we:gap-0", isLast ? "we:shrink-[0.25]" : "we:shrink")}
                >
                  <WinButton
                    variant="subtle"
                    size="sm"
                    title={item.title ?? item.label}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => handleItemClick(item, originalIndex, isCurrent)}
                    className="we:h-(--we-breadcrumb-item-height) we:min-w-0 we:max-w-full we:shrink we:overflow-hidden we:px-0 we:ps-(--we-breadcrumb-item-padding-start) we:pe-(--we-breadcrumb-item-padding-end) we:text-(length:--we-font-body) we:leading-(--we-leading-body)"
                  >
                    <span className="we:truncate">{item.label}</span>
                  </WinButton>
                </BreadcrumbItem>

                {showSeparator && (
                  <BreadcrumbSeparator
                    role={interactiveSeparator ? undefined : "presentation"}
                    aria-hidden={interactiveSeparator ? undefined : true}
                    className="we:flex we:size-(--we-breadcrumb-chevron-size) we:shrink-0 we:items-center we:justify-center we:[&>svg]:size-3"
                  >
                    {renderSeparator ? (
                      renderSeparator(item, originalIndex, defaultSeparatorButton)
                    ) : interactiveSeparator ? (
                      defaultSeparatorButton
                    ) : (
                      <ChevronRightRegular className="we:size-3 we:text-we-tertiary" />
                    )}
                  </BreadcrumbSeparator>
                )}
              </React.Fragment>
            );
          })}
        </BreadcrumbList>
      </div>
    </Breadcrumb>
  );
}

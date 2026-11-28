import {
  ArrowClockwiseRegular,
  ArrowLeftRegular,
  ArrowRightRegular,
  ArrowUpRegular,
  ChevronRightRegular,
  SearchRegular,
} from "@fluentui/react-icons";
import { selectBreadcrumbs } from "@win-explorer/core";
import { FileIcon, cn } from "@win-explorer/ui";
import type { ReactNode } from "react";
import { useFinderStore } from "../../context/FinderContext";

/**
 * 顶部导航与地址栏（44px）：
 * 左侧导航按钮组（后退/前进/上一级/刷新）+ 胶囊圆角面包屑地址栏 + 搜索框 UI。
 * 注：P0-4 阶段仅呈现高保真 UI 壳层，真实导航与分段输入交互将在 P1-1 接入。
 */
export function NavigationBar() {
  const currentPath = useFinderStore((s) => s.currentPath);
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const currentFolderName = lastCrumb && !lastCrumb.isRoot ? lastCrumb.name : "此电脑";

  return (
    <div className="we:flex we:h-[44px] we:items-center we:gap-1.5 we:px-2.5">
      <div className="we:flex we:items-center we:gap-0.5">
        <NavIconButton label="后退" disabled>
          <ArrowLeftRegular className="we:size-4" />
        </NavIconButton>
        <NavIconButton label="前进" disabled>
          <ArrowRightRegular className="we:size-4" />
        </NavIconButton>
        <NavIconButton label="上一级" disabled={currentPath === "/"}>
          <ArrowUpRegular className="we:size-4" />
        </NavIconButton>
        <NavIconButton label="刷新">
          <ArrowClockwiseRegular className="we:size-4" />
        </NavIconButton>
      </div>

      {/* 胶囊圆角面包屑地址栏 */}
      <nav
        aria-label="地址栏"
        className="we:flex we:h-[32px] we:min-w-0 we:flex-1 we:items-center we:gap-1 we:overflow-hidden we:rounded-[var(--we-radius-control)] we:border we:border-[var(--we-border-control)] we:bg-[var(--we-control-bg)] we:px-2.5 we:transition-colors we:duration-[var(--we-duration-fast)] hover:we:bg-[var(--we-control-hover)]"
      >
        <FileIcon entry={{ kind: "directory", path: "/" }} size={16} className="we:shrink-0" />
        <div className="we:flex we:min-w-0 we:items-center we:gap-0.5 we:overflow-hidden">
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.path} className="we:flex we:min-w-0 we:items-center we:gap-0.5">
              {index > 0 && (
                <ChevronRightRegular className="we:size-3 we:shrink-0 we:text-[var(--we-text-tertiary)]" />
              )}
              <span className="we:truncate we:rounded-[var(--we-radius-control)] we:px-1.5 we:py-0.5 we:text-[12.5px] we:text-[var(--we-text-primary)] hover:we:bg-[var(--we-subtle-hover)]">
                {crumb.isRoot ? "此电脑" : crumb.name}
              </span>
            </div>
          ))}
        </div>
      </nav>

      {/* 搜索框（仅 UI 壳层，不实现搜索逻辑） */}
      <div className="we:flex we:h-[32px] we:w-[220px] we:shrink-0 we:items-center we:gap-2 we:rounded-[var(--we-radius-control)] we:border we:border-[var(--we-border-control)] we:bg-[var(--we-control-bg)] we:px-2.5 we:text-[var(--we-text-secondary)] we:transition-colors we:duration-[var(--we-duration-fast)] hover:we:bg-[var(--we-control-hover)]">
        <SearchRegular className="we:size-3.5 we:shrink-0 we:text-[var(--we-text-tertiary)]" />
        <input
          type="text"
          readOnly
          tabIndex={-1}
          aria-label="搜索"
          placeholder={`搜索 ${currentFolderName}`}
          className="we:w-full we:cursor-default we:border-0 we:bg-transparent we:p-0 we:text-[12.5px] we:text-[var(--we-text-primary)] we:outline-none placeholder:we:text-[var(--we-text-tertiary)]"
        />
      </div>
    </div>
  );
}

function NavIconButton({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "we:flex we:h-[30px] we:w-[30px] we:items-center we:justify-center we:rounded-[var(--we-radius-control)] we:border-0 we:bg-transparent we:transition-colors we:duration-[var(--we-duration-fast)]",
        disabled
          ? "we:cursor-default we:text-[var(--we-text-disabled)]"
          : "we:cursor-pointer we:text-[var(--we-text-primary)] hover:we:bg-[var(--we-subtle-hover)] active:we:bg-[var(--we-subtle-active)]"
      )}
    >
      {children}
    </button>
  );
}

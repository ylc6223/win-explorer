import {
  ArrowClockwiseRegular,
  ArrowLeftRegular,
  ArrowRightRegular,
  ArrowUpRegular,
  ChevronRightRegular,
  SearchRegular,
} from "@fluentui/react-icons";
import { selectBreadcrumbs } from "@win-explorer/core";
import { FileIcon, WinButton, WinInput } from "@win-explorer/ui";
import { useFinderStore } from "../../context/FinderContext";

/**
 * 顶部导航与地址栏：
 * 左侧导航按钮组（后退/前进/上一级/刷新）+ 胶囊圆角面包屑地址栏 + 搜索框 UI。
 * 注：P0-4 阶段仅呈现高保真 UI 壳层，真实导航与分段输入交互将在 P1-1 接入。
 */
export function NavigationBar() {
  const currentPath = useFinderStore((s) => s.currentPath);
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const currentFolderName = lastCrumb && !lastCrumb.isRoot ? lastCrumb.name : "此电脑";

  return (
    <div className="we:flex we:h-(--we-explorer-navigation-height) we:items-center we:border-b we:border-we-border-divider we:px-(--we-explorer-navigation-inset)">
      <div className="we:me-(--we-explorer-address-leading-gap) we:flex we:shrink-0 we:items-center we:gap-(--we-explorer-navigation-button-gap)">
        <WinButton size="icon" title="后退" aria-label="后退" disabled>
          <ArrowLeftRegular className="we:size-4" />
        </WinButton>
        <WinButton size="icon" title="前进" aria-label="前进" disabled>
          <ArrowRightRegular className="we:size-4" />
        </WinButton>
        <WinButton size="icon" title="上一级" aria-label="上一级" disabled={currentPath === "/"}>
          <ArrowUpRegular className="we:size-4" />
        </WinButton>
        <WinButton size="icon" title="刷新" aria-label="刷新">
          <ArrowClockwiseRegular className="we:size-4" />
        </WinButton>
      </div>

      {/* 胶囊圆角面包屑地址栏（采用 Win11 微立体边框） */}
      <nav
        aria-label="地址栏"
        className="we-control-elevation we:me-(--we-explorer-address-search-gap) we:flex we:h-(--we-input-height) we:min-w-0 we:flex-1 we:items-center we:gap-1 we:overflow-hidden we:rounded-we-control we:bg-we-control we:px-2.5 we:transition-colors we:duration-150 we:hover:bg-we-control-hover"
      >
        <FileIcon entry={{ kind: "directory", path: "/" }} size={16} className="we:shrink-0" />
        <div className="we:flex we:min-w-0 we:items-center we:overflow-hidden">
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.path} className="we:flex we:min-w-0 we:items-center">
              {index > 0 && (
                <span className="we:flex we:size-(--we-explorer-breadcrumb-chevron-size) we:shrink-0 we:items-center we:justify-center">
                  <ChevronRightRegular className="we:size-3 we:text-we-tertiary" />
                </span>
              )}
              <span className="we:truncate we:rounded-we-control we:ps-(--we-explorer-breadcrumb-padding-start) we:pe-(--we-explorer-breadcrumb-padding-end) we:py-0.5 we:text-[12.5px] we:text-we-primary we:hover:bg-we-subtle-hover">
                {crumb.isRoot ? "此电脑" : crumb.name}
              </span>
            </div>
          ))}
        </div>
      </nav>

      {/* 搜索框（仅 UI 壳层，不实现搜索逻辑） */}
      <WinInput
        readOnly
        tabIndex={-1}
        aria-label="搜索"
        placeholder={`搜索 ${currentFolderName}`}
        leadingIcon={<SearchRegular className="we:size-3.5" />}
        wrapperClassName="we-explorer-search we:min-w-0"
      />
    </div>
  );
}

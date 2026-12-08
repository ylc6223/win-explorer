import {
  ArrowClockwiseRegular,
  ArrowLeftRegular,
  ArrowRightRegular,
  ArrowUpRegular,
  ChevronRightRegular,
  SearchRegular,
} from "@fluentui/react-icons";
import {
  dirname,
  isRoot,
  selectBreadcrumbs,
  selectCanGoBack,
  selectCanGoForward,
  selectCanGoUp,
} from "@win-explorer/core";
import { FileIcon, WinButton, WinInput, cn } from "@win-explorer/ui";
import { useCallback } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";

/**
 * 顶部导航与地址栏：
 * 导航按钮组（后退/前进/上一级/刷新）+ 可点击面包屑地址栏 + 搜索框。
 */
export function NavigationBar() {
  const storeApi = useFinderStoreApi();
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));
  const canGoBack = useFinderStore(selectCanGoBack);
  const canGoForward = useFinderStore(selectCanGoForward);
  const canGoUp = useFinderStore(selectCanGoUp);

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const currentFolderName = lastCrumb && !lastCrumb.isRoot ? lastCrumb.name : "此电脑";

  const handleBack = useCallback(() => {
    void storeApi.getState().goBack();
  }, [storeApi]);

  const handleForward = useCallback(() => {
    void storeApi.getState().goForward();
  }, [storeApi]);

  const handleUp = useCallback(() => {
    const path = storeApi.getState().currentPath;
    if (isRoot(path)) return;
    void storeApi.getState().navigate(dirname(path));
  }, [storeApi]);

  const handleRefresh = useCallback(() => {
    void storeApi.getState().refresh();
  }, [storeApi]);

  const handleBreadcrumbClick = useCallback(
    (path: string, isCurrent: boolean) => {
      if (isCurrent) return;
      void storeApi.getState().navigate(path);
    },
    [storeApi]
  );

  return (
    <div className="we:flex we:h-(--we-explorer-navigation-height) we:items-center we:border-b we:border-we-border-divider we:px-(--we-explorer-navigation-inset)">
      <div className="we:me-(--we-explorer-address-leading-gap) we:flex we:shrink-0 we:items-center we:gap-(--we-explorer-navigation-button-gap)">
        <WinButton
          size="icon"
          title="后退"
          aria-label="后退"
          disabled={!canGoBack}
          onClick={handleBack}
        >
          <ArrowLeftRegular className="we:size-4" />
        </WinButton>
        <WinButton
          size="icon"
          title="前进"
          aria-label="前进"
          disabled={!canGoForward}
          onClick={handleForward}
        >
          <ArrowRightRegular className="we:size-4" />
        </WinButton>
        <WinButton
          size="icon"
          title="上一级"
          aria-label="上一级"
          disabled={!canGoUp}
          onClick={handleUp}
        >
          <ArrowUpRegular className="we:size-4" />
        </WinButton>
        <WinButton size="icon" title="刷新" aria-label="刷新" onClick={handleRefresh}>
          <ArrowClockwiseRegular className="we:size-4" />
        </WinButton>
      </div>

      {/* 胶囊圆角面包屑地址栏（采用 Win11 微立体边框） */}
      <nav
        aria-label="地址栏"
        className="we-control-elevation we:me-(--we-explorer-address-search-gap) we:flex we:h-(--we-input-height) we:min-w-0 we:flex-1 we:items-center we:gap-1 we:overflow-hidden we:rounded-we-control we:bg-we-control we:px-2.5 we:transition-colors we:duration-150 we:hover:bg-we-control-hover"
      >
        <FileIcon entry={{ kind: "directory", path: "/" }} size={16} className="we:shrink-0" />
        <ol className="we:m-0 we:flex we:min-w-0 we:flex-1 we:list-none we:items-center we:overflow-hidden we:p-0">
          {breadcrumbs.map((crumb, index) => {
            const label = crumb.isRoot ? "此电脑" : crumb.name;
            return (
              <li
                key={crumb.path}
                className={cn(
                  "we:flex we:min-w-0 we:items-center",
                  crumb.isCurrent ? "we:shrink-[0.25]" : "we:shrink"
                )}
              >
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className="we:flex we:size-(--we-explorer-breadcrumb-chevron-size) we:shrink-0 we:items-center we:justify-center"
                  >
                    <ChevronRightRegular className="we:size-3 we:text-we-tertiary" />
                  </span>
                )}
                <WinButton
                  variant="subtle"
                  size="sm"
                  title={label}
                  aria-current={crumb.isCurrent ? "page" : undefined}
                  onClick={() => handleBreadcrumbClick(crumb.path, crumb.isCurrent)}
                  className="we:h-6 we:min-w-0 we:max-w-full we:shrink we:overflow-hidden we:px-0 we:ps-(--we-explorer-breadcrumb-padding-start) we:pe-(--we-explorer-breadcrumb-padding-end) we:text-[12.5px]"
                >
                  <span className="we:truncate">{label}</span>
                </WinButton>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* 搜索框（仅 UI 壳层，不实现搜索逻辑） */}
      <WinInput
        readOnly
        tabIndex={-1}
        aria-label="搜索"
        placeholder={`搜索 ${currentFolderName}`}
        leadingIcon={<SearchRegular className="we:size-3.5" />}
        wrapperClassName="we-explorer-search we:min-w-0 we:shrink-0"
      />
    </div>
  );
}

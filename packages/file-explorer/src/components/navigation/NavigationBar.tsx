import {
  ArrowClockwiseRegular,
  ArrowLeftRegular,
  ArrowRightRegular,
  ArrowUpRegular,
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
import {
  FileIcon,
  WinBreadcrumb,
  type WinBreadcrumbItem,
  WinButton,
  WinInput,
} from "@win-explorer/ui";
import { useCallback, useMemo } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";

/**
 * 顶部导航与地址栏：
 * 导航按钮组（后退/前进/上一级/刷新）+ WinBreadcrumb 面包屑地址栏 + 搜索框。
 */
export function NavigationBar() {
  const storeApi = useFinderStoreApi();
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));
  const canGoBack = useFinderStore(selectCanGoBack);
  const canGoForward = useFinderStore(selectCanGoForward);
  const canGoUp = useFinderStore(selectCanGoUp);

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const currentFolderName = lastCrumb && !lastCrumb.isRoot ? lastCrumb.name : "此电脑";

  const breadcrumbItems = useMemo<WinBreadcrumbItem[]>(
    () =>
      breadcrumbs.map((crumb) => ({
        id: crumb.path,
        label: crumb.isRoot ? "此电脑" : crumb.name,
        isCurrent: crumb.isCurrent,
      })),
    [breadcrumbs]
  );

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
    (item: WinBreadcrumbItem) => {
      void storeApi.getState().navigate(item.id);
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
          <ArrowLeftRegular className="we:size-3.5" />
        </WinButton>
        <WinButton
          size="icon"
          title="前进"
          aria-label="前进"
          disabled={!canGoForward}
          onClick={handleForward}
        >
          <ArrowRightRegular className="we:size-3.5" />
        </WinButton>
        <WinButton
          size="icon"
          title="上一级"
          aria-label="上一级"
          disabled={!canGoUp}
          onClick={handleUp}
        >
          <ArrowUpRegular className="we:size-3.5" />
        </WinButton>
        <WinButton size="icon" title="刷新" aria-label="刷新" onClick={handleRefresh}>
          <ArrowClockwiseRegular className="we:size-3.5" />
        </WinButton>
      </div>

      {/* Win11 面包屑地址栏（使用 @win-explorer/ui 的 WinBreadcrumb） */}
      <WinBreadcrumb
        aria-label="地址栏"
        items={breadcrumbItems}
        leading={<FileIcon entry={{ kind: "directory", path: "/" }} size={16} />}
        onItemClick={handleBreadcrumbClick}
        className="we:me-(--we-explorer-address-search-gap)"
      />

      {/* 搜索框（目前仅展示静态外观，放大镜位于右侧并采用柔和描边以对齐 Windows 11） */}
      <WinInput
        readOnly
        tabIndex={-1}
        aria-label="搜索"
        placeholder={`在 ${currentFolderName} 中搜索`}
        trailingSlot={<SearchRegular className="we:size-3.5 we:text-we-tertiary" />}
        wrapperClassName="we-explorer-search we:min-w-0 we:shrink-0 we:border-we-border-control"
      />
    </div>
  );
}

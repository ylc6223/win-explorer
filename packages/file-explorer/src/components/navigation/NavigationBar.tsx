import {
  ArrowClockwiseRegular,
  ArrowLeftRegular,
  ArrowRightRegular,
  ArrowUpRegular,
} from "@fluentui/react-icons";
import {
  dirname,
  isRoot,
  selectCanGoBack,
  selectCanGoForward,
  selectCanGoUp,
} from "@win-explorer/core";
import { WinButton } from "@win-explorer/ui";
import { type Ref, useCallback } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import { AddressBar, type AddressBarHandle } from "./AddressBar";
import { SearchBox, type SearchBoxHandle } from "./SearchBox";

export interface NavigationBarProps {
  /** 地址栏命令式句柄（用于 Alt+D / Ctrl+L 触发编辑态） */
  addressBarRef?: Ref<AddressBarHandle>;
  /** 搜索框命令式句柄（用于 Ctrl/Cmd+F 触发聚焦） */
  searchBoxRef?: Ref<SearchBoxHandle>;
  /** 退出地址栏编辑态或清空搜索时将焦点交回主内容区 */
  onRestoreFocus?: () => void;
}

/**
 * 顶部导航与地址栏：
 * 导航按钮组（后退/前进/上一级/刷新）+ Win11 地址栏（面包屑/路径编辑）+ 外部驱动搜索框。
 */
export function NavigationBar({ addressBarRef, searchBoxRef, onRestoreFocus }: NavigationBarProps) {
  const storeApi = useFinderStoreApi();
  const canGoBack = useFinderStore(selectCanGoBack);
  const canGoForward = useFinderStore(selectCanGoForward);
  const canGoUp = useFinderStore(selectCanGoUp);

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

  return (
    <div className="we:flex we:h-(--we-explorer-navigation-height) we:min-w-0 we:items-center we:border-b we:border-we-border-divider we:px-(--we-explorer-navigation-inset)">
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

      {/* Win11 地址栏（面包屑、> 子目录与 ... 溢出下拉、点击空白或快捷键进入编辑态） */}
      <AddressBar
        ref={addressBarRef}
        onRestoreFocus={onRestoreFocus}
        className="we:me-(--we-explorer-address-search-gap) we:min-w-[80px]"
      />

      {/* 外部适配器驱动的搜索框（不支持 search 时自动禁用置灰） */}
      <SearchBox ref={searchBoxRef} onRestoreFocus={onRestoreFocus} />
    </div>
  );
}

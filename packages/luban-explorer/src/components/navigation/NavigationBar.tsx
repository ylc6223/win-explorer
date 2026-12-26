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
import { LubanButton } from "@win-explorer/ui/luban";
import { type Ref, useCallback } from "react";
import { useFinderStore, useFinderStoreApi, useLubanView } from "../../context";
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
 * LUBAN 顶部导航栏：后退 / 前进 / 上一级 / 刷新 + 分段面包屑路径栏 + 搜索框。
 */
export function NavigationBar({ addressBarRef, searchBoxRef, onRestoreFocus }: NavigationBarProps) {
  const storeApi = useFinderStoreApi();
  const { activeTagId, setActiveTagId, refreshActiveTag } = useLubanView();
  const canGoBack = useFinderStore(selectCanGoBack);
  const canGoForward = useFinderStore(selectCanGoForward);
  const canGoUp = useFinderStore(selectCanGoUp);

  const handleBack = useCallback(() => {
    setActiveTagId(null);
    void storeApi.getState().goBack();
  }, [setActiveTagId, storeApi]);

  const handleForward = useCallback(() => {
    setActiveTagId(null);
    void storeApi.getState().goForward();
  }, [setActiveTagId, storeApi]);

  const handleUp = useCallback(() => {
    setActiveTagId(null);
    const path = storeApi.getState().currentPath;
    if (isRoot(path)) return;
    void storeApi.getState().navigate(dirname(path));
  }, [setActiveTagId, storeApi]);

  const handleRefresh = useCallback(() => {
    if (activeTagId) {
      refreshActiveTag();
      return;
    }
    void storeApi.getState().refresh();
  }, [activeTagId, refreshActiveTag, storeApi]);

  return (
    <div
      data-slot="navigation-bar"
      className="le:flex le:h-[var(--luban-size-44)] le:min-w-0 le:shrink-0 le:items-center le:gap-2 le:border-b le:border-luban-divider le:bg-luban-panel le:px-3"
    >
      <div className="le:flex le:shrink-0 le:items-center le:gap-1">
        <LubanButton
          variant="ghost"
          size="icon-sm"
          title="后退"
          aria-label="后退"
          disabled={!canGoBack}
          onClick={handleBack}
        >
          <ArrowLeftRegular className="le:size-4" />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          title="前进"
          aria-label="前进"
          disabled={!canGoForward}
          onClick={handleForward}
        >
          <ArrowRightRegular className="le:size-4" />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          title="上一级"
          aria-label="上一级"
          disabled={!canGoUp}
          onClick={handleUp}
        >
          <ArrowUpRegular className="le:size-4" />
        </LubanButton>
        <LubanButton
          variant="ghost"
          size="icon-sm"
          title="刷新"
          aria-label="刷新"
          onClick={handleRefresh}
        >
          <ArrowClockwiseRegular className="le:size-4" />
        </LubanButton>
      </div>

      <AddressBar ref={addressBarRef} onRestoreFocus={onRestoreFocus} />
      <SearchBox ref={searchBoxRef} onRestoreFocus={onRestoreFocus} />
    </div>
  );
}

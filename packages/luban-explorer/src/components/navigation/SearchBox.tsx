import { DismissRegular, SearchRegular, SpinnerIosRegular } from "@fluentui/react-icons";
import { selectBreadcrumbs } from "@win-explorer/core";
import { LubanButton, LubanInput, cn } from "@win-explorer/ui/luban";
import {
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useImperativeHandle,
  useRef,
} from "react";
import { useFinderStore, useFinderStoreApi, useLubanView } from "../../context";

export interface SearchBoxHandle {
  /** 当数据源支持搜索时，聚焦并全选搜索输入框 */
  focusSearchInput: () => void;
}

export interface SearchBoxProps {
  /** 命令式句柄（供 Ctrl/Cmd+F 快捷键聚焦） */
  ref?: Ref<SearchBoxHandle>;
  /** 清空搜索或按 Esc 退出搜索时，将焦点交回主内容区 */
  onRestoreFocus?: () => void;
  className?: string;
}

/**
 * LUBAN 顶部搜索框（由外部 adapter.search 能力驱动）：
 * - 不支持 search 时禁用置灰
 * - 输入关键词时自动退出标签筛选并触发防抖搜索，支持搜索中提示、一键清空与 Esc 退出
 */
export function SearchBox({ ref, onRestoreFocus, className }: SearchBoxProps) {
  const storeApi = useFinderStoreApi();
  const { setActiveTagId } = useLubanView();
  const inputRef = useRef<HTMLInputElement>(null);

  const canSearch = useFinderStore((s) => s.capabilities.search);
  const query = useFinderStore((s) => s.search.query);
  const searchStatus = useFinderStore((s) => s.search.status);
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const currentFolderName = lastCrumb && !lastCrumb.isRoot ? lastCrumb.name : "全部文件";

  const focusSearchInput = useCallback(() => {
    if (!storeApi.getState().capabilities.search) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [storeApi]);

  useImperativeHandle(
    ref,
    () => ({
      focusSearchInput,
    }),
    [focusSearchInput]
  );

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      if (!storeApi.getState().capabilities.search) return;
      setActiveTagId(null);
      storeApi.getState().setQuery(event.target.value);
    },
    [setActiveTagId, storeApi]
  );

  const handleClear = useCallback(() => {
    storeApi.getState().clearSearch();
    onRestoreFocus?.();
  }, [onRestoreFocus, storeApi]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        storeApi.getState().clearSearch();
        onRestoreFocus?.();
      }
    },
    [onRestoreFocus, storeApi]
  );

  const isSearching = canSearch && searchStatus === "searching";
  const hasQuery = canSearch && query.length > 0;
  const placeholder = canSearch ? `在 ${currentFolderName} 中搜索` : "当前数据源不支持搜索";

  return (
    <LubanInput
      ref={inputRef}
      data-slot="search-input"
      data-searching={isSearching ? "true" : undefined}
      value={canSearch ? query : ""}
      disabled={!canSearch}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      aria-label="搜索"
      title={!canSearch ? "当前数据源不支持搜索" : undefined}
      placeholder={placeholder}
      leadingIcon={
        isSearching ? (
          <SpinnerIosRegular className="le:size-3.5 le:animate-spin le:text-luban-accent" />
        ) : (
          <SearchRegular className="le:size-3.5 le:text-luban-secondary" />
        )
      }
      trailingSlot={
        hasQuery ? (
          <LubanButton
            variant="ghost"
            size="icon-sm"
            tabIndex={-1}
            aria-label="清空搜索"
            title="清空搜索"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
            className="le:size-6 le:text-luban-hint le:hover:text-luban-primary"
          >
            <DismissRegular className="le:size-3.5" />
          </LubanButton>
        ) : undefined
      }
      wrapperClassName={cn("le:w-[240px] le:shrink-0", className)}
    />
  );
}

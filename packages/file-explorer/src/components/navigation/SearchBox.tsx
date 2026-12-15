import { DismissRegular, SearchRegular } from "@fluentui/react-icons";
import { selectBreadcrumbs } from "@win-explorer/core";
import { WinButton, WinInput, cn } from "@win-explorer/ui";
import {
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useImperativeHandle,
  useRef,
} from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";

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
 * 顶部搜索框（完全由外部 adapter.search 能力驱动，不做本地过滤兜底）：
 * - 当 `capabilities.search === false` 时直接禁用置灰并提示不支持搜索
 * - 当 `capabilities.search === true` 时将输入同步给 core 防抖调用外部搜索，支持清空按钮与 Esc 退出
 */
export function SearchBox({ ref, onRestoreFocus, className }: SearchBoxProps) {
  const storeApi = useFinderStoreApi();
  const inputRef = useRef<HTMLInputElement>(null);

  const canSearch = useFinderStore((s) => s.capabilities.search);
  const query = useFinderStore((s) => s.search.query);
  const breadcrumbs = useFinderStore((s) => selectBreadcrumbs(s));

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const currentFolderName = lastCrumb && !lastCrumb.isRoot ? lastCrumb.name : "此电脑";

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
      storeApi.getState().setQuery(event.target.value);
    },
    [storeApi]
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

  const placeholder = canSearch ? `在 ${currentFolderName} 中搜索` : "当前数据源不支持搜索";
  const hasQuery = canSearch && query.length > 0;

  return (
    <WinInput
      ref={inputRef}
      value={canSearch ? query : ""}
      disabled={!canSearch}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      aria-label="搜索"
      title={!canSearch ? "当前数据源不支持搜索" : undefined}
      placeholder={placeholder}
      trailingSlot={
        hasQuery ? (
          <WinButton
            variant="subtle"
            size="icon-xs"
            tabIndex={-1}
            aria-label="清空搜索"
            title="清空搜索"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
            className="we:size-6 we:text-we-tertiary we:hover:text-we-primary"
          >
            <DismissRegular className="we:size-3.5" />
          </WinButton>
        ) : (
          <SearchRegular className="we:size-3.5 we:text-we-tertiary" />
        )
      }
      wrapperClassName={cn(
        "we-explorer-search we:min-w-0 we:shrink-0 we:border-we-border-control",
        !canSearch && "we:opacity-60",
        hasQuery && "we:pe-1",
        className
      )}
    />
  );
}

import { LubanButton, LubanIcon, cn } from "@win-explorer/ui/luban";
import type { Ref } from "react";
import { useExplorerCommand, useIsInsideLubanWindow } from "../../context";
import { AddressBar, type AddressBarHandle } from "./AddressBar";
import { SearchBox, type SearchBoxHandle } from "./SearchBox";

export interface NavigationBarProps {
  addressBarRef?: Ref<AddressBarHandle>;
  searchBoxRef?: Ref<SearchBoxHandle>;
  onRestoreFocus?: () => void;
}

/**
 * LUBAN 顶部导航栏（对齐 Figma `Navigation / 路径与搜索`：44px 高、无底边框、导航历史 176px 宽含分隔线）。
 */
export function NavigationBar({ addressBarRef, searchBoxRef, onRestoreFocus }: NavigationBarProps) {
  const isInsideWindow = useIsInsideLubanWindow();
  const back = useExplorerCommand("back");
  const forward = useExplorerCommand("forward");
  const up = useExplorerCommand("up");
  const refresh = useExplorerCommand("refresh");

  return (
    <div
      data-slot="navigation-bar"
      className={cn(
        "le:flex le:h-[var(--luban-size-44)] le:min-w-0 le:shrink-0 le:items-center le:gap-2 le:border-0 le:border-b le:border-solid le:border-luban-divider le:px-4",
        !isInsideWindow ? "le:bg-luban-content" : "le:bg-luban-panel"
      )}
    >
      <div className="le:flex le:min-w-0 le:flex-1 le:items-center le:gap-8">
        <div className="le:flex le:w-[176px] le:shrink-0 le:items-center le:justify-between">
          <LubanButton
            variant="ghost"
            size="icon-sm"
            title="后退"
            aria-label="后退"
            disabled={!back.enabled}
            onClick={() => void back.run()}
            className={!back.enabled ? "le:opacity-35" : undefined}
          >
            <LubanIcon name="nav-back" size={20} />
          </LubanButton>
          <LubanButton
            variant="ghost"
            size="icon-sm"
            title="前进"
            aria-label="前进"
            disabled={!forward.enabled}
            onClick={() => void forward.run()}
            className={!forward.enabled ? "le:opacity-35" : undefined}
          >
            <LubanIcon name="nav-forward" size={20} />
          </LubanButton>
          <LubanButton
            variant="ghost"
            size="icon-sm"
            title="上一级"
            aria-label="上一级"
            disabled={!up.enabled}
            onClick={() => void up.run()}
            className={!up.enabled ? "le:opacity-35" : undefined}
          >
            <LubanIcon name="nav-up" size={20} />
          </LubanButton>
          <span aria-hidden="true" className="le:h-4 le:w-px le:shrink-0 le:bg-luban-divider" />
          <LubanButton
            variant="ghost"
            size="icon-sm"
            title="刷新"
            aria-label="刷新"
            disabled={!refresh.enabled}
            onClick={() => void refresh.run()}
          >
            <LubanIcon name="nav-refresh" size={20} />
          </LubanButton>
        </div>

        <AddressBar ref={addressBarRef} onRestoreFocus={onRestoreFocus} />
      </div>

      <div className="le:w-[320px] le:shrink-0">
        <SearchBox ref={searchBoxRef} onRestoreFocus={onRestoreFocus} />
      </div>
    </div>
  );
}

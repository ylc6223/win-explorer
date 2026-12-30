import type { FileItem } from "@win-explorer/core";
import {
  LubanContextMenuCheckboxItem,
  LubanContextMenuItem,
  LubanContextMenuSeparator,
  LubanContextMenuSub,
  LubanContextMenuSubContent,
  LubanContextMenuSubTrigger,
  LubanIcon,
} from "@win-explorer/ui/luban";
import { useState } from "react";
import { tagIds, tagTargets } from "../../commands/tagCommands";
import {
  useExplorerAdapter,
  useExplorerCommand,
  useExplorerLayout,
  useExplorerTags,
  useFinderStore,
} from "../../context";

import { useSelectedItems } from "../../hooks/useDisplayedItems";

function Dot({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="le:mx-1 le:inline-block le:size-2 le:rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}

export function TagSubmenu({
  target,
  items,
  onManage,
}: { target: FileItem; items: readonly FileItem[]; onManage: () => void }) {
  const { tags } = useExplorerTags();
  const api = useExplorerAdapter().tags;
  const assign = useExplorerCommand("assignTags");
  const manage = useExplorerCommand("manageTags");
  const selection = useFinderStore((state) => state.selectedPaths);
  const [busy, setBusy] = useState(false);
  const { viewMode } = useExplorerLayout();
  const selected = useSelectedItems();
  // 分栏视图的子列来自已展开目录，根列的 items 中没有这些条目。
  const targets = tagTargets(viewMode === "columns" ? selected : items, selection, target.path);
  if (!assign.enabled || !targets.length || (!tags.length && !api?.create)) return null;
  const bound = tags.filter((tag) => targets.some((item) => tagIds(item).includes(tag.id)));
  async function change(tagId: string | null) {
    if (busy) return;
    setBusy(true);
    try {
      await assign.run({
        targetPath: target.path,
        tagId,
        targets: targets.map((item) => item.path),
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <LubanContextMenuSeparator />
      <LubanContextMenuSub>
        <LubanContextMenuSubTrigger icon={<LubanIcon name="tag" size={16} />}>
          标签…{" "}
          <span className="le:ml-2">
            {bound.map((tag) => (
              <Dot key={tag.id} color={tag.color} />
            ))}
          </span>
        </LubanContextMenuSubTrigger>
        <LubanContextMenuSubContent className="le-scroll le:max-h-[var(--radix-context-menu-content-available-height)] le:max-w-[280px] le:overflow-y-auto">
          {tags.map((tag) => {
            const count = targets.filter((item) => tagIds(item).includes(tag.id)).length;
            return (
              <LubanContextMenuCheckboxItem
                key={tag.id}
                checked={count === targets.length || (count ? "indeterminate" : false)}
                disabled={busy}
                onSelect={(event) => {
                  event.preventDefault();
                  change(tag.id);
                }}
              >
                <Dot color={tag.color} /> {tag.name}
                {count > 0 && count < targets.length ? "（部分）" : ""}
              </LubanContextMenuCheckboxItem>
            );
          })}
          <LubanContextMenuSeparator />
          {api?.create && (
            <LubanContextMenuItem
              disabled={busy}
              onSelect={() => {
                onManage();
                manage.run({ newTag: true });
              }}
            >
              ＋ 新建标签
            </LubanContextMenuItem>
          )}
          <LubanContextMenuItem
            disabled={busy || !targets.some((item) => tagIds(item).length)}
            onSelect={() => change(null)}
          >
            清空此文件标签
          </LubanContextMenuItem>
        </LubanContextMenuSubContent>
      </LubanContextMenuSub>
    </>
  );
}

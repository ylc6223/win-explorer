import { type FileItem, dirname, formatItemType } from "@win-explorer/core";
import { LubanFileIcon, LubanIcon, cn } from "@win-explorer/ui/luban";
import { useMemo } from "react";
import { useFinderStore, useFinderStoreApi } from "../../context";
import {
  resolveSelectedItems,
  summarizeSelectedItems,
  useDisplayedItems,
} from "../../hooks/useDisplayedItems";
import type { LubanFileMeta } from "../../types";
import {
  formatItemCreatedAt,
  formatItemModifiedAt,
  formatPreviewItemSize,
  formatSelectionSize,
} from "../content/formatters";

interface DetailEntry {
  key: string;
  label: string;
  value: string;
}

function buildDetailEntries(item: FileItem): DetailEntry[] {
  const meta = item.meta as LubanFileMeta | undefined;
  const entries: Array<{ key: string; label: string; value: string | undefined }> = [
    { key: "type", label: "类型", value: formatItemType(item) },
    { key: "size", label: "大小", value: formatPreviewItemSize(item) },
    { key: "resolution", label: "分辨率", value: meta?.resolution },
    { key: "modifiedAt", label: "修改日期", value: formatItemModifiedAt(item) },
    { key: "createdAt", label: "创建日期", value: formatItemCreatedAt(item) },
    { key: "location", label: "位置", value: dirname(item.path) },
  ];

  if (Array.isArray(meta?.previewDetails)) {
    for (const [idx, detail] of meta.previewDetails.entries()) {
      if (detail?.label?.trim() && detail?.value?.trim()) {
        entries.push({
          key: `meta-${idx}-${detail.label.trim()}`,
          label: detail.label.trim(),
          value: detail.value.trim(),
        });
      }
    }
  }

  return entries.filter((entry): entry is DetailEntry => Boolean(entry.value?.trim()));
}

/**
 * 右侧预览与详情面板（对齐 Figma A04 / A05 / A07）：
 * - 空选时展示 80×80 托盘缺省图标与“请选择要预览的项目”；
 * - 多选时显示已选数量与总大小；
 * - 单选时展示 288×200 预览框（大图缩略图或 120×120 类型图标）、16px 标题与 92px 标签列元信息。
 */
export function PreviewPane() {
  const storeApi = useFinderStoreApi();
  const { items: displayedItems } = useDisplayedItems();
  const selectedPaths = useFinderStore((s) => s.selectedPaths);
  const cache = useFinderStore((s) => s.cache);

  const selectedItems = useMemo(() => {
    void selectedPaths;
    void cache;
    return resolveSelectedItems(storeApi.getState(), displayedItems);
  }, [cache, displayedItems, selectedPaths, storeApi]);
  const selectionSummary = useMemo(() => summarizeSelectedItems(selectedItems), [selectedItems]);

  const singleItem = selectedItems.length === 1 ? selectedItems[0] : null;
  const details = useMemo(() => (singleItem ? buildDetailEntries(singleItem) : []), [singleItem]);

  return (
    <aside
      data-slot="preview-pane"
      aria-label="预览与详情"
      className="le-scroll le:flex le:w-[320px] le:shrink-0 le:flex-col le:gap-4 le:overflow-y-auto le:border-0 le:border-l le:border-solid le:border-luban-divider le:bg-luban-content le:p-4"
    >
      {selectedItems.length === 0 ? (
        <div className="le:flex le:flex-1 le:flex-col le:items-center le:justify-center le:gap-3 le:text-center">
          <LubanIcon name="preview-empty" size={80} />
          <span className="le-text-label le:text-luban-hint">请选择要预览的项目</span>
        </div>
      ) : selectedItems.length > 1 ? (
        <div className="le:flex le:flex-1 le:flex-col le:items-center le:justify-center le:gap-1.5 le:text-center">
          <span className="le-text-label le:text-luban-primary">
            已选择 {selectedItems.length} 个项目
          </span>
          {selectionSummary.totalSize !== null && (
            <span className="le-text-body le:tabular-nums le:text-luban-secondary">
              总大小：{formatSelectionSize(selectionSummary.totalSize)}
            </span>
          )}
        </div>
      ) : singleItem ? (
        <>
          <div className="le:flex le:h-[200px] le:w-full le:shrink-0 le:items-center le:justify-center le:overflow-hidden le:rounded-luban-8 le:bg-luban-panel">
            {singleItem.thumbnailUrl ? (
              <img
                src={singleItem.thumbnailUrl}
                alt={singleItem.name}
                className="le:max-h-full le:max-w-full le:object-contain"
              />
            ) : (
              <LubanFileIcon entry={singleItem} size={120} />
            )}
          </div>

          <div className="le:flex le:flex-col">
            <h3
              title={singleItem.name}
              className="le:m-0 le:break-words le:text-[16px] le:leading-4 le:font-normal le:text-luban-primary"
            >
              {singleItem.name}
            </h3>
          </div>

          {details.length > 0 && (
            <dl className="le:m-0 le:flex le:flex-col le:gap-3 le:border-0 le:border-t le:border-solid le:border-luban-divider le:pt-4">
              {details.map((entry) => (
                <div key={entry.key} className="le:grid le:grid-cols-[92px_1fr] le:gap-0">
                  <dt className="le-text-body le:text-luban-hint">{entry.label}</dt>
                  <dd
                    className={cn(
                      "le-text-body le:m-0 le:break-words le:text-luban-secondary",
                      entry.key === "location" && "le:leading-[21px]"
                    )}
                  >
                    {entry.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </>
      ) : null}
    </aside>
  );
}

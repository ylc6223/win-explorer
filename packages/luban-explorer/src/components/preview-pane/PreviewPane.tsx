import {
  type FileItem,
  dirname,
  formatItemType,
  selectSelectedItems,
  selectSelectionSummary,
} from "@win-explorer/core";
import { FileIcon } from "@win-explorer/ui/luban";
import { useMemo } from "react";
import { useFinderStore, useLubanView } from "../../context";
import type { LubanFileMeta } from "../../types";
import {
  formatItemCreatedAt,
  formatItemModifiedAt,
  formatItemSize,
  formatSelectionSize,
} from "../content/formatters";

interface DetailEntry {
  label: string;
  value: string;
}

function buildDetailEntries(item: FileItem): DetailEntry[] {
  const meta = item.meta as LubanFileMeta | undefined;
  const entries: Array<{ label: string; value: string | undefined }> = [
    { label: "类型", value: formatItemType(item) },
    { label: "大小", value: formatItemSize(item) },
    { label: "分辨率", value: meta?.resolution },
    { label: "修改日期", value: formatItemModifiedAt(item) },
    { label: "创建日期", value: formatItemCreatedAt(item) },
    { label: "位置", value: dirname(item.path) },
  ];

  if (Array.isArray(meta?.previewDetails)) {
    for (const detail of meta.previewDetails) {
      if (detail?.label?.trim() && detail?.value?.trim()) {
        entries.push({ label: detail.label.trim(), value: detail.value.trim() });
      }
    }
  }

  return entries.filter((entry): entry is DetailEntry => Boolean(entry.value?.trim()));
}

/**
 * 右侧预览与详情面板：
 * - 空选时提示选择文件或文件夹；
 * - 多选时显示已选数量与总大小；
 * - 单选时展示大图缩略图（若有 `thumbnailUrl`）或类型图标，以及过滤空值后的元信息列表。
 */
export function PreviewPane() {
  const { activeTagId, tagFilterState } = useLubanView();
  const selectedPaths = useFinderStore((s) => s.selectedPaths);
  const storeSelectedItems = useFinderStore(selectSelectedItems);
  const selectionSummary = useFinderStore(selectSelectionSummary);

  const selectedItems = useMemo(() => {
    if (storeSelectedItems.length > 0 || !activeTagId) return storeSelectedItems;
    // 标签筛选模式下兜底匹配当前 tagFilterState 中的选中条目
    return tagFilterState.items.filter((item) => selectedPaths.has(item.path));
  }, [activeTagId, selectedPaths, storeSelectedItems, tagFilterState.items]);

  const singleItem = selectedItems.length === 1 ? selectedItems[0] : null;
  const details = useMemo(() => (singleItem ? buildDetailEntries(singleItem) : []), [singleItem]);

  return (
    <aside
      data-slot="preview-pane"
      aria-label="预览与详情"
      className="le-scroll le:flex le:w-[280px] le:shrink-0 le:flex-col le:gap-4 le:overflow-y-auto le:border-l le:border-luban-divider le:bg-luban-panel le:p-4"
    >
      {selectedItems.length === 0 ? (
        <div className="le:flex le:flex-1 le:flex-col le:items-center le:justify-center le:gap-2 le:text-center">
          <span className="le-text-body le:text-luban-hint">
            选择一个文件或文件夹以查看预览和详情
          </span>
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
          <div className="le:flex le:h-[180px] le:w-full le:shrink-0 le:items-center le:justify-center le:overflow-hidden le:rounded-luban-8 le:border le:border-luban-divider le:bg-luban-content le:p-3">
            {singleItem.thumbnailUrl ? (
              <img
                src={singleItem.thumbnailUrl}
                alt={singleItem.name}
                className="le:max-h-full le:max-w-full le:rounded-luban-6 le:object-contain"
              />
            ) : (
              <FileIcon entry={singleItem} size={64} />
            )}
          </div>

          <div className="le:flex le:flex-col le:gap-1">
            <h3
              title={singleItem.name}
              className="le-text-label le:m-0 le:break-words le:font-medium le:text-luban-primary"
            >
              {singleItem.name}
            </h3>
          </div>

          {details.length > 0 && (
            <dl className="le:m-0 le:flex le:flex-col le:gap-2 le:border-t le:border-luban-divider le:pt-3">
              {details.map((entry, idx) => (
                <div
                  key={`${entry.label}-${idx}`}
                  className="le:grid le:grid-cols-[72px_1fr] le:gap-2"
                >
                  <dt className="le-text-body le:text-luban-hint">{entry.label}</dt>
                  <dd className="le-text-body le:m-0 le:break-words le:text-luban-primary">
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

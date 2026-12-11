import type { FinderActionName } from "../actions/actions.js";

/** 动作名称到快捷键组合列表的映射（如 `"Mod+Shift+n"`、`"Delete"`、`"F2"`）；设为 `null` 表示禁用该动作的快捷键 */
export type ShortcutMap = Partial<Record<FinderActionName, string[] | null>>;

/** 默认快捷键映射表（`Mod` 在 macOS 上匹配 Cmd，在 Windows/Linux 上匹配 Ctrl） */
export const DEFAULT_SHORTCUTS: Record<FinderActionName, string[]> = {
  back: ["Alt+ArrowLeft"],
  forward: ["Alt+ArrowRight"],
  up: ["Alt+ArrowUp", "Backspace"],
  refresh: [],
  open: ["Enter"],
  newFile: [],
  newFolder: ["Mod+Shift+n"],
  rename: ["F2"],
  delete: ["Delete", "Mod+Backspace"],
  copy: ["Mod+c"],
  cut: ["Mod+x"],
  paste: ["Mod+v"],
  selectAll: ["Mod+a"],
  clearSelection: ["Escape"],
  loadMore: [],
};

/** 将自定义快捷键覆盖配置与默认映射合并；传入 `false` 时清空所有快捷键 */
export function mergeShortcuts(
  overrides: ShortcutMap | false | undefined
): Record<FinderActionName, string[]> {
  if (overrides === false) {
    return Object.fromEntries(
      Object.keys(DEFAULT_SHORTCUTS).map((k) => [k, [] as string[]])
    ) as unknown as Record<FinderActionName, string[]>;
  }
  const merged = { ...DEFAULT_SHORTCUTS };
  for (const [name, combos] of Object.entries(overrides ?? {})) {
    merged[name as FinderActionName] = combos ?? [];
  }
  return merged;
}

/** 最小化的键盘事件接口（解耦浏览器原生 `KeyboardEvent`，便于纯 Node 单元测试） */
export interface KeyboardEventLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** 解析后的快捷键组合结构 */
interface ParsedCombo {
  key: string;
  mod: boolean;
  alt: boolean;
  shift: boolean;
}

const comboCache = new Map<string, ParsedCombo>();

/** 解析并缓存快捷键字符串（如 `"Mod+Shift+n"`） */
function parseCombo(combo: string): ParsedCombo {
  let parsed = comboCache.get(combo);
  if (parsed) return parsed;
  const parts = combo.split("+");
  const key = parts.pop() ?? "";
  parsed = {
    key: key.length === 1 ? key.toLowerCase() : key,
    mod: parts.includes("Mod"),
    alt: parts.includes("Alt"),
    shift: parts.includes("Shift"),
  };
  comboCache.set(combo, parsed);
  return parsed;
}

/** 判断键盘事件是否精确匹配指定快捷键组合 */
function matchesCombo(event: KeyboardEventLike, combo: string): boolean {
  const parsed = parseCombo(combo);
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key !== parsed.key) return false;
  const mod = event.metaKey || event.ctrlKey;
  return mod === parsed.mod && event.altKey === parsed.alt && event.shiftKey === parsed.shift;
}

/** 查找键盘事件对应的动作名称；未命中时返回 `null` */
export function matchShortcut(
  event: KeyboardEventLike,
  shortcuts: Record<FinderActionName, string[]>
): FinderActionName | null {
  for (const [name, combos] of Object.entries(shortcuts)) {
    for (const combo of combos) {
      if (matchesCombo(event, combo)) return name as FinderActionName;
    }
  }
  return null;
}

/** 判断事件目标是否处于可编辑输入元素内（`input`、`textarea`、`select` 或 `contenteditable`） */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const element = target as Element;
  return (
    element.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']") !==
    null
  );
}

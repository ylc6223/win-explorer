import type { ShortcutMap } from "../keyboard/shortcuts.js";
import type { FileItem } from "./types.js";

/** 选择模式：禁止选择、单选或多选 */
export type SelectionMode = "none" | "single" | "multiple";
/** 单击条目时的选择行为：替换当前选区或切换选中状态 */
export type SelectionBehavior = "replace" | "toggle";

/** 文件管理器核心配置项 */
export interface FinderConfig {
  /** 选择模式 */
  selectionMode: SelectionMode;
  /** 单击时的选择行为 */
  selectionBehavior: SelectionBehavior;
  /** 文件被激活（双击 / Enter）时触发的回调 */
  onOpen?: (item: FileItem) => void;
  /** 外部系统文件拖入上传时的回调，缺省走 store.upload */
  onUpload?: (files: File[], targetPath: string) => void | Promise<void>;
  /** 快捷键映射覆盖表；传 `false` 表示禁用所有快捷键 */
  shortcuts: ShortcutMap | false;
}

/** 文件管理器默认配置 */
export const DEFAULT_CONFIG: FinderConfig = {
  selectionMode: "multiple",
  selectionBehavior: "replace",
  shortcuts: {},
};

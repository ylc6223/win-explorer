import type { ShortcutMap } from "../keyboard/shortcuts.js";
import type { FileItem } from "./types.js";

export type SelectionMode = "none" | "single" | "multiple";
export type SelectionBehavior = "replace" | "toggle";

export interface FinderConfig {
  selectionMode: SelectionMode;
  selectionBehavior: SelectionBehavior;
  /** 文件被激活（双击 / Enter）时触发的回调 */
  onOpen?: (item: FileItem) => void;
  /** 外部系统文件拖入上传时的回调，缺省走 store.upload */
  onUpload?: (files: File[], targetPath: string) => void | Promise<void>;
  shortcuts: ShortcutMap | false;
}

export const DEFAULT_CONFIG: FinderConfig = {
  selectionMode: "multiple",
  selectionBehavior: "replace",
  shortcuts: {},
};

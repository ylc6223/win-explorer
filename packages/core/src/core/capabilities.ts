import type { Capabilities, FileSystemAdapter } from "./types.js";

/** 根据适配器实现的可选方法，探测并返回其支持的能力映射表 */
export function getCapabilities(adapter: FileSystemAdapter): Capabilities {
  return {
    stat: typeof adapter.stat === "function",
    createFile: typeof adapter.createFile === "function",
    createDirectory: typeof adapter.createDirectory === "function",
    delete: typeof adapter.delete === "function",
    move: typeof adapter.move === "function",
    copy: typeof adapter.copy === "function",
    readFile: typeof adapter.readFile === "function",
    writeFile: typeof adapter.writeFile === "function",
    download: typeof adapter.getDownloadUrl === "function",
    search: typeof adapter.search === "function",
    watch: typeof adapter.watch === "function",
  };
}

/** 全部能力均为 false 的默认空能力集（用于未挂载位置或无适配器时的占位） */
export const NO_CAPABILITIES: Capabilities = {
  stat: false,
  createFile: false,
  createDirectory: false,
  delete: false,
  move: false,
  copy: false,
  readFile: false,
  writeFile: false,
  download: false,
  search: false,
  watch: false,
};

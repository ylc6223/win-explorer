import {
  FinderError,
  type FinderErrorCode,
  type NameErrorCode,
  toFinderError,
} from "@win-explorer/core";

/**
 * 界面层能报告的操作。前半部分与 core 的 `FinderOperation` 一致，
 * 后半部分是只在界面层发生的操作（复制地址、地址栏跳转、渲染出错、标签筛选）。
 */
export type ExplorerErrorOperation =
  | "createFile"
  | "createDirectory"
  | "rename"
  | "move"
  | "copy"
  | "delete"
  | "writeFile"
  | "upload"
  | "list"
  | "search"
  | "paste"
  | "copyPath"
  | "navigate"
  | "tagFilter"
  | "drivesList"
  | "tagsList"
  | "saveTags"
  | "assignTags"
  | "openWithList"
  | "openWith"
  | "render";

/** 每个操作失败时提示的开头 */
const OPERATION_LABELS: Record<ExplorerErrorOperation, string> = {
  createFile: "新建文件失败",
  createDirectory: "新建文件夹失败",
  rename: "重命名失败",
  move: "移动失败",
  copy: "复制失败",
  delete: "删除失败",
  writeFile: "保存文件失败",
  upload: "上传失败",
  list: "无法打开此文件夹",
  search: "搜索失败",
  paste: "粘贴失败",
  copyPath: "复制文件地址失败",
  navigate: "无法打开此位置",
  tagFilter: "加载标签文件失败",
  drivesList: "加载磁盘列表失败",
  saveTags: "保存标签失败",
  assignTags: "设置文件标签失败",
  tagsList: "加载标签列表失败",
  openWithList: "加载打开方式失败",
  openWith: "打开方式失败",
  render: "文件管理器出现问题",
};

/** 错误码对应的通用原因 */
const CODE_REASONS: Record<FinderErrorCode, string> = {
  not_found: "找不到该项目，它可能已被移动或删除",
  exists: "此位置已存在同名项目",
  permission: "你没有执行此操作的权限",
  unsupported: "当前位置不支持此操作",
  aborted: "操作已取消",
  invalid_name: "名称无效",
  cross_location: "不支持在不同位置之间粘贴",
  conflict: "有多个项目要放到同一个名称下，后面的项目没有处理",
  invalid_target: "不能把文件夹移动或复制到它自己里面",
  quota_exceeded: "存储空间已满",
  unknown: "请稍后重试",
};

/** 少数“操作 + 错误码”的组合需要更具体的说法 */
const SPECIFIC_REASONS: Partial<Record<`${ExplorerErrorOperation}:${FinderErrorCode}`, string>> = {
  "delete:permission": "你没有删除该项目的权限",
  "rename:permission": "你没有重命名该项目的权限",
  "list:permission": "你没有访问此文件夹的权限",
  "list:not_found": "此文件夹不存在，它可能已被移动或删除",
  "createDirectory:permission": "你没有在此位置新建项目的权限",
  "createFile:permission": "你没有在此位置新建项目的权限",
  "paste:permission": "你没有向此位置粘贴的权限",
  "copyPath:unsupported": "当前浏览器不允许访问系统剪贴板",
  "copyPath:permission": "无法写入系统剪贴板",
  "copyPath:unknown": "无法写入系统剪贴板",
  "search:unsupported": "当前位置不支持搜索",
};

/** 名称不合法的具体原因，改名输入框和新建失败的提示共用 */
const NAME_REASONS: Record<NameErrorCode, string> = {
  empty: "名称不能为空",
  reserved: "此名称是系统保留名称，请换一个",
  invalid_char: '名称不能包含下列任何字符：\\ / : * ? " < > |',
  edge_whitespace: "名称不能以空格开头或结尾",
  trailing_dot: "名称不能以句点结尾",
};

/** 把任意抛出的值统一成 `FinderError` */
export function asFinderError(error: unknown): FinderError {
  return FinderError.is(error) ? error : toFinderError(error);
}

/** 只说明原因、不带操作前缀的文案 */
export function describeErrorReason(error: FinderError, operation: ExplorerErrorOperation): string {
  if (error.code === "invalid_name" && error.nameError) return NAME_REASONS[error.nameError];
  return SPECIFIC_REASONS[`${operation}:${error.code}`] ?? CODE_REASONS[error.code];
}

/** 生成完整的中文提示，例如“删除失败：你没有删除该项目的权限” */
export function describeError(error: unknown, operation: ExplorerErrorOperation): string {
  return `${OPERATION_LABELS[operation]}：${describeErrorReason(asFinderError(error), operation)}`;
}

/** 将文件名拆分为主名与扩展名（如 `"archive.tar.gz"` -> `{ stem: "archive.tar", ext: ".gz" }`）；以点开头的隐藏文件视为无扩展名 */
export function splitExtension(name: string): { stem: string; ext: string } {
  const index = name.lastIndexOf(".");
  if (index <= 0) return { stem: name, ext: "" };
  return { stem: name.slice(0, index), ext: name.slice(index) };
}

/**
 * 在已有名称集合中生成一个不冲突的文件名：
 * 若 `name` 未被占用则直接返回，否则依次尝试 `"name (1).ext"`、`"name (2).ext"`……
 * `taken` 可包含完整路径或纯文件名，比较时仅取最后一段名称。
 */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const names = new Set<string>();
  for (const entry of taken) {
    names.add(entry.slice(entry.lastIndexOf("/") + 1));
  }
  if (!names.has(name)) return name;
  const { stem, ext } = splitExtension(name);
  const base = stem.replace(/ \(\d+\)$/u, "");
  for (let n = 1; ; n++) {
    const candidate = `${base} (${n})${ext}`;
    if (!names.has(candidate)) return candidate;
  }
}

/** 判断文件名是否为隐藏文件（POSIX 约定：以 `.` 开头） */
export function isHiddenName(name: string): boolean {
  return name.startsWith(".");
}

/** 禁止出现在文件名中的路径分隔符正则 */
const INVALID_NAME = /[/\\]/u;

/** Windows 保留非法字符正则（含控制字符 0x00~0x1f） */
// biome-ignore lint/suspicious/noControlCharactersInRegex: 需要拦截 ASCII 控制字符作为非法文件名。
const INVALID_WINDOWS_NAME = /[<>:"/\\|?*\x00-\x1f]/u;

/** 校验文件名合法性：合法时返回 `null`，否则返回错误提示信息 */
export function validateName(name: string): string | null {
  if (name.length === 0) return "Name cannot be empty";
  if (name === "." || name === "..") return "Name is reserved";
  if (INVALID_NAME.test(name)) return "Name cannot contain slashes";
  if (name.trim() !== name) return "Name cannot start or end with whitespace";
  return null;
}

/** 校验 Windows 风格文件名合法性：合法返回 `null`，否则返回面向用户的简体中文提示 */
export function validateWindowsName(name: string): string | null {
  if (name.length === 0) return "名称不能为空";
  if (name === "." || name === "..") return "不能使用系统保留名称";
  if (INVALID_WINDOWS_NAME.test(name)) {
    return '名称不能包含下列任何字符：\\ / : * ? " < > |';
  }
  if (name.trim() !== name) return "名称不能以空格开头或结尾";
  if (name.endsWith(".")) return "名称不能以句点结尾";
  return null;
}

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

/**
 * 文件名规则：
 * - `posix`：只禁止路径分隔符，名称首尾不能有空格（沿用上游 react-finder 的约束）；
 * - `windows`：按 Windows 资源管理器的规则，先去掉首尾空格，再检查非法字符、设备保留名和末尾句点。
 */
export type NameRules = "windows" | "posix";

/** 文件名不合法的原因 */
export type NameErrorCode =
  | "empty"
  | "reserved"
  | "invalid_char"
  | "edge_whitespace"
  | "trailing_dot";

export interface NameRuleOptions {
  /** 使用的规则，默认 `posix` */
  rules?: NameRules;
}

/** 两种规则都禁止的路径分隔符 */
const POSIX_INVALID_CHARS = /[/\\]/u;

/** Windows 非法字符（含控制字符 0x00~0x1f） */
// biome-ignore lint/suspicious/noControlCharactersInRegex: 需要拦截 ASCII 控制字符作为非法文件名。
const WINDOWS_INVALID_CHARS = /[<>:"/\\|?*\x00-\x1f]/u;

/** Windows 设备保留名，带不带扩展名都不能用（如 `CON`、`nul.txt`） */
const WINDOWS_DEVICE_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/iu;

/** 按规则整理用户输入的名称：`windows` 规则下去掉首尾空格，`posix` 规则保持原样 */
export function normalizeName(name: string, { rules = "posix" }: NameRuleOptions = {}): string {
  return rules === "windows" ? name.trim() : name;
}

/**
 * 校验文件名，合法时返回 `null`，否则返回错误码（不返回文字，提示文案由界面层决定）。
 * `windows` 规则会先按 `normalizeName` 去掉首尾空格再校验。
 */
export function validateName(
  name: string,
  { rules = "posix" }: NameRuleOptions = {}
): NameErrorCode | null {
  const value = normalizeName(name, { rules });
  if (value.length === 0) return "empty";
  if (value === "." || value === "..") return "reserved";
  if (rules === "windows") {
    if (WINDOWS_INVALID_CHARS.test(value)) return "invalid_char";
    if (WINDOWS_DEVICE_NAMES.test(value)) return "reserved";
    if (value.endsWith(".")) return "trailing_dot";
    return null;
  }
  if (POSIX_INVALID_CHARS.test(value)) return "invalid_char";
  if (value.trim() !== value) return "edge_whitespace";
  return null;
}

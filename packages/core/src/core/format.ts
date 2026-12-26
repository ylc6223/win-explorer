/** 文件大小单位列表（以 1024 为进制） */
const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/**
 * 将字节数格式化为人类可读的文件大小字符串（如 `"1.5 MB"`）。
 * `decimals: "auto"` 按 Windows 的习惯保留 3 位有效数字：1.04 MB、48.0 KB、512 KB。
 */
export function formatFileSize(
  bytes?: number,
  options: { decimals?: number | "auto"; fallback?: string } = {}
): string {
  const { decimals = 1, fallback = "-" } = options;
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return fallback;
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = decimals === "auto" ? (value < 10 ? 2 : value < 100 ? 1 : 0) : decimals;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
}

/** 默认日期时间格式化配置 */
const DEFAULT_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  dateStyle: "medium",
  timeStyle: "short",
};

// 构造 `Intl.DateTimeFormat` 耗时约 1ms，列表可能渲染数千条日期，因此按配置缓存实例
const formatters = new Map<string, Intl.DateTimeFormat>();

/** 获取或创建对应语言环境与格式配置的日期格式化器 */
function formatterFor(
  locale: string | undefined,
  format: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(format)}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, format);
    formatters.set(key, formatter);
  }
  return formatter;
}

/** 将 Unix 毫秒时间戳格式化为本地化日期时间字符串 */
export function formatDate(
  epochMs?: number,
  options: {
    locale?: string;
    format?: Intl.DateTimeFormatOptions;
    fallback?: string;
  } = {}
): string {
  const { locale, format = DEFAULT_DATE_FORMAT, fallback = "-" } = options;
  if (epochMs === undefined || !Number.isFinite(epochMs)) return fallback;
  return formatterFor(locale, format).format(new Date(epochMs));
}

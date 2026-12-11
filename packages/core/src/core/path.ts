/**
 * POSIX 风格虚拟路径处理工具。
 * 核心库处理的所有路径都会经过 `normalizePath` 规范化，从而保证字符串相等即代表同一路径。
 */
export function normalizePath(input: string): string {
  const segments: string[] = [];
  for (const segment of input.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return `/${segments.join("/")}`;
}

/** 拼接多个路径片段并返回规范化后的路径 */
export function joinPath(base: string, ...parts: string[]): string {
  return normalizePath([base, ...parts].join("/"));
}

/** 获取指定路径的父目录路径（根目录的父目录仍为 `"/"`） */
export function dirname(path: string): string {
  const normalized = normalizePath(path);
  const index = normalized.lastIndexOf("/");
  return index <= 0 ? "/" : normalized.slice(0, index);
}

/** 获取路径最后一段的文件名或目录名（根目录返回空字符串） */
export function basename(path: string): string {
  const normalized = normalizePath(path);
  return normalized.slice(normalized.lastIndexOf("/") + 1);
}

/** 判断路径是否为根目录 `"/"` */
export function isRoot(path: string): boolean {
  return normalizePath(path) === "/";
}

/** 判断 `ancestor` 是否为 `path` 的严格祖先目录（不包含相等情况） */
export function isAncestor(ancestor: string, path: string): boolean {
  const a = normalizePath(ancestor);
  const p = normalizePath(path);
  if (a === p) return false;
  return a === "/" ? true : p.startsWith(`${a}/`);
}

/** 判断 `ancestor` 是否与 `path` 相同，或是其祖先目录 */
export function isSameOrAncestor(ancestor: string, path: string): boolean {
  return normalizePath(ancestor) === normalizePath(path) || isAncestor(ancestor, path);
}

/**
 * 查找 `path` 自身或其最近祖先中存在于 `roots` 集合里的路径。
 * 通过沿路径向上回溯（复杂度 O(depth)）替代遍历 `roots`，使批量缓存更新保持与条目数呈线性关系。
 */
export function closestIn(
  roots: ReadonlySet<string> | ReadonlyMap<string, unknown>,
  path: string
): string | undefined {
  let current = path;
  for (;;) {
    if (roots.has(current)) return current;
    if (current === "/") return undefined;
    const index = current.lastIndexOf("/");
    current = index <= 0 ? "/" : current.slice(0, index);
  }
}

/** 将 `path` 中以 `from` 开头的前缀替换为 `to`（常用于移动子树时重写子项路径） */
export function rebasePath(path: string, from: string, to: string): string {
  const p = normalizePath(path);
  const f = normalizePath(from);
  if (p === f) return normalizePath(to);
  if (!isAncestor(f, p)) return p;
  const rest = f === "/" ? p : p.slice(f.length);
  return joinPath(to, rest);
}

/** 计算路径深度（段数）：`"/"` 为 0，`"/a"` 为 1 */
export function pathDepth(path: string): number {
  const normalized = normalizePath(path);
  return normalized === "/" ? 0 : normalized.split("/").length - 1;
}

/** 返回 `path` 从根目录到直接父目录的所有祖先路径列表；根目录返回空数组 */
export function ancestorsOf(path: string): string[] {
  const normalized = normalizePath(path);
  if (normalized === "/") return [];
  const result: string[] = ["/"];
  const segments = normalized.split("/").slice(1, -1);
  let current = "";
  for (const segment of segments) {
    current += `/${segment}`;
    result.push(current);
  }
  return result;
}

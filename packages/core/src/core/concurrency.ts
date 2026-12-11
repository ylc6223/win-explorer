/**
 * 以最大并发数 `limit` 遍历执行异步任务 `fn`，并保持返回结果与输入顺序一致。
 * 该函数永远不会 reject，每个元素的结果都会封装为 `PromiseSettledResult`。
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<PromiseSettledResult<R>[]> {
  // 按索引回填结果；在 Promise.all 结束前所有索引都会被写入
  const results: PromiseSettledResult<R>[] = [];
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const index = next++;
      const item = items[index] as T;
      try {
        results[index] = {
          status: "fulfilled",
          value: await fn(item, index),
        };
      } catch (error) {
        results[index] = { status: "rejected", reason: error };
      }
    }
  });
  await Promise.all(workers);
  return results;
}

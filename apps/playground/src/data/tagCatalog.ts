import type { LubanFileSystemAdapter, LubanTagItem } from "@win-explorer/luban-explorer";

/** 演示和设计对比页各自持有独立的标签列表。 */
export function createTagCatalog(
  seed: LubanTagItem[],
  onRemove?: (id: string) => void
): NonNullable<LubanFileSystemAdapter["tags"]> {
  let tags = seed.map((tag) => ({ ...tag }));
  let nextId = 1;
  return {
    list: async () => tags.map((tag) => ({ ...tag })),
    async create(fields) {
      const tag = { ...fields, id: `custom-${nextId++}`, count: 0 };
      tags.push(tag);
      return tag;
    },
    async update(id, patch) {
      const tag = tags.find((tag) => tag.id === id);
      if (!tag) throw new Error("未找到标签");
      return Object.assign(tag, patch);
    },
    async remove(id) {
      tags = tags.filter((tag) => tag.id !== id);
      onRemove?.(id);
    },
  };
}

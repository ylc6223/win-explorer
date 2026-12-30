import { type FileItem, dirname, selectItem } from "@win-explorer/core";
import { getLubanMeta } from "../types";
import type { ExplorerCommandTable } from "./types";
import type { CommandTableDeps } from "./useCommandTable";

export function tagIds(item: FileItem) {
  return getLubanMeta(item)?.tagIds ?? [];
}

/** assign 替换整组标签，只有最终标签集合相同的文件才能合并提交。 */
function groupAssignments(items: readonly FileItem[], id: string | null) {
  const remove = id === null || items.every((item) => tagIds(item).includes(id));
  const groups = new Map<string, { paths: string[]; ids: string[] }>();
  for (const item of items) {
    const ids = tagIds(item);
    if (id === null ? !ids.length : ids.includes(id) !== remove) continue;
    const next = id === null ? [] : remove ? ids.filter((value) => value !== id) : [...ids, id];
    const key = JSON.stringify([...next].sort());
    const group = groups.get(key) ?? { paths: [], ids: next };
    group.paths.push(item.path);
    groups.set(key, group);
  }
  return groups.values();
}

type TagRuntime = Pick<
  CommandTableDeps,
  | "storeApi"
  | "adapterRef"
  | "setTagManager"
  | "reportError"
  | "notifyMutation"
  | "setActiveTagId"
  | "displayedItemsRef"
>;

export function createTagCommands(
  runtime: TagRuntime
): Pick<ExplorerCommandTable, "manageTags" | "saveTags" | "assignTags"> {
  const {
    storeApi,
    adapterRef,
    setTagManager,
    reportError,
    notifyMutation,
    setActiveTagId,
    displayedItemsRef,
  } = runtime;
  const canManage = () => {
    const api = adapterRef.current?.tags;
    return Boolean(api?.create || api?.update || api?.remove);
  };

  async function refresh(locationId: string, directories: string[]) {
    const state = storeApi.getState();
    notifyMutation();
    if (state.currentLocationId !== locationId) {
      state.invalidate(directories, locationId);
      return;
    }
    if (state.search.query) state.setQuery(state.search.query);
    state.invalidate(
      directories.filter((path) => path !== state.currentPath),
      locationId
    );
    if (directories.includes(state.currentPath)) await state.refresh();
  }

  return {
    manageTags: {
      isEnabled: canManage,
      run: ({ newTag }) => {
        if (canManage()) setTagManager(newTag ? "new" : "list");
      },
    },
    assignTags: {
      isEnabled: () => Boolean(adapterRef.current?.tags?.assign),
      async run({ targetPath, tagId, targets }) {
        const api = adapterRef.current?.tags;
        if (!api?.assign || !targetPath || tagId === undefined) return;
        const state = storeApi.getState();
        const displayed = new Map(displayedItemsRef.current.map((item) => [item.path, item]));
        const items = (targets ?? [targetPath]).flatMap((path) => {
          if (!state.selectedPaths.has(path)) return [];
          const item = displayed.get(path) ?? selectItem(state, path);
          return item ? [item] : [];
        });
        if (!items.some((item) => item.path === targetPath)) return;
        const changed = new Set<string>();
        for (const { paths, ids } of groupAssignments(items, tagId)) {
          try {
            await api.assign(paths, ids);
            for (const path of paths) changed.add(dirname(path));
          } catch (error) {
            reportError(error, {
              operation: "assignTags",
              locationId: state.currentLocationId,
              paths,
            });
            break;
          }
        }
        if (changed.size) await refresh(state.currentLocationId, [...changed]);
      },
    },
    saveTags: {
      isEnabled: canManage,
      async run({ tagChanges, onTagSaved }) {
        const api = adapterRef.current?.tags;
        if (!api || !tagChanges) return false;
        const { currentLocationId: locationId, cache } = storeApi.getState();
        let completed = 0;
        let removed = false;
        try {
          for (const change of tagChanges) {
            if (change.kind === "remove" && api.remove) {
              await api.remove(change.id);
              removed = true;
              onTagSaved?.(change);
              setActiveTagId((id) => (id === change.id ? null : id));
            } else if (change.kind === "update" && api.update) {
              const saved = await api.update(change.id, change.fields);
              onTagSaved?.(change, saved);
            } else if (change.kind === "create" && api.create) {
              const saved = await api.create(change.fields);
              onTagSaved?.(change, saved);
            } else throw new Error("适配器不支持此标签操作");
            completed++;
          }
          return true;
        } catch (error) {
          reportError(error, { operation: "saveTags", locationId, paths: [] });
          return false;
        } finally {
          if (completed)
            await refresh(
              locationId,
              removed ? Object.keys(cache[locationId]?.directories ?? {}) : []
            );
        }
      },
    },
  };
}

export function tagTargets(
  items: readonly FileItem[],
  selection: ReadonlySet<string>,
  target: string
) {
  if (!items.some((item) => item.path === target)) return [];
  return items.filter((item) =>
    selection.has(target) ? selection.has(item.path) : item.path === target
  );
}

import {
  LubanButton,
  LubanColorPicker,
  LubanDialog,
  LubanDialogBody,
  LubanDialogContent,
  LubanDialogFooter,
  LubanDialogHeader,
  LubanDialogTitle,
  LubanIcon,
  LubanInput,
} from "@win-explorer/ui/luban";
import { useRef, useState } from "react";
import type { TagChange } from "../../commands/types";
import { useExplorerAdapter, useExplorerCommand, useExplorerTags } from "../../context";

const DEFAULT_TAG_COLOR = "#C71D1D";

interface Draft {
  key: string;
  id?: string;
  name: string;
  color: string;
}

function newRow(key: number): Draft {
  return { key: `new-${key}`, name: "", color: DEFAULT_TAG_COLOR };
}

interface Props {
  startNew: boolean;
  onClose: () => void;
  onCloseAutoFocus?: () => void;
}

export function TagManagerDialog({ startNew, onClose, onCloseAutoFocus }: Props) {
  const { tags } = useExplorerTags();
  const api = useExplorerAdapter().tags;
  const saveTags = useExplorerCommand("saveTags");
  const [initial, setInitial] = useState(tags);
  const nextKey = useRef(1);
  const focusNew = useRef(false);
  const [rows, setRows] = useState<Draft[]>(() => [
    ...initial.map((tag) => ({ ...tag, key: `existing-${tag.id}` })),
    ...(startNew ? [newRow(0)] : []),
  ]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(key: string, patch: Partial<Pick<Draft, "name" | "color">>) {
    setError("");
    setRows(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  async function save() {
    if (saving) return;
    const names = rows.map((row) => row.name.trim().toLowerCase());
    if (names.includes("")) return setError("标签名称不能为空");
    if (new Set(names).size !== names.length) return setError("标签名称不能重复");
    const changes: TagChange[] = [];
    for (const tag of initial) {
      const row = rows.find((row) => row.id === tag.id);
      if (!row) changes.push({ kind: "remove", id: tag.id });
    }
    for (const row of rows) {
      const fields = { name: row.name.trim(), color: row.color };
      const tag = initial.find((tag) => tag.id === row.id);
      if (!tag) changes.push({ kind: "create", key: row.key, fields });
      else if (tag.name !== fields.name || tag.color !== fields.color)
        changes.push({ kind: "update", id: tag.id, fields });
    }
    setSaving(true);
    try {
      // 适配器逐项保存。中途失败后保留草稿，重试只提交尚未成功的部分。
      const done = await saveTags.run({
        tagChanges: changes,
        onTagSaved(change, saved) {
          if (change.kind === "remove") {
            setInitial((prev) => prev.filter((tag) => tag.id !== change.id));
          } else if (saved) {
            setInitial((prev) => [...prev.filter((tag) => tag.id !== saved.id), saved]);
            if (change.kind === "create") {
              setRows((prev) =>
                prev.map((row) => (row.key === change.key ? { ...row, id: saved.id } : row))
              );
            }
          }
        },
      });
      if (done) onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <LubanDialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <LubanDialogContent
        aria-describedby={undefined}
        data-tag-manager=""
        className="le:h-[min(308px,calc(100%-2rem))] le:w-[min(400px,calc(100%-2rem))] le:border-0!"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseAutoFocus?.();
        }}
        onOpenAutoFocus={(event) => {
          if (startNew) {
            const field = (event.target as HTMLElement).querySelector<HTMLInputElement>(
              "[data-new-tag]"
            );
            if (field) {
              event.preventDefault();
              field.focus();
            }
          }
        }}
      >
        <LubanDialogHeader className="le:h-11 le:border-0 le:border-b le:border-solid le:border-luban-divider le:py-0! le:pl-4!">
          <LubanDialogTitle className="le:flex-1">标签管理</LubanDialogTitle>
          {api?.create && (
            <LubanButton
              variant="outline"
              size="sm"
              disabled={saving}
              className="le:h-6! le:w-[92px] le:border-luban-accent! le:text-luban-accent!"
              onClick={() => {
                focusNew.current = true;
                const row = newRow(nextKey.current++);
                setRows([...rows, row]);
                setError("");
              }}
            >
              <LubanIcon name="tag-new" size={16} /> 新标签
            </LubanButton>
          )}
        </LubanDialogHeader>
        <LubanDialogBody className="le:mt-3 le:max-h-[176px] le:snap-y le:snap-mandatory le:gap-1! le:px-4! le:py-0!">
          {rows.length === 0 && <span className="le-text-body le:text-luban-hint">暂无标签</span>}
          {rows.map((row, index) => {
            const editable = !row.id || Boolean(api?.update);
            return (
              <div
                key={row.key}
                data-tag-row=""
                className="le:shrink-0 le:snap-start le:rounded-luban-8 le:bg-luban-panel"
              >
                <div className="le:flex le:h-8 le:items-center le:pr-1.5 le:pl-1.5">
                  <LubanColorPicker
                    label={`选择第${index + 1}个标签颜色`}
                    align="start"
                    value={row.color}
                    disabled={!editable || saving}
                    onValueChange={(color) => update(row.key, { color })}
                  />
                  <LubanInput
                    aria-label={`标签名称 ${index + 1}`}
                    data-new-tag={!row.id ? "true" : undefined}
                    placeholder="标签名称"
                    className="le:text-[12px]!"
                    value={row.name}
                    readOnly={!editable}
                    disabled={saving}
                    wrapperClassName="le:h-6! le:ml-0.5 le:mr-[18px] le:min-w-0 le:flex-1 le:rounded-[4px]!"
                    onChange={(event) => update(row.key, { name: event.target.value })}
                    ref={(input) => {
                      if (
                        input &&
                        !row.id &&
                        row.key === `new-${nextKey.current - 1}` &&
                        focusNew.current
                      ) {
                        focusNew.current = false;
                        input.scrollIntoView?.({ block: "nearest" });
                        input.focus();
                      }
                    }}
                  />
                  {editable && (
                    <LubanColorPicker
                      label={
                        row.name.trim() ? `修改颜色 ${row.name}` : `修改第${index + 1}个标签颜色`
                      }
                      value={row.color}
                      disabled={saving}
                      onValueChange={(color) => update(row.key, { color })}
                    >
                      <LubanIcon name="tag-color" size={16} />
                    </LubanColorPicker>
                  )}
                  {(!row.id || api?.remove) && (
                    <LubanButton
                      variant="ghost"
                      size="icon-sm"
                      disabled={saving}
                      aria-label={`删除标签 ${row.name}`}
                      onClick={() => {
                        setRows(rows.filter((item) => item.key !== row.key));
                        setError("");
                      }}
                    >
                      <LubanIcon name="tag-delete" size={16} />
                    </LubanButton>
                  )}
                </div>
              </div>
            );
          })}
        </LubanDialogBody>
        <div className="le:flex le:h-6 le:shrink-0 le:items-center le:px-4">
          {error && (
            <span role="alert" className="le-text-body le:truncate le:text-luban-danger">
              {error}
            </span>
          )}
        </div>
        <LubanDialogFooter className="le:gap-3! le:px-4! le:pt-2! le:pb-3!">
          <LubanButton
            disabled={saving}
            variant="outline"
            className="le:w-[min(132px,42%)] le:rounded-[4px]! le:text-[14px]!"
            onClick={onClose}
          >
            取消
          </LubanButton>
          <LubanButton
            disabled={saving}
            variant="primary"
            className="le:w-[min(132px,42%)] le:rounded-[4px]! le:text-[14px]!"
            onClick={save}
          >
            保存
          </LubanButton>
        </LubanDialogFooter>
      </LubanDialogContent>
    </LubanDialog>
  );
}

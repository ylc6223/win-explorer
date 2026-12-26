import type { FileItem } from "@win-explorer/core";
import {
  LubanButton,
  LubanDialog,
  LubanDialogBody,
  LubanDialogContent,
  LubanDialogDescription,
  LubanDialogFooter,
  LubanDialogHeader,
  LubanDialogTitle,
} from "@win-explorer/ui/luban";

export interface DeleteConfirmDialogProps {
  items: readonly FileItem[] | null;
  onCancel: () => void;
  onConfirm: () => void;
  onCloseAutoFocus?: () => void;
}

/** LUBAN 风格删除确认弹窗 */
export function DeleteConfirmDialog({
  items,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
}: DeleteConfirmDialogProps) {
  const open = Boolean(items && items.length > 0);
  const count = items?.length ?? 0;
  const first = items?.[0];

  const title =
    count > 1 ? `删除 ${count} 个项目` : first?.kind === "directory" ? "删除文件夹" : "删除文件";
  const description =
    count > 1
      ? `确定要永久删除这 ${count} 个项目吗？此操作无法撤销。`
      : first
        ? `确定要永久删除“${first.name}”吗？此操作无法撤销。`
        : "";

  return (
    <LubanDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <LubanDialogContent
        className="le:w-[min(380px,calc(100%-2rem))]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseAutoFocus?.();
        }}
      >
        <LubanDialogHeader>
          <LubanDialogTitle>{title}</LubanDialogTitle>
        </LubanDialogHeader>
        <LubanDialogBody>
          <LubanDialogDescription>{description}</LubanDialogDescription>
        </LubanDialogBody>
        <LubanDialogFooter>
          <LubanButton
            variant="outline"
            size="md"
            className="le:w-[120px] le:rounded-[4px]"
            onClick={onCancel}
          >
            取消
          </LubanButton>
          <LubanButton
            variant="danger"
            size="md"
            className="le:w-[120px] le:rounded-[4px]"
            onClick={onConfirm}
          >
            删除
          </LubanButton>
        </LubanDialogFooter>
      </LubanDialogContent>
    </LubanDialog>
  );
}

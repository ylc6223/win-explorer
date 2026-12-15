import type { FileItem } from "@win-explorer/core";
import {
  WinButton,
  WinDialog,
  WinDialogBody,
  WinDialogContent,
  WinDialogDescription,
  WinDialogFooter,
  WinDialogTitle,
} from "@win-explorer/ui";

export interface DeleteConfirmDialogProps {
  /** 待删除的条目列表；为空或 null 时关闭弹窗 */
  items: readonly FileItem[] | null;
  /** 用户取消删除 */
  onCancel: () => void;
  /** 用户确认删除 */
  onConfirm: () => void;
  /** 弹窗关闭时将焦点归还给调用方 */
  onCloseAutoFocus?: () => void;
}

/** Windows 11 风格删除确认弹窗 */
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
    <WinDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <WinDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseAutoFocus?.();
        }}
      >
        <WinDialogBody>
          <WinDialogTitle>{title}</WinDialogTitle>
          <WinDialogDescription>{description}</WinDialogDescription>
        </WinDialogBody>
        <WinDialogFooter>
          <WinButton variant="accent" size="md" onClick={onConfirm}>
            删除
          </WinButton>
          <WinButton variant="standard" size="md" onClick={onCancel}>
            取消
          </WinButton>
        </WinDialogFooter>
      </WinDialogContent>
    </WinDialog>
  );
}

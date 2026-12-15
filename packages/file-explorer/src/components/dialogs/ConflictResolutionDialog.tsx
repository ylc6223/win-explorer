import type { ConflictResolution } from "@win-explorer/core";
import {
  WinButton,
  WinDialog,
  WinDialogBody,
  WinDialogContent,
  WinDialogDescription,
  WinDialogFooter,
  WinDialogTitle,
} from "@win-explorer/ui";

export interface PasteConflictRequest {
  /** 存在同名冲突的文件/文件夹名称列表 */
  conflictNames: readonly string[];
  /** 操作模式 */
  mode: "copy" | "cut";
}

export interface ConflictResolutionDialogProps {
  /** 当前待处理的冲突请求；为 null 时关闭弹窗 */
  request: PasteConflictRequest | null;
  /** 用户选择了冲突处理策略 */
  onResolve: (resolution: ConflictResolution) => void;
  /** 用户取消本次粘贴 */
  onCancel: () => void;
  /** 弹窗关闭时将焦点归还给调用方 */
  onCloseAutoFocus?: () => void;
}

/** Windows 11 风格粘贴同名冲突处理弹窗（替换 / 跳过 / 保留两者） */
export function ConflictResolutionDialog({
  request,
  onResolve,
  onCancel,
  onCloseAutoFocus,
}: ConflictResolutionDialogProps) {
  const open = Boolean(request && request.conflictNames.length > 0);
  const count = request?.conflictNames.length ?? 0;
  const firstName = request?.conflictNames[0] ?? "";
  const actionLabel = request?.mode === "cut" ? "移动" : "复制";

  const description =
    count === 1
      ? `目标文件夹中已存在名为“${firstName}”的项目。请选择${actionLabel}时的处理方式：`
      : `目标文件夹中已存在 ${count} 个同名项目（包括“${firstName}”等）。请选择${actionLabel}时的处理方式：`;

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
          <WinDialogTitle>替换或跳过文件</WinDialogTitle>
          <WinDialogDescription>{description}</WinDialogDescription>
          <div className="we:mt-1 we:flex we:flex-col we:gap-2">
            <WinButton
              variant="standard"
              size="md"
              className="we:h-auto we:justify-start we:px-3 we:py-2 we:text-left"
              onClick={() => onResolve("replace")}
            >
              <span className="we:flex we:flex-col we:items-start we:gap-0.5">
                <span className="we:font-medium we:text-we-primary">替换目标中的文件</span>
                <span className="we:text-(length:--we-font-caption) we:text-we-secondary">
                  用当前项目覆盖目标目录中的同名项
                </span>
              </span>
            </WinButton>
            <WinButton
              variant="standard"
              size="md"
              className="we:h-auto we:justify-start we:px-3 we:py-2 we:text-left"
              onClick={() => onResolve("skip")}
            >
              <span className="we:flex we:flex-col we:items-start we:gap-0.5">
                <span className="we:font-medium we:text-we-primary">跳过这些文件</span>
                <span className="we:text-(length:--we-font-caption) we:text-we-secondary">
                  保留目标目录中的原有项目，跳过同名项
                </span>
              </span>
            </WinButton>
            <WinButton
              variant="standard"
              size="md"
              className="we:h-auto we:justify-start we:px-3 we:py-2 we:text-left"
              onClick={() => onResolve("rename")}
            >
              <span className="we:flex we:flex-col we:items-start we:gap-0.5">
                <span className="we:font-medium we:text-we-primary">保留两者</span>
                <span className="we:text-(length:--we-font-caption) we:text-we-secondary">
                  为粘贴的项目自动追加编号后缀
                </span>
              </span>
            </WinButton>
          </div>
        </WinDialogBody>
        <WinDialogFooter>
          <WinButton variant="standard" size="md" onClick={onCancel}>
            取消
          </WinButton>
        </WinDialogFooter>
      </WinDialogContent>
    </WinDialog>
  );
}

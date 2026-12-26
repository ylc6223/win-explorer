import type { ConflictResolution } from "@win-explorer/core";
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
import type { PasteConflictRequest } from "../../commands/types";

export interface ConflictResolutionDialogProps {
  request: PasteConflictRequest | null;
  onResolve: (resolution: ConflictResolution) => void;
  onCancel: () => void;
  onCloseAutoFocus?: () => void;
}

/** LUBAN 风格粘贴同名冲突处理弹窗（替换 / 跳过 / 保留两者） */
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
    <LubanDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <LubanDialogContent
        className="le:w-[min(420px,calc(100%-2rem))]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseAutoFocus?.();
        }}
      >
        <LubanDialogHeader>
          <LubanDialogTitle>替换或跳过文件</LubanDialogTitle>
        </LubanDialogHeader>
        <LubanDialogBody>
          <LubanDialogDescription>{description}</LubanDialogDescription>
          <div className="le:flex le:flex-col le:gap-2">
            <LubanButton
              variant="outline"
              size="md"
              className="le:h-auto le:justify-start le:px-3 le:py-2 le:text-left"
              onClick={() => onResolve("replace")}
            >
              <span className="le:flex le:flex-col le:items-start le:gap-0.5">
                <span className="le-text-current le:text-luban-primary">替换目标中的文件</span>
                <span className="le-text-caption le:text-luban-secondary">
                  用当前项目覆盖目标目录中的同名项
                </span>
              </span>
            </LubanButton>
            <LubanButton
              variant="outline"
              size="md"
              className="le:h-auto le:justify-start le:px-3 le:py-2 le:text-left"
              onClick={() => onResolve("skip")}
            >
              <span className="le:flex le:flex-col le:items-start le:gap-0.5">
                <span className="le-text-current le:text-luban-primary">跳过这些文件</span>
                <span className="le-text-caption le:text-luban-secondary">
                  保留目标目录中的原有项目，跳过同名项
                </span>
              </span>
            </LubanButton>
            <LubanButton
              variant="outline"
              size="md"
              className="le:h-auto le:justify-start le:px-3 le:py-2 le:text-left"
              onClick={() => onResolve("rename")}
            >
              <span className="le:flex le:flex-col le:items-start le:gap-0.5">
                <span className="le-text-current le:text-luban-primary">保留两者</span>
                <span className="le-text-caption le:text-luban-secondary">
                  为粘贴的项目自动追加编号后缀
                </span>
              </span>
            </LubanButton>
          </div>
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
        </LubanDialogFooter>
      </LubanDialogContent>
    </LubanDialog>
  );
}

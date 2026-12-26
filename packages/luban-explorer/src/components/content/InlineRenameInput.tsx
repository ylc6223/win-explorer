import { type FileItem, splitExtension } from "@win-explorer/core";
import { cn } from "@win-explorer/ui/luban";
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useExplorerCommands } from "../../context/ExplorerOperationsContext";

export interface InlineRenameInputProps {
  /** 正在重命名的文件或文件夹 */
  item: FileItem;
  /** 文本对齐方式：列表/详情左对齐，大/中图标居中 */
  align?: "left" | "center";
  /** 编辑结束（提交成功或取消）后将焦点交回列表 */
  onFinish?: () => void;
  className?: string;
}

/**
 * LUBAN 风格原地重命名输入框：
 * - 文件默认只选中扩展名前的主干，文件夹选中全名；
 * - Enter 或失焦提交，Esc 取消，支持中文输入法合成保护；
 * - 非法名称或同目录撞名时在下方显示错误提示并保持编辑态与焦点。
 */
export function InlineRenameInput({
  item,
  align = "left",
  onFinish,
  className,
}: InlineRenameInputProps) {
  const { commitRename, cancelRename } = useExplorerCommands();
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const cancelledRef = useRef(false);
  const composingRef = useRef(false);
  const mountedRef = useRef(true);
  const [value, setValue] = useState(item.name);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    const selectionEnd =
      item.kind === "file" ? splitExtension(item.name).stem.length : item.name.length;
    input.setSelectionRange(0, selectionEnd);
  }, [item.kind, item.name]);

  const handleSubmit = useCallback(async () => {
    if (submittingRef.current || cancelledRef.current) return;
    submittingRef.current = true;
    const result = await commitRename(item.path, value);
    submittingRef.current = false;
    if (!mountedRef.current || cancelledRef.current) return;
    if (result.ok) {
      onFinish?.();
    } else {
      setError(result.error ?? "名称无效");
      requestAnimationFrame(() => {
        if (mountedRef.current) {
          inputRef.current?.focus();
        }
      });
    }
  }, [commitRename, item.path, onFinish, value]);

  const handleCancel = useCallback(() => {
    cancelledRef.current = true;
    cancelRename();
    onFinish?.();
  }, [cancelRename, onFinish]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation();
      if (event.nativeEvent.isComposing || composingRef.current || event.keyCode === 229) {
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        void handleSubmit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        handleCancel();
      }
    },
    [handleCancel, handleSubmit]
  );

  const stopBubble = useCallback((event: MouseEvent<HTMLElement> | PointerEvent<HTMLElement>) => {
    event.stopPropagation();
  }, []);

  return (
    <span
      data-slot="inline-rename-wrapper"
      className={cn("le:relative le:inline-flex le:min-w-0 le:flex-1", className)}
    >
      <input
        ref={inputRef}
        type="text"
        aria-label="重命名"
        aria-invalid={error ? "true" : undefined}
        value={value}
        onClick={stopBubble}
        onDoubleClick={stopBubble}
        onPointerDown={stopBubble}
        onChange={(event) => {
          setValue(event.target.value);
          if (error) setError(null);
        }}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          void handleSubmit();
        }}
        className={cn(
          "le-text-body le:h-6 le:w-full le:min-w-[64px] le:rounded-[3px] le:border le:border-solid le:bg-luban-content le:px-2 le:text-luban-primary le:outline-none",
          error ? "le:border-luban-danger" : "le:border-luban-tag-archive",
          align === "center" ? "le:text-center" : "le:text-left"
        )}
      />
      {error && (
        <span
          role="alert"
          data-slot="inline-rename-error"
          className="le-text-body le:absolute le:top-full le:left-0 le:z-50 le:mt-1.5 le:flex le:w-max le:max-w-[260px] le:items-center le:gap-1.5 le:rounded-luban-6 le:border le:border-solid le:border-[#f0b8b8] le:bg-luban-content le:px-2.5 le:py-[5px] le:text-left le:whitespace-normal le:text-luban-danger le:shadow-luban-popup"
        >
          <span
            aria-hidden="true"
            className="le:size-1.5 le:shrink-0 le:rounded-full le:bg-luban-danger"
          />
          <span>{error}</span>
        </span>
      )}
    </span>
  );
}

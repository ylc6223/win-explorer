import { type FileItem, splitExtension } from "@win-explorer/core";
import { cn } from "@win-explorer/ui";
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useExplorerOperations } from "../../context/ExplorerOperationsContext";

export interface InlineRenameInputProps {
  /** 正在重命名的文件或文件夹 */
  item: FileItem;
  /** 文本对齐方式：详情视图左对齐，大图标视图居中 */
  align?: "left" | "center";
  /** 编辑结束（提交成功或取消）后将焦点交回列表 */
  onFinish?: () => void;
  className?: string;
}

/**
 * Windows 11 风格原地重命名输入框：
 * - 文件默认只选中扩展名前的主干，文件夹选中全名；
 * - Enter 或失焦提交，Esc 取消；
 * - 名称不合法或同目录撞名时在下方弹出提示气泡并保持编辑态。
 */
export function InlineRenameInput({
  item,
  align = "left",
  onFinish,
  className,
}: InlineRenameInputProps) {
  const { commitRename, cancelRename } = useExplorerOperations();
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
      // 保持编辑态并重新聚焦输入框，方便用户继续修改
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
      // 中文等输入法合成选词期间，按回车是上屏确认而非提交改名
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
      className={cn("we:relative we:inline-flex we:min-w-0 we:flex-1", className)}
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
          "we:h-[22px] we:w-full we:min-w-[64px] we:rounded-[2px] we:border we:bg-we-content we:px-1 we:text-(length:--we-font-body-compact) we:leading-none we:text-we-primary we:outline-none",
          error ? "we:border-we-critical" : "we:border-we-accent",
          align === "center" ? "we:text-center" : "we:text-left"
        )}
      />
      {error && (
        <span
          role="alert"
          data-slot="inline-rename-error"
          className="we:absolute we:top-full we:left-0 we:z-50 we:mt-1 we:max-w-[260px] we:rounded-we-control we:border we:border-we-border-flyout we:bg-we-critical-bg we:px-2.5 we:py-1.5 we:text-left we:text-(length:--we-font-caption) we:whitespace-normal we:text-we-primary we:shadow-we-flyout"
        >
          {error}
        </span>
      )}
    </span>
  );
}

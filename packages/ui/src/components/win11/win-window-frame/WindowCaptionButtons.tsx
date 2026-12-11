import { WinButton } from "../WinButton";

export interface WindowCaptionButtonsProps {
  /** 是否处于最大化状态（切换最大化/还原图标与提示文案） */
  maximized?: boolean;
  /** 点击最小化按钮回调 */
  onMinimize?: () => void;
  /** 点击最大化/还原按钮回调 */
  onMaximizeToggle?: () => void;
  /** 点击关闭窗口按钮回调 */
  onClose?: () => void;
}

/** Windows 11 标题栏 10×1 极细最小化字形（对齐实测 captionGlyphs） */
function MinimizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="M0 5.5H10" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Windows 11 标题栏 10×10 极细最大化字形 */
function MaximizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <rect x="0.5" y="0.5" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Windows 11 标题栏 10×10 极细还原双框字形 */
function RestoreGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <rect x="0.5" y="2.5" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1" />
      <path
        d="M2.5 2.5V1.5C2.5 0.9477 2.9477 0.5 3.5 0.5H8.5C9.0523 0.5 9.5 0.9477 9.5 1.5V6.5C9.5 7.0523 9.0523 7.5 8.5 7.5H7.5"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

/** Windows 11 标题栏 10×10 极细关闭叉号字形 */
function CloseGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="M0.75 0.75L9.25 9.25M9.25 0.75L0.75 9.25" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/**
 * Windows 11 窗口右上角系统控制三键（最小化 / 最大化或还原 / 关闭）。
 */
export function WindowCaptionButtons({
  maximized = false,
  onMinimize,
  onMaximizeToggle,
  onClose,
}: WindowCaptionButtonsProps) {
  return (
    <div className="we:flex we:h-8 we:items-stretch">
      <WinButton
        variant="subtle"
        size="icon"
        aria-label="最小化"
        title="最小化"
        onClick={onMinimize}
        className="we:h-8 we:w-[46px] we:rounded-none we:text-we-primary"
      >
        <MinimizeGlyph />
      </WinButton>
      <WinButton
        variant="subtle"
        size="icon"
        aria-label={maximized ? "向下还原" : "最大化"}
        title={maximized ? "向下还原" : "最大化"}
        onClick={onMaximizeToggle}
        className="we:h-8 we:w-[46px] we:rounded-none we:text-we-primary"
      >
        {maximized ? <RestoreGlyph /> : <MaximizeGlyph />}
      </WinButton>
      <WinButton
        variant="subtle"
        size="icon"
        aria-label="关闭"
        title="关闭"
        onClick={onClose}
        className="we:h-8 we:w-[46px] we:rounded-none we:text-we-primary we:hover:bg-we-critical we:hover:text-white we:active:bg-[#b32619] we:active:text-white we:dark:hover:bg-we-critical we:dark:hover:text-white"
      >
        <CloseGlyph />
      </WinButton>
    </div>
  );
}

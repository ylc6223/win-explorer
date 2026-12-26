const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable=''], [contenteditable='true']";

/** 事件是否来自输入框、下拉框或可编辑区域：这些地方的按键和右键交给浏览器原生处理 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const element = target as HTMLElement;
  return element.isContentEditable === true || element.closest(EDITABLE_SELECTOR) !== null;
}

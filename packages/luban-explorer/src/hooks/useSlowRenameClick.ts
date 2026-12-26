import { useCallback, useEffect, useRef } from "react";

const SLOW_CLICK_RENAME_DELAY_MS = 500;

/**
 * 慢速二次单击重命名定时器管理：
 * - 单击已单独选中条目的名称区域时预约延迟进入改名；
 * - 若在延迟内发生双击、切换选中或卸载，则立即取消预约，避免与双击打开冲突。
 */
export function useSlowRenameClick(onTriggerRename: (path: string) => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPendingRename = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleRename = useCallback(
    (path: string) => {
      cancelPendingRename();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        onTriggerRename(path);
      }, SLOW_CLICK_RENAME_DELAY_MS);
    },
    [cancelPendingRename, onTriggerRename]
  );

  useEffect(() => cancelPendingRename, [cancelPendingRename]);

  return { scheduleRename, cancelPendingRename };
}

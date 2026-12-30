import { useIsomorphicLayoutEffect } from "@win-explorer/ui/luban";
import { type MutableRefObject, useRef } from "react";

/**
 * 始终在 ref 中保持最新值，供事件订阅或稳定回调读取，避免触发依赖重建或多余重渲染。
 */
export function useLatestRef<T>(value: T): MutableRefObject<T> {
  const ref = useRef(value);
  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}

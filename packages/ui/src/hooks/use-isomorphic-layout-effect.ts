import { useEffect, useLayoutEffect } from "react";

/**
 * 兼容 SSR 的布局副作用 Hook：浏览器端使用 `useLayoutEffect`，服务端回退到 `useEffect` 避免 React 警告。
 */
export const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * 适配 we: 前缀的类名合并工具函数
 */
const twMerge = extendTailwindMerge({
  prefix: "we",
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export type ThemePreset = "win11-light" | "win11-dark";

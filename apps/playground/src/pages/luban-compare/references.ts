import type { LubanViewMode } from "@win-explorer/luban-explorer";
import metrics from "../../../../../docs/measurements/luban-figma/metrics.json";

export type CompareLayoutMode = "window" | "embedded";

const screenshotUrls = import.meta.glob<string>(
  "../../../../../docs/measurements/luban-figma/screenshots/*.png",
  { eager: true, import: "default", query: "?url" }
);

export interface LubanReferenceScreen {
  file: string;
  stem: string;
  nodeId: string;
  title: string;
  scope: string;
  layoutMode: CompareLayoutMode;
  viewMode: LubanViewMode;
  previewOpen: boolean;
  width: number;
  height: number;
  url: string;
}

export const LUBAN_METRICS = metrics;

export const LUBAN_REFERENCES: LubanReferenceScreen[] = metrics.screens.flatMap((screen) => {
  const matchEntry = Object.entries(screenshotUrls).find(([key]) =>
    key.endsWith(`/${screen.file}`)
  );
  if (!matchEntry) return [];
  return [
    {
      ...screen,
      layoutMode: screen.layoutMode as CompareLayoutMode,
      viewMode: screen.viewMode as LubanViewMode,
      stem: screen.file.replace(/\.png$/i, ""),
      url: matchEntry[1],
    },
  ];
});

import { Profiler, type ReactNode } from "react";
import { createPerformanceRecorder } from "./performanceRecorder";

export const explorerPerformanceRecorder = createPerformanceRecorder();

export function ExplorerRegionProfiler({
  region,
  children,
}: { region: string; children: ReactNode }) {
  return (
    <Profiler id={region} onRender={explorerPerformanceRecorder.onRender}>
      {children}
    </Profiler>
  );
}

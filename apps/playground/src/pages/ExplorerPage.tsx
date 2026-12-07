import { FileExplorer } from "@win-explorer/file-explorer";
import { useMemo } from "react";
import { createWin11DemoAdapter } from "../fixtures/win11DemoSeed";
import type { DemoPageProps } from "../routes";

export function ExplorerPage({ theme, material }: DemoPageProps) {
  const adapter = useMemo(() => createWin11DemoAdapter(), []);
  return <FileExplorer adapter={adapter} theme={theme} material={material} />;
}

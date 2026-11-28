import { FileExplorer } from "@win-explorer/file-explorer";
import type { DemoPageProps } from "../routes";

export function ExplorerPage({ theme, material }: DemoPageProps) {
  return <FileExplorer theme={theme} material={material} />;
}

import type { FileItem } from "@win-explorer/core";
import { IconGridView } from "./IconGridView";

export interface LargeIconsViewProps {
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

/** 大图标视图 */
export function LargeIconsView(props: LargeIconsViewProps) {
  return <IconGridView size="large" slotName="large-icons-view" {...props} />;
}

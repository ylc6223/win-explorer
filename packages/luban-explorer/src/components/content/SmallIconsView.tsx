import type { FileItem } from "@win-explorer/core";
import { IconGridView } from "./IconGridView";

export interface SmallIconsViewProps {
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

/** 小图标视图 */
export function SmallIconsView(props: SmallIconsViewProps) {
  return <IconGridView size="small" slotName="small-icons-view" {...props} />;
}

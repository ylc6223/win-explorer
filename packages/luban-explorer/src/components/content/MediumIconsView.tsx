import type { FileItem } from "@win-explorer/core";
import { IconGridView } from "./IconGridView";

export interface MediumIconsViewProps {
  items: FileItem[];
  isActive?: boolean;
  showFocusRing?: boolean;
  onFocusContent?: () => void;
  onActivateItem?: (item: FileItem) => void;
}

/** 中图标视图 */
export function MediumIconsView(props: MediumIconsViewProps) {
  return <IconGridView size="medium" slotName="medium-icons-view" {...props} />;
}

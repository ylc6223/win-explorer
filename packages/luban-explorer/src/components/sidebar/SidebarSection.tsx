import { ChevronDownRegular, ChevronRightRegular } from "@fluentui/react-icons";
import { cn } from "@win-explorer/ui/luban";
import { type ReactNode, useState } from "react";

export interface SidebarSectionProps {
  /** 分组标题 */
  title: string;
  /** 默认是否展开，默认为 true */
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * 左侧边栏可折叠分组头与内容区。
 */
export function SidebarSection({
  title,
  defaultOpen = true,
  children,
  className,
}: SidebarSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={cn("le:flex le:flex-col le:gap-1", className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="le-focus-ring le:flex le:h-7 le:w-full le:cursor-pointer le:items-center le:gap-1 le:rounded-luban-6 le:border-0 le:bg-transparent le:px-2 le:text-left le:text-luban-secondary le:transition-colors le:duration-150 le:hover:bg-luban-hover le:hover:text-luban-primary"
      >
        {open ? (
          <ChevronDownRegular className="le:size-3.5 le:shrink-0" />
        ) : (
          <ChevronRightRegular className="le:size-3.5 le:shrink-0" />
        )}
        <span className="le-text-current le:truncate">{title}</span>
      </button>
      {open && <div className="le:flex le:flex-col le:gap-1">{children}</div>}
    </section>
  );
}

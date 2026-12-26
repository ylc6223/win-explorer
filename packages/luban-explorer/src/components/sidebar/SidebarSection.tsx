import { LubanIcon, cn } from "@win-explorer/ui/luban";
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
 * 左侧边栏可折叠分组头与内容区（对齐 Figma `Section / 可折叠标题`：文字左对齐、小三角右对齐）。
 */
export function SidebarSection({
  title,
  defaultOpen = true,
  children,
  className,
}: SidebarSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={cn("le:flex le:flex-col le:gap-2", className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="le-focus-ring le:flex le:h-5 le:w-full le:cursor-pointer le:items-center le:justify-between le:rounded-luban-6 le:border-0 le:bg-transparent le:px-2 le:text-left le:text-luban-secondary le:transition-colors le:duration-150 le:hover:bg-luban-hover le:hover:text-luban-primary"
      >
        <span className="le-text-body le:truncate">{title}</span>
        <LubanIcon
          name="chevron-down"
          size={16}
          className={cn(
            "le:shrink-0 le:transition-transform le:duration-150",
            !open && "-le:rotate-90"
          )}
        />
      </button>
      {open && <div className="le:flex le:flex-col le:gap-1">{children}</div>}
    </section>
  );
}

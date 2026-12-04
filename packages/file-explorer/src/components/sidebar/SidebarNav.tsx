import { FileIcon, type IconEntry, WinDivider, cn } from "@win-explorer/ui";
import { useFinderStore } from "../../context/FinderContext";

interface SidebarPlaceholderItem {
  label: string;
  path: string;
  entry: IconEntry;
}

const SIDEBAR_QUICK_ACCESS: SidebarPlaceholderItem[] = [
  { label: "桌面", path: "/Desktop", entry: { kind: "directory", name: "Desktop" } },
  { label: "下载", path: "/Downloads", entry: { kind: "directory", name: "Downloads" } },
  { label: "文档", path: "/Documents", entry: { kind: "directory", name: "Documents" } },
  { label: "图片", path: "/Pictures", entry: { kind: "directory", name: "Pictures" } },
  { label: "音乐", path: "/Music", entry: { kind: "directory", name: "Music" } },
  { label: "视频", path: "/Videos", entry: { kind: "directory", name: "Videos" } },
];

/**
 * 左侧导航窗格：
 * P0-4 阶段呈现快捷入口与 Win11 左侧选中指示条骨架，真实多级懒加载 TreeView 将在 P1-2 实现。
 */
export function SidebarNav() {
  const currentPath = useFinderStore((s) => s.currentPath);

  return (
    <aside
      aria-label="导航窗格"
      className="we-scroll we:flex we:w-(--we-explorer-nav-pane-width) we:shrink-0 we:flex-col we:overflow-y-auto we:border-r we:border-we-border-divider we:py-2"
      style={{ background: "var(--we-bg-chrome)" }}
    >
      <SidebarNavRow
        label="此电脑"
        entry={{ kind: "directory", path: "/" }}
        active={currentPath === "/"}
      />
      <WinDivider className="we:mx-auto we:data-[orientation=horizontal]:h-(--we-explorer-nav-pane-divider-height) we:data-[orientation=horizontal]:w-(--we-explorer-nav-pane-divider-width)" />
      {SIDEBAR_QUICK_ACCESS.map((item) => (
        <SidebarNavRow
          key={item.path}
          label={item.label}
          entry={item.entry}
          active={currentPath === item.path}
        />
      ))}
    </aside>
  );
}

function SidebarNavRow({
  label,
  entry,
  active,
}: {
  label: string;
  entry: IconEntry;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "we:relative we:flex we:h-(--we-explorer-nav-pane-row-height) we:shrink-0 we:cursor-pointer we:items-center we:gap-(--we-explorer-nav-pane-icon-text-gap) we:rounded-we-control we:ps-(--we-explorer-nav-pane-icon-inset) we:pe-2.5 we:text-[13px] we:transition-colors we:duration-150",
        active
          ? "we:bg-we-subtle-hover we:font-medium we:text-we-primary"
          : "we:text-we-primary we:hover:bg-we-subtle-hover"
      )}
    >
      {/* Win11 标志性左侧 3px 强调色竖条指示器 */}
      {active && (
        <span className="we:absolute we:left-0 we:top-1/2 we:h-4 we:w-[3px] we:-translate-y-1/2 we:rounded-full we:bg-we-accent" />
      )}
      <FileIcon entry={entry} size={18} className="we:shrink-0" />
      <span className="we:truncate">{label}</span>
    </div>
  );
}

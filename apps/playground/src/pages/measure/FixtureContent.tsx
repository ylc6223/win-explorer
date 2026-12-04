import {
  type FileItem,
  formatDate,
  formatFileSize,
  selectChildren,
  selectDirectory,
} from "@win-explorer/core";
import { useFinderStore } from "@win-explorer/file-explorer";
import {
  FileIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@win-explorer/ui";

const dateFormat: Intl.DateTimeFormatOptions = {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

function typeLabel(item: FileItem): string {
  if (item.kind === "directory") return "文件夹";
  const label = item.meta?.typeLabel;
  return typeof label === "string" ? label : "文件";
}

/** 只为叠图示例渲染同一 Finder 实例内的测试目录。 */
export function FixtureContent({ icons }: { icons: boolean }) {
  const directory = useFinderStore(selectDirectory);
  const items = useFinderStore((state) => selectChildren(state, state.currentPath));

  if (directory?.error) {
    return (
      <p className="measure-fixture-message" role="alert">
        测试目录加载失败。
      </p>
    );
  }
  if (!directory || directory.status === "loading" || items.length === 0) {
    return (
      <output className="measure-fixture-message">
        {directory?.status === "loaded" ? "此文件夹为空。" : "正在加载测试目录…"}
      </output>
    );
  }

  if (icons) {
    return (
      <ul className="measure-fixture-icons" aria-label="WE-Test 大图标">
        {items.map((item) => (
          <li key={item.path}>
            <FileIcon entry={item} size={64} />
            <span>{item.name}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Table className="measure-fixture-table" aria-label="WE-Test 文件列表">
      <colgroup>
        <col className="measure-file-name" />
        <col className="measure-file-date" />
        <col className="measure-file-type" />
        <col className="measure-file-size" />
      </colgroup>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">名称</TableHead>
          <TableHead scope="col">修改日期</TableHead>
          <TableHead scope="col">类型</TableHead>
          <TableHead scope="col">大小</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.path}>
            <TableCell title={item.name}>
              <span className="measure-fixture-name">
                <FileIcon entry={item} size={16} />
                <span>{item.name}</span>
              </span>
            </TableCell>
            <TableCell>
              {formatDate(item.modifiedAt, { locale: "zh-CN", format: dateFormat })}
            </TableCell>
            <TableCell title={typeLabel(item)}>{typeLabel(item)}</TableCell>
            <TableCell>{formatFileSize(item.size, { decimals: 1, fallback: "" })}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

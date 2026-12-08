import {
  type FileItem,
  type FileSystemAdapter,
  formatDate,
  formatFileSize,
} from "@win-explorer/core";
import {
  FileIcon,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@win-explorer/ui";
import { useEffect, useState } from "react";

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

interface FixtureDirectoryState {
  status: "loading" | "loaded" | "error";
  items: FileItem[];
}

export interface FixtureContentProps {
  /** 要展示的测试目录路径 */
  path: string;
  /** 测试目录数据源适配器 */
  adapter: FileSystemAdapter;
  /** 是否按大图标网格渲染 */
  icons: boolean;
}

/** 只为旧版叠图备份页渲染测试目录，直接消费传入的 adapter，不依赖内部 store hook。 */
export function FixtureContent({ path, adapter, icons }: FixtureContentProps) {
  const [state, setState] = useState<FixtureDirectoryState>({
    status: "loading",
    items: [],
  });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading", items: [] });

    void adapter
      .list(path, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setState({ status: "loaded", items: result.items });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ status: "error", items: [] });
      });

    return () => {
      controller.abort();
    };
  }, [adapter, path]);

  if (state.status === "error") {
    return (
      <p className="measure-fixture-message" role="alert">
        测试目录加载失败。
      </p>
    );
  }
  if (state.status === "loading" || state.items.length === 0) {
    return (
      <output className="measure-fixture-message">
        {state.status === "loaded" ? "此文件夹为空。" : "正在加载测试目录…"}
      </output>
    );
  }

  if (icons) {
    return (
      <ul className="measure-fixture-icons" aria-label="WE-Test 大图标">
        {state.items.map((item) => (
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
        {state.items.map((item) => (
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

import type { FileItem, FileSystemAdapter } from "@win-explorer/core";
import type { ReactNode } from "react";
import type { LubanAclEntry } from "./meta";

/** 左侧磁盘空间卡片信息 */
export interface LubanDriveInfo {
  id: string;
  label: string;
  /** 点击磁盘卡片后跳转的根路径，例如 "/" 或 "/disk-z" */
  rootPath: string;
  /** 已用字节数 */
  usedBytes: number;
  /** 总容量字节数 */
  totalBytes: number;
  /** 副标题或网络地址展示文本 */
  subtitle?: string;
}

/** 左侧彩色标签条目 */
export interface LubanTagItem {
  id: string;
  name: string;
  /** 标签圆点颜色（CSS 色值或引用 --luban-tag-* 变量） */
  color: string;
  count: number;
}

/**
 * 传输任务记录（上传、下载、压缩、解压）
 * @experimental P3 预览协议，正式实现前签名可能调整
 */
export interface LubanTransferTask {
  id: string;
  kind: "upload" | "download" | "compress" | "extract";
  name: string;
  status: "queued" | "running" | "completed" | "failed" | "paused";
  /** 0 ~ 100 */
  progress: number;
  transferredBytes?: number;
  totalBytes?: number;
  errorMessage?: string;
  createdAt: number;
}

/**
 * 文件共享链接信息
 * @experimental P3 预览协议，正式实现前签名可能调整
 */
export interface LubanShareInfo {
  url: string;
  expiresAt?: number;
  passwordProtected?: boolean;
}

/** “打开方式”菜单选项 */
export interface LubanOpenWithOption {
  id: string;
  label: string;
  icon?: ReactNode;
}

/**
 * LUBAN 版专属的可选能力扩展协议。
 * 所有子模块均为可选，宿主按实际后端能力接入；Playground 使用内存 Mock 实现。
 */
export interface LubanExplorerAdapter {
  /** 左侧磁盘空间列表（P1 使用） */
  drives?: {
    list(): Promise<LubanDriveInfo[]>;
  };
  /** 标签读取、按标签筛选与管理（P1 只读展示与筛选，P2 支持增删改与打标） */
  tags?: {
    list(): Promise<LubanTagItem[]>;
    listFilesByTag?(tagId: string, opts?: { signal?: AbortSignal }): Promise<FileItem[]>;
    assign?(paths: string[], tagIds: string[]): Promise<void>;
    create?(input: { name: string; color: string }): Promise<LubanTagItem>;
    update?(id: string, patch: { name?: string; color?: string }): Promise<LubanTagItem>;
    remove?(id: string): Promise<void>;
  };
  /**
   * 传输任务列表：上传、下载、压缩的后台记录（P3 使用）
   * @experimental P3 预览协议，正式实现前签名可能调整
   */
  transfers?: {
    list(): Promise<LubanTransferTask[]>;
    subscribe?(listener: (tasks: LubanTransferTask[]) => void): () => void;
    cancel?(taskId: string): Promise<void>;
    retry?(taskId: string): Promise<void>;
    remove?(taskId: string): Promise<void>;
    upload?(targetDir: string, files: File[]): Promise<LubanTransferTask[]>;
    download?(paths: string[]): Promise<LubanTransferTask[]>;
  };
  /**
   * 压缩与解压（P3 使用）
   * @experimental P3 预览协议，正式实现前签名可能调整
   */
  archive?: {
    compress(
      paths: string[],
      options: { name: string; format: "zip" | "7z" | "tar.gz"; targetDir?: string }
    ): Promise<LubanTransferTask>;
    extract(path: string, targetDir: string): Promise<LubanTransferTask>;
  };
  /**
   * 文件共享链接（P3 使用）
   * @experimental P3 预览协议，正式实现前签名可能调整
   */
  share?: {
    createLink(path: string): Promise<LubanShareInfo>;
    getLink?(path: string): Promise<LubanShareInfo | null>;
  };
  /** 属性与权限更新（P2 使用） */
  permissions?: {
    updateAttributes(path: string, patch: { readOnly?: boolean; hidden?: boolean }): Promise<void>;
    updateAcl?(path: string, entries: LubanAclEntry[]): Promise<void>;
  };
  /** “打开方式”菜单选项与执行（P2 使用） */
  openWith?: {
    listOptions(item: FileItem): Promise<LubanOpenWithOption[]>;
    open(item: FileItem, optionId: string): Promise<void>;
  };
}

/**
 * LUBAN 文件管理器统一适配器协议：
 * 基础文件系统能力（`@win-explorer/core` 的 `FileSystemAdapter`）+ 可选 LUBAN 业务扩展能力。
 * 未提供扩展字段（如只传标准 `MemoryAdapter`）时，对应界面入口会自动隐藏或禁用。
 */
export type LubanFileSystemAdapter = FileSystemAdapter & LubanExplorerAdapter;

/**
 * 将标准 `FileSystemAdapter`（包括 class 实例，如 `MemoryAdapter`）与可选 LUBAN 扩展能力
 * 组合成单一 `LubanFileSystemAdapter`，不修改原适配器实例且保留其 `this` 绑定。
 */
export function createLubanAdapter(
  base: FileSystemAdapter,
  extensions: LubanExplorerAdapter
): LubanFileSystemAdapter {
  return new Proxy(base as LubanFileSystemAdapter, {
    get(target, prop) {
      if (prop in extensions) {
        return extensions[prop as keyof LubanExplorerAdapter];
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

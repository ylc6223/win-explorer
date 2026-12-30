import { useExplorerDialogs } from "../../context/ExplorerOperationsContext";
import { ConflictResolutionDialog } from "./ConflictResolutionDialog";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";
import { TagManagerDialog } from "./TagManagerDialog";
import { TransferTargetDialog } from "./TransferTargetDialog";

export interface ExplorerDialogsProps {
  /** 弹窗关闭后恢复内容区焦点 */
  onCloseAutoFocus?: () => void;
}

/**
 * 统一托管删除确认、同名冲突、复制/移动目标目录和标签管理弹窗。
 * 内部自行订阅弹窗状态，避免主布局组件中转大量弹窗属性。
 */
export function ExplorerDialogs({ onCloseAutoFocus }: ExplorerDialogsProps) {
  const {
    tagManager,
    closeTagManager,
    deleteDialogItems,
    confirmDeleteDialog,
    cancelDeleteDialog,
    conflictRequest,
    resolveConflictDialog,
    cancelConflictDialog,
    transferTargetRequest,
    confirmTransferTargetDialog,
    cancelTransferTargetDialog,
    createFolderInDirectory,
    renameFolderInDirectory,
    deleteFolderInDirectory,
  } = useExplorerDialogs();

  return (
    <>
      {tagManager && (
        <TagManagerDialog
          startNew={tagManager === "new"}
          onClose={closeTagManager}
          onCloseAutoFocus={onCloseAutoFocus}
        />
      )}
      <DeleteConfirmDialog
        items={deleteDialogItems}
        onConfirm={confirmDeleteDialog}
        onCancel={cancelDeleteDialog}
        onCloseAutoFocus={onCloseAutoFocus}
      />
      <ConflictResolutionDialog
        request={conflictRequest}
        onResolve={resolveConflictDialog}
        onCancel={cancelConflictDialog}
        onCloseAutoFocus={onCloseAutoFocus}
      />
      <TransferTargetDialog
        request={transferTargetRequest}
        onConfirm={confirmTransferTargetDialog}
        onCancel={cancelTransferTargetDialog}
        onCreateFolder={createFolderInDirectory}
        onRenameFolder={renameFolderInDirectory}
        onDeleteFolder={deleteFolderInDirectory}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    </>
  );
}

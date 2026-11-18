import type { MutableRefObject } from "react";
import { cleanupOrphanedAudioAction } from "@/app/admin/youtube-videos/actions";
import type { BatchTask, UpdateTaskFn } from "../types";

interface RunCleanupBatchParams {
  tasks: BatchTask[];
  stopRef: MutableRefObject<boolean>;
  updateTask: UpdateTaskFn;
}

export async function runCleanupBatch({
  tasks,
  stopRef,
  updateTask,
}: RunCleanupBatchParams): Promise<void> {
  const pendingTasks = tasks.filter((t) => t.status === "pending");

  for (const task of pendingTasks) {
    if (stopRef.current) break;
    updateTask(task.id, { status: "processing", subStatus: "Deleting orphaned file..." });

    const res = await cleanupOrphanedAudioAction([task.id]);
    if (res.ok && res.success > 0) {
      updateTask(task.id, { status: "completed", subStatus: "Storage cleaned" });
    } else {
      updateTask(task.id, {
        status: "error",
        error: res.errors?.[0] || "Delete failed",
        subStatus: "Delete failed",
      });
    }
  }
}

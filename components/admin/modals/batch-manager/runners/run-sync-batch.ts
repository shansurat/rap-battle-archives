import type { MutableRefObject } from "react";
import type { BatchTask, UpdateTaskFn } from "../types";

const BATCH_SIZE = 50;

interface RunSyncBatchParams {
  tasks: BatchTask[];
  stopRef: MutableRefObject<boolean>;
  updateTask: UpdateTaskFn;
}

export async function runSyncBatch({
  tasks,
  stopRef,
  updateTask,
}: RunSyncBatchParams): Promise<void> {
  const pendingTasks = tasks.filter((t) => t.status === "pending");
  let index = 0;

  while (index < pendingTasks.length && !stopRef.current) {
    const chunk = pendingTasks.slice(index, index + BATCH_SIZE);
    index += BATCH_SIZE;

    chunk.forEach((t) =>
      updateTask(t.id, { status: "processing", subStatus: "Syncing metadata..." })
    );

    try {
      const response = await fetch("/api/videos/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoIds: chunk.map((t) => t.id) }),
      });

      const result = await response.json();
      if (response.ok && result.results) {
        chunk.forEach((t) => updateTask(t.id, { status: "completed", subStatus: "Synced" }));
      } else {
        chunk.forEach((t) =>
          updateTask(t.id, {
            status: "error",
            error: result.error || "Sync failed",
            subStatus: "Failed",
          })
        );
      }
    } catch (err: any) {
      chunk.forEach((t) =>
        updateTask(t.id, {
          status: "error",
          error: err?.message || "Sync failed",
          subStatus: "Failed",
        })
      );
    }

    if (!stopRef.current && index < pendingTasks.length) {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

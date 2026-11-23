import type { MutableRefObject } from "react";
import {
  startTranscriptionAction,
  batchCheckStatusesAction,
} from "@/app/admin/youtube-videos/actions";
import type { BatchTask, UpdateTaskFn } from "../types";

const MAX_CONCURRENT = 5;

interface RunTranscribeBatchParams {
  targetTasks?: BatchTask[];
  getLatestTasks: () => Promise<BatchTask[]>;
  stopRef: MutableRefObject<boolean>;
  pollRef: MutableRefObject<ReturnType<typeof setInterval> | null>;
  updateTask: UpdateTaskFn;
}

export async function runTranscribeBatch({
  targetTasks,
  getLatestTasks,
  stopRef,
  pollRef,
  updateTask,
}: RunTranscribeBatchParams): Promise<void> {
  const pollActiveJobs = async () => {
    const currentTasks = await getLatestTasks();
    const active = currentTasks.filter((t) => t.status === "transcribing" && t.assemblyId);
    if (active.length === 0) return;

    const items = active.map((t) => ({ assemblyId: t.assemblyId!, recordId: t.id }));
    const res = await batchCheckStatusesAction(items);
    if (!res.ok) return;

    for (const task of active) {
      const result = res.results[task.assemblyId!];
      if (!result) continue;

      if (result.status === "completed") {
        updateTask(task.id, { status: "completed", subStatus: "Done — audio cleaned up" });
      } else if (result.status === "error") {
        updateTask(task.id, {
          status: "error",
          error: result.error || "AAI error",
          subStatus: "Failed",
        });
      } else {
        updateTask(task.id, { subStatus: `AssemblyAI: ${result.status}` });
      }
    }
  };

  pollRef.current = setInterval(() => {
    pollActiveJobs();
  }, 6000);

  try {
    const snapshot = targetTasks ?? (await getLatestTasks());
    const taskQueue = snapshot.filter((t) => t.status === "pending");
    let queueIndex = 0;

    const worker = async () => {
      while (queueIndex < taskQueue.length && !stopRef.current) {
        const task = taskQueue[queueIndex++];
        if (!task) continue;

        try {
          updateTask(task.id, { status: "processing", subStatus: "Preparing audio..." });
          const startRes = (await startTranscriptionAction(task.id, task.youtube_id)) as any;

          if (!startRes.ok) throw new Error(startRes.error || "Failed to start");
          if (!startRes.id) throw new Error("No assembly ID returned");

          const src = startRes.source === "supabase" ? "supabase" : "rapidapi";
          const srcLabel = src === "supabase" ? "Cached Audio" : "Fresh Download";

          updateTask(task.id, {
            status: "transcribing",
            assemblyId: startRes.id,
            source: src,
            subStatus: `${srcLabel} → Transcribing`,
          });
        } catch (err: any) {
          updateTask(task.id, {
            status: "error",
            error: err?.message || "Failed",
            subStatus: "Failed",
          });
        }
      }
    };

    const workers = Array.from({ length: Math.min(MAX_CONCURRENT, taskQueue.length) }).map(() =>
      worker()
    );
    await Promise.all(workers);

    while (true) {
      await new Promise((r) => setTimeout(r, 4000));
      const current = await getLatestTasks();
      const stillActive = current.some(
        (t) => t.status === "transcribing" || t.status === "processing"
      );
      if (!stillActive) break;
    }
  } finally {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }
}

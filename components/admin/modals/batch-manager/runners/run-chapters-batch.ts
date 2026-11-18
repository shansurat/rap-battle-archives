import type { MutableRefObject } from "react";
import {
  magicLoadChaptersAction,
  getChapterGenerationStatusAction,
} from "@/app/admin/youtube-videos/actions";
import type { BatchTask, UpdateTaskFn } from "../types";

interface RunChaptersBatchParams {
  tasks: BatchTask[];
  stopRef: MutableRefObject<boolean>;
  onQuotaHalt: () => void;
  updateTask: UpdateTaskFn;
}

function isQuotaError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    msg.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("exhausted")
  );
}

export async function runChaptersBatch({
  tasks,
  stopRef,
  onQuotaHalt,
  updateTask,
}: RunChaptersBatchParams): Promise<void> {
  const activeTasks = tasks.filter(
    (t) => t.status === "pending" || t.status === "processing"
  );

  while (activeTasks.length > 0 && !stopRef.current) {
    const task = activeTasks.shift();
    if (!task) break;

    if (!task.hasTranscription) {
      updateTask(task.id, {
        status: "error",
        error: "Missing transcription. Go to 'Transcribe' tab first.",
        subStatus: "Missing transcription",
      });
      continue;
    }

    const alreadyStarted = task.status === "processing";

    if (!alreadyStarted) {
      updateTask(task.id, {
        status: "processing",
        subStatus: "AI is analyzing transcript...",
      });

      try {
        const res = await magicLoadChaptersAction(task.id, "utterances");
        if (!res.ok) {
          const errMsg = res.error || "AI failed";
          updateTask(task.id, { status: "error", error: errMsg, subStatus: "Failed" });
          if (isQuotaError(errMsg)) {
            stopRef.current = true;
            onQuotaHalt();
          }
          continue;
        }
      } catch (err: any) {
        const errMsg = err?.message || "AI failed";
        updateTask(task.id, { status: "error", error: errMsg, subStatus: "Failed" });
        if (isQuotaError(errMsg)) {
          stopRef.current = true;
          onQuotaHalt();
        }
        continue;
      }
    }

    try {
      let finished = false;
      while (!finished && !stopRef.current) {
        const statusRes = await getChapterGenerationStatusAction(task.id);
        if (statusRes.ok) {
          if (statusRes.status === "completed") {
            updateTask(task.id, { status: "completed", subStatus: "Chapters Generated" });
            finished = true;
          } else if (statusRes.status === "error") {
            const errMsg = statusRes.error || "AI failed";
            updateTask(task.id, { status: "error", error: errMsg, subStatus: "Failed" });
            if (isQuotaError(errMsg)) {
              stopRef.current = true;
              onQuotaHalt();
            }
            finished = true;
          } else {
            updateTask(task.id, {
              status: "processing",
              subStatus: "AI is analyzing transcript...",
            });
          }
        } else {
          updateTask(task.id, {
            status: "error",
            error: statusRes.error || "Failed to check status",
            subStatus: "Failed",
          });
          finished = true;
        }

        if (!finished && !stopRef.current) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
        }
      }
    } catch (err: any) {
      updateTask(task.id, {
        status: "error",
        error: err?.message || "Failed",
        subStatus: "Failed",
      });
    }
  }
}

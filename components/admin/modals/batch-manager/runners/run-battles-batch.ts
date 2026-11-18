import type { MutableRefObject } from "react";
import { batchIngestBattlesChunkAction } from "@/app/admin/youtube-videos/actions";
import type { BatchTask, UpdateTaskFn } from "../types";

const CHUNK_SIZE = 10;

interface RunBattlesBatchParams {
  tasks: BatchTask[];
  stopRef: MutableRefObject<boolean>;
  updateTask: UpdateTaskFn;
}

/**
 * Processes unlinked YouTube videos in sequential chunks of 10 (oldest-first so Part 1 precedes Part 2),
 * loading emcee/event/tournament dictionaries once per chunk for high throughput + live progress.
 */
export async function runBattlesBatch({
  tasks,
  stopRef,
  updateTask,
}: RunBattlesBatchParams): Promise<void> {
  const pendingTasks = tasks.filter((t) => t.status === "pending");

  for (let i = 0; i < pendingTasks.length && !stopRef.current; i += CHUNK_SIZE) {
    const chunk = pendingTasks.slice(i, i + CHUNK_SIZE);
    const chunkIds = chunk.map((t) => t.id);

    chunk.forEach((t) =>
      updateTask(t.id, {
        status: "processing",
        subStatus: "Matching lineup & event...",
        error: undefined,
      })
    );

    try {
      const res = await batchIngestBattlesChunkAction(chunkIds);
      if (!res.ok || !res.results) {
        const errMsg = res.error || "Batch chunk failed";
        chunk.forEach((t) =>
          updateTask(t.id, {
            status: "error",
            battleOutcome: "failed",
            error: errMsg,
            subStatus: errMsg,
          })
        );
        continue;
      }

      const byId = new Map(res.results.map((r) => [r.videoId, r]));

      for (const task of chunk) {
        const item = byId.get(task.id);
        if (!item) {
          updateTask(task.id, {
            status: "error",
            battleOutcome: "failed",
            error: "Missing result from server",
            subStatus: "Failed",
          });
          continue;
        }

        if (item.status === "linked") {
          updateTask(task.id, {
            status: "completed",
            battleOutcome: "linked",
            battleId: item.battleId,
            subStatus: item.reason || "Linked to existing battle",
          });
        } else if (item.status === "created_draft") {
          updateTask(task.id, {
            status: "completed",
            battleOutcome: "created_draft",
            battleId: item.battleId,
            subStatus: "Draft battle created",
          });
        } else if (item.status === "needs_review") {
          const unmatchedLabel =
            item.unmatchedNames.length > 0
              ? `Unmatched: ${item.unmatchedNames.join(", ")}`
              : item.reason || "Needs emcee review";
          updateTask(task.id, {
            status: "completed",
            battleOutcome: "needs_review",
            battleId: item.battleId,
            subStatus: unmatchedLabel,
          });
        } else if (item.status === "skipped") {
          updateTask(task.id, {
            status: "completed",
            battleOutcome: "skipped",
            battleId: null,
            subStatus: item.reason || "Skipped",
          });
        } else {
          updateTask(task.id, {
            status: "error",
            battleOutcome: "failed",
            error: item.reason || "Ingest failed",
            subStatus: item.reason || "Failed",
          });
        }
      }
    } catch (err: any) {
      const msg = err?.message || "Unexpected network error";
      chunk.forEach((t) =>
        updateTask(t.id, {
          status: "error",
          battleOutcome: "failed",
          error: msg,
          subStatus: msg,
        })
      );
    }
  }
}

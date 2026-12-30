import type { MutableRefObject } from "react";
import {
  batchIngestBattlesChunkAction,
  getBattleIngestStatusesAction,
  type BatchBattleChunkItemResult,
} from "@/app/admin/youtube-videos/actions";
import type { BatchTask, UpdateTaskFn } from "../types";

const CHUNK_SIZE = 5;

interface RunBattlesBatchParams {
  tasks: BatchTask[];
  force?: boolean;
  stopRef: MutableRefObject<boolean>;
  updateTask: UpdateTaskFn;
}

function getPublishedTimestamp(publishedAt?: string | null): number {
  if (!publishedAt) return Number.POSITIVE_INFINITY;
  const ms = Date.parse(publishedAt);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

function applyChunkResult(
  task: BatchTask,
  item: BatchBattleChunkItemResult,
  updateTask: UpdateTaskFn
) {
  if (item.status === "linked") {
    updateTask(task.id, {
      status: "completed",
      battleOutcome: "linked",
      battleId: item.battleId,
      forceIngest: false,
      subStatus: item.reason || "Linked to existing battle",
    });
  } else if (item.status === "created_draft") {
    updateTask(task.id, {
      status: "completed",
      battleOutcome: "created_draft",
      battleId: item.battleId,
      forceIngest: false,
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
      forceIngest: false,
      subStatus: unmatchedLabel,
    });
  } else if (item.status === "skipped") {
    updateTask(task.id, {
      status: "completed",
      battleOutcome: "skipped",
      battleId: null,
      forceIngest: false,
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

/**
 * Always processes pending videos oldest-first (so Part 1 precedes Part 2),
 * groups chunks by force flag, and reconciles partial commits on timeout.
 */
export async function runBattlesBatch({
  tasks,
  force = false,
  stopRef,
  updateTask,
}: RunBattlesBatchParams): Promise<void> {
  const pendingTasks = tasks
    .filter((t) => t.status === "pending")
    .sort((a, b) => {
      const diff = getPublishedTimestamp(a.published_at) - getPublishedTimestamp(b.published_at);
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });

  // Build chunks of up to CHUNK_SIZE without mixing forced & non-forced tasks
  const chunks: Array<{ items: BatchTask[]; shouldForce: boolean }> = [];
  for (const task of pendingTasks) {
    const shouldForce = Boolean(force || task.forceIngest);
    const last = chunks[chunks.length - 1];
    if (last && last.shouldForce === shouldForce && last.items.length < CHUNK_SIZE) {
      last.items.push(task);
    } else {
      chunks.push({ items: [task], shouldForce });
    }
  }

  for (const { items: chunk, shouldForce } of chunks) {
    if (stopRef.current) break;
    const chunkIds = chunk.map((t) => t.id);

    chunk.forEach((t) =>
      updateTask(t.id, {
        status: "processing",
        subStatus: "Matching lineup & event...",
        error: undefined,
      })
    );

    try {
      const res = await batchIngestBattlesChunkAction(chunkIds, { force: shouldForce });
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
        applyChunkResult(task, item, updateTask);
      }
    } catch (err: any) {
      const msg = err?.message || "Chunk timed out or lost connection";

      // Reconcile against DB so already-committed videos in this chunk aren't mislabeled as failed
      const reconciledById = new Map<string, BatchBattleChunkItemResult>();
      try {
        const check = await getBattleIngestStatusesAction(chunkIds);
        if (check.ok && check.results) {
          for (const r of check.results) {
            reconciledById.set(r.videoId, r);
          }
        }
      } catch {
        // Fall through to marking remaining tasks as error
      }

      for (const task of chunk) {
        const rec = reconciledById.get(task.id);
        const committedBattle =
          rec &&
          rec.battleId &&
          (rec.status === "linked" ||
            rec.status === "created_draft" ||
            rec.status === "needs_review");
        const newlySkipped =
          rec && rec.status === "skipped" && task.autoBattleStatus !== "skipped";

        if (committedBattle || newlySkipped) {
          applyChunkResult(task, rec!, updateTask);
        } else {
          updateTask(task.id, {
            status: "error",
            battleOutcome: "failed",
            error: msg,
            subStatus: msg,
          });
        }
      }
    }
  }
}
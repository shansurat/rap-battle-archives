"use client";

import { AlertCircle, CheckSquare, ExternalLink, Loader2 } from "@/components/ui/icons";
import { Plus } from "lucide-react";
import { cn, formatViews } from "@/lib/utils";
import { formatDurationShort } from "./transcribe-utils";
import type { BatchMode, BatchTask } from "./types";

interface BatchTaskCardProps {
  task: BatchTask;
  mode: BatchMode;
  isQuickDrafting?: boolean;
  onQuickDraft?: (videoId: string, battleId: string) => void;
  onOpenBattle?: (battleId: string) => void;
}

export function BatchTaskCard({
  task,
  mode,
  isQuickDrafting,
  onQuickDraft,
  onOpenBattle,
}: BatchTaskCardProps) {
  const isRunning = task.status === "processing" || task.status === "transcribing";
  const durationLabel = mode === "transcribe" ? formatDurationShort(task.duration_seconds) : null;
  const publishedYear = (() => {
    if (mode !== "transcribe" || !task.published_at) return null;
    const yr = new Date(task.published_at).getFullYear();
    return Number.isNaN(yr) ? null : yr;
  })();

  const renderBadge = () => {
    if (mode === "battles" && task.battleOutcome) {
      switch (task.battleOutcome) {
        case "linked":
          return (
            <span className="text-[9px] uppercase font-mono font-bold tracking-widest px-1.5 py-0.5 rounded-none bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shrink-0">
              Linked
            </span>
          );
        case "created_draft":
          return (
            <span className="text-[9px] uppercase font-mono font-bold tracking-widest px-1.5 py-0.5 rounded-none bg-purple-500/15 text-purple-300 border border-purple-500/30 shrink-0">
              Draft
            </span>
          );
        case "needs_review":
          return (
            <span className="text-[9px] uppercase font-mono font-bold tracking-widest px-1.5 py-0.5 rounded-none bg-amber-500/15 text-amber-300 border border-amber-500/35 shrink-0">
              Review
            </span>
          );
        case "skipped":
          return (
            <span className="text-[9px] uppercase font-mono font-bold tracking-widest px-1.5 py-0.5 rounded-none bg-neutral-800 text-neutral-400 border border-neutral-700 shrink-0">
              Skipped
            </span>
          );
        case "failed":
          return (
            <span className="text-[9px] uppercase font-mono font-bold tracking-widest px-1.5 py-0.5 rounded-none bg-red-950/40 text-red-300 border border-red-900/50 shrink-0">
              Error
            </span>
          );
      }
    }

    return (
      <span
        className={cn(
          "text-[9px] uppercase font-black tracking-widest px-1.5 py-0.5 rounded-none shrink-0",
          task.status === "pending" && "bg-neutral-800 text-neutral-500",
          task.status === "processing" && "bg-amber-500/10 text-amber-500",
          task.status === "transcribing" && "bg-amber-500/10 text-amber-400",
          task.status === "completed" && "bg-emerald-500/10 text-emerald-500",
          task.status === "error" && "bg-neutral-800 text-neutral-300"
        )}
      >
        {task.status === "processing" && mode === "cleanup" ? "deleting" : task.status}
      </span>
    );
  };

  return (
    <div
      className={cn(
        "flex items-center gap-4 px-4 py-4 rounded-none border transition-all duration-300 group",
        isRunning
          ? "bg-neutral-900 border-neutral-700 ring-1 ring-neutral-700/50"
          : task.battleOutcome === "needs_review"
            ? "bg-amber-950/10 border-amber-900/40"
            : task.battleOutcome === "linked"
              ? "bg-cyan-950/10 border-cyan-900/40"
              : task.status === "completed"
                ? "bg-emerald-500/5 border-emerald-900/20"
                : task.status === "error"
                  ? "bg-neutral-900/50 border-neutral-800"
                  : "bg-neutral-900/40 border-neutral-800/80 hover:border-neutral-700"
      )}
    >
      <div className="relative size-12 rounded-none overflow-hidden bg-black shrink-0 border border-neutral-800">
        <img
          src={`https://img.youtube.com/vi/${task.youtube_id}/default.jpg`}
          alt=""
          className="w-full h-full object-cover grayscale opacity-40 group-hover:opacity-60 transition-opacity"
        />
        {isRunning && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <Loader2 className="size-4 animate-spin text-white" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p
          className="text-xs font-black truncate text-neutral-100 tracking-tight mb-1"
          title={task.youtube_id ? `${task.title} (${task.youtube_id})` : task.title}
        >
          {task.title}
        </p>
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {renderBadge()}

          {mode === "transcribe" && task.leagueName && (
            <span
              className="text-[9px] uppercase font-mono font-bold tracking-wider px-1.5 py-0.5 rounded-none bg-neutral-800 text-neutral-300 border border-neutral-700/60 truncate max-w-[160px]"
              title={task.leagueName}
            >
              {task.leagueName}
            </span>
          )}

          {mode === "transcribe" &&
            task.battleName &&
            task.battleName.toLowerCase() !== task.title.toLowerCase() && (
              <span
                className="text-[9px] font-mono px-1.5 py-0.5 rounded-none bg-cyan-950/20 text-cyan-300 border border-cyan-900/50 truncate max-w-[170px]"
                title={`Linked battle: ${task.battleName}`}
              >
                {task.battleName}
              </span>
            )}

          {mode === "transcribe" && durationLabel && (
            <span className="text-[9px] font-mono text-neutral-400 tabular-nums">
              {durationLabel}
            </span>
          )}

          {mode === "transcribe" && task.view_count !== undefined && task.view_count > 0 && (
            <span className="text-[9px] font-mono text-neutral-400 tabular-nums">
              {formatViews(task.view_count)} views
            </span>
          )}

          {mode === "transcribe" && publishedYear && (
            <span className="text-[9px] font-mono text-neutral-500 tabular-nums">
              {publishedYear}
            </span>
          )}

          {(task.subStatus || task.error) && (
            <span
              className="text-[9px] text-neutral-500 truncate font-mono"
              title={task.error || task.subStatus}
            >
              / {task.subStatus || task.error}
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-1.5">
        {mode === "battles" && task.battleOutcome === "needs_review" && task.battleId && onQuickDraft && (
          <button
            type="button"
            disabled={isQuickDrafting}
            onClick={() => onQuickDraft(task.id, task.battleId!)}
            className="h-7 px-2 inline-flex items-center gap-1 text-[9px] font-mono font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-none transition-colors disabled:opacity-50"
            title="Create draft emcee(s) & link to this battle in 1 click"
          >
            {isQuickDrafting ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Plus size={11} />
            )}
            <span>Draft</span>
          </button>
        )}

        {(mode === "battles" || mode === "transcribe") && task.battleId && onOpenBattle && (
          <button
            type="button"
            onClick={() => onOpenBattle(task.battleId!)}
            className="h-7 w-7 flex items-center justify-center border border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white hover:border-neutral-600 rounded-none transition-colors"
            title={
              task.battleName
                ? `Open battle "${task.battleName}" in Battle Sheet`
                : "Open battle in Battle Sheet"
            }
          >
            <ExternalLink size={12} />
          </button>
        )}

        {!(mode === "battles" && task.battleId && onOpenBattle) && (
          <>
            {task.status === "completed" && <CheckSquare className="size-5 text-emerald-500" />}
            {task.status === "error" && <AlertCircle className="size-5 text-neutral-300" />}
            {mode === "chapters" && task.status === "pending" && !task.hasTranscription && (
              <AlertCircle className="size-5 text-neutral-700" />
            )}
          </>
        )}
      </div>
    </div>
  );
}

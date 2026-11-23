"use client";

import { Play, RotateCcw, Square } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { BatchMode, BatchStats } from "./types";

interface BatchFooterBarProps {
  mode: BatchMode;
  stats: BatchStats;
  isProcessing: boolean;
  onStart: () => void;
  onStop: () => void;
  onRetry: () => void;
}

export function BatchFooterBar({
  mode,
  stats,
  isProcessing,
  onStart,
  onStop,
  onRetry,
}: BatchFooterBarProps) {
  const startLabel =
    stats.completed > 0 || stats.failed > 0
      ? "Resume"
      : mode === "battles"
        ? "Auto-Link / Draft"
        : mode === "cleanup"
          ? "Execute Purge"
          : mode === "chapters"
            ? "Magic Chapters"
            : mode === "sync"
              ? "Sync All"
              : stats.total > 0
                ? `Transcribe (${stats.total})`
                : "Start";

  return (
    <div className="p-6 border-t border-neutral-800 bg-black/80 backdrop-blur-xl shrink-0">
      <div className="flex items-center justify-between gap-8">
        <div className="flex-1 min-w-0">
          {stats.total > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-neutral-500">
                <span>Process Status</span>
                <span className="text-neutral-300 tabular-nums">{stats.pct}%</span>
              </div>
              <div className="w-full h-1.5 bg-neutral-900 rounded-none overflow-hidden border border-neutral-800/50">
                <div
                  className={cn(
                    "h-full transition-all duration-300 ease-out",
                    mode === "cleanup" ? "bg-emerald-500" : "bg-white"
                  )}
                  style={{ width: `${stats.pct}%` }}
                />
              </div>

              {mode === "battles" ? (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[9px] font-mono font-bold uppercase tracking-wider">
                  <span className="flex items-center gap-1.5 text-cyan-400">
                    <span className="size-1 bg-cyan-400" /> {stats.linked} LINKED
                  </span>
                  <span className="flex items-center gap-1.5 text-purple-400">
                    <span className="size-1 bg-purple-400" /> {stats.drafts} DRAFT
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-400">
                    <span className="size-1 bg-amber-400" /> {stats.needsReview} REVIEW
                  </span>
                  <span className="flex items-center gap-1.5 text-neutral-500">
                    <span className="size-1 bg-neutral-600" /> {stats.skipped} SKIP
                  </span>
                  {stats.failed > 0 && (
                    <span className="flex items-center gap-1.5 text-red-400">
                      <span className="size-1 bg-red-400" /> {stats.failed} FAIL
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-neutral-500">
                    <span className="size-1 bg-neutral-800" /> {stats.pending} WAIT
                  </span>
                </div>
              ) : (
                <div className="flex gap-4 text-[9px] font-bold uppercase tracking-wider opacity-60">
                  <span className="flex items-center gap-1.5 text-emerald-500">
                    <span className="size-1 bg-emerald-500" /> {stats.completed} DONE
                  </span>
                  <span className="flex items-center gap-1.5 text-neutral-300">
                    <span className="size-1 bg-white" /> {stats.failed} FAIL
                  </span>
                  <span className="flex items-center gap-1.5 text-neutral-500">
                    <span className="size-1 bg-neutral-800" /> {stats.pending} WAIT
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {stats.failed > 0 && !isProcessing && (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center justify-center h-10 px-4 rounded-none bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-white hover:bg-neutral-800 transition-all"
              title="Retry Failed"
            >
              <RotateCcw className="size-4" />
            </button>
          )}

          {!isProcessing && stats.pending > 0 && (
            <button
              type="button"
              onClick={onStart}
              className={cn(
                "flex items-center gap-2.5 h-10 px-6 rounded-none text-[10px] font-black transition-all uppercase tracking-widest",
                mode === "cleanup"
                  ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                  : "bg-white text-black hover:bg-neutral-200"
              )}
            >
              <Play className="size-3 fill-current" />
              {startLabel}
            </button>
          )}

          {isProcessing && (
            <button
              type="button"
              onClick={onStop}
              className="flex items-center gap-2.5 h-10 px-6 rounded-none text-[10px] font-black text-neutral-300 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 transition-all uppercase tracking-widest"
            >
              <Square className="size-3 fill-current" />
              Halt
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

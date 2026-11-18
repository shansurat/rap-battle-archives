"use client";

import { cn } from "@/lib/utils";
import type { BatchMode, BatchSortOption } from "./types";

interface BatchStatusBarProps {
  mode: BatchMode;
  visibleCount: number;
  hiddenNonBattleCount: number;
  isProcessing: boolean;
  onlyBattleTitles: boolean;
  onToggleBattleTitles: (next: boolean) => void;
  battlesSortBy: BatchSortOption;
  onBattlesSortChange: (val: BatchSortOption) => void;
  chapterSortBy: BatchSortOption;
  onChapterSortChange: (val: BatchSortOption) => void;
}

export function BatchStatusBar({
  mode,
  visibleCount,
  hiddenNonBattleCount,
  isProcessing,
  onlyBattleTitles,
  onToggleBattleTitles,
  battlesSortBy,
  onBattlesSortChange,
  chapterSortBy,
  onChapterSortChange,
}: BatchStatusBarProps) {
  return (
    <div className="px-6 py-2 bg-neutral-900/30 border-b border-neutral-800/50 flex flex-wrap justify-between items-center gap-3 shrink-0">
      <p className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
        Targeting <span className="text-neutral-300 font-bold">{visibleCount}</span> items for{" "}
        {mode}
      </p>

      <div className="flex items-center gap-3">
        {mode === "battles" && (
          <>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => onToggleBattleTitles(!onlyBattleTitles)}
              className={cn(
                "px-2 py-1 text-[9px] font-mono uppercase tracking-wider border rounded-none transition-colors disabled:opacity-40",
                onlyBattleTitles
                  ? "bg-purple-500/15 text-purple-300 border-purple-500/40"
                  : "bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-neutral-200"
              )}
              title="Filter out interviews, recaps, and Shorts (< 2 min)"
            >
              {onlyBattleTitles
                ? `Battle Titles Only${hiddenNonBattleCount > 0 ? ` (${hiddenNonBattleCount} hidden)` : ""}`
                : "Showing All Unlinked"}
            </button>

            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                Order:
              </span>
              <select
                className="bg-neutral-900 border border-neutral-800 text-[9px] font-mono font-bold text-neutral-400 py-1 px-2 rounded-none outline-none disabled:opacity-40"
                value={battlesSortBy}
                onChange={(e) => onBattlesSortChange(e.target.value as BatchSortOption)}
                disabled={isProcessing}
              >
                <option value="date_asc">Oldest First (Recommended)</option>
                <option value="date_desc">Newest First</option>
                <option value="views_desc">Most Views</option>
              </select>
            </div>
          </>
        )}

        {mode === "chapters" && (
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
              Sort By:
            </span>
            <select
              className="bg-neutral-900 border border-neutral-800 text-[9px] font-mono font-bold text-neutral-400 py-1 px-2 rounded-none outline-none disabled:opacity-40"
              value={chapterSortBy}
              onChange={(e) => onChapterSortChange(e.target.value as BatchSortOption)}
              disabled={isProcessing}
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="views_desc">Most Views</option>
              <option value="views_asc">Least Views</option>
            </select>
          </div>
        )}

        {mode !== "battles" && mode !== "chapters" && (
          <p className="text-[9px] font-mono text-neutral-400 tabular-nums uppercase">
            Mode: {mode}
          </p>
        )}
      </div>
    </div>
  );
}

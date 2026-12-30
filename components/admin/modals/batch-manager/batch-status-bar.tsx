"use client";

import { cn } from "@/lib/utils";
import type {
  BatchMode,
  BatchSortOption,
  TranscribeSortOption,
  TranscribeLeagueOption,
} from "./types";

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
  transcribeSortBy?: TranscribeSortOption;
  onTranscribeSortChange?: (val: TranscribeSortOption) => void;
  transcribeLeague?: string;
  onTranscribeLeagueChange?: (val: string) => void;
  transcribeSearch?: string;
  onTranscribeSearchChange?: (val: string) => void;
  availableTranscribeLeagues?: TranscribeLeagueOption[];
  transcribePage?: number;
  onTranscribePageChange?: (page: number) => void;
  transcribePageSize?: number | "all";
  onTranscribePageSizeChange?: (size: number | "all") => void;
  transcribeTotalPages?: number;
  totalTranscribeCount?: number;
  filteredTranscribeCount?: number;
  battlesLeague: string;
  onBattlesLeagueChange: (value: string) => void;
  availableBattlesLeagues: TranscribeLeagueOption[];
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
  transcribeSortBy,
  onTranscribeSortChange,
  transcribeLeague,
  onTranscribeLeagueChange,
  transcribeSearch,
  onTranscribeSearchChange,
  availableTranscribeLeagues,
  transcribePage,
  onTranscribePageChange,
  transcribePageSize,
  onTranscribePageSizeChange,
  transcribeTotalPages,
  totalTranscribeCount,
  filteredTranscribeCount,
  availableBattlesLeagues,
  battlesLeague,
  onBattlesLeagueChange,
}: BatchStatusBarProps) {
  return (
    <div className="px-6 py-2 bg-neutral-900/30 border-b border-neutral-800/50 flex flex-wrap justify-between items-center gap-3 shrink-0">
      <p className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
        {mode === "transcribe" && filteredTranscribeCount !== undefined ? (
          <>
            Showing{" "}
            <span className="text-neutral-300 font-bold">{visibleCount}</span>{" "}
            of{" "}
            <span className="text-neutral-300 font-bold">
              {filteredTranscribeCount}
            </span>{" "}
            {transcribeLeague !== "all" || Boolean(transcribeSearch?.trim())
              ? "filtered "
              : ""}
            videos
            {totalTranscribeCount !== undefined &&
              totalTranscribeCount !== filteredTranscribeCount && (
                <span className="text-neutral-600">
                  {" "}
                  ({totalTranscribeCount} total backlog)
                </span>
              )}
          </>
        ) : (
          <>
            Targeting{" "}
            <span className="text-neutral-300 font-bold">{visibleCount}</span>{" "}
            items for {mode}
          </>
        )}
      </p>

      <div className="flex items-center gap-3">
        {mode === "battles" && (
          <>
            {availableBattlesLeagues.length > 0 && (
              <select
                value={battlesLeague}
                disabled={isProcessing}
                onChange={(e) => onBattlesLeagueChange(e.target.value)}
                className="h-7 px-2 bg-black border border-neutral-800 text-[10px] font-mono text-neutral-300 rounded-none disabled:opacity-40"
              >
                <option value="all">All Leagues / Channels</option>
                {availableBattlesLeagues.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.count})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => onToggleBattleTitles(!onlyBattleTitles)}
              className={cn(
                "px-2 py-1 text-[9px] font-mono uppercase tracking-wider border rounded-none transition-colors disabled:opacity-40",
                onlyBattleTitles
                  ? "bg-purple-500/15 text-purple-300 border-purple-500/40"
                  : "bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-neutral-200",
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
                onChange={(e) =>
                  onBattlesSortChange(e.target.value as BatchSortOption)
                }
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
              onChange={(e) =>
                onChapterSortChange(e.target.value as BatchSortOption)
              }
              disabled={isProcessing}
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="views_desc">Most Views</option>
              <option value="views_asc">Least Views</option>
            </select>
          </div>
        )}

        {mode === "transcribe" && (
          <div className="flex flex-wrap items-center gap-3">
            {/* Search by Title / Battle / ID */}
            <input
              type="search"
              value={transcribeSearch || ""}
              onChange={(e) => {
                onTranscribeSearchChange?.(e.target.value);
                onTranscribePageChange?.(1);
              }}
              placeholder="Search title, battle, ID..."
              disabled={isProcessing}
              aria-label="Filter untranscribed videos"
              className="bg-neutral-900 border border-neutral-800 text-[10px] font-mono text-neutral-200 placeholder:text-neutral-600 py-1 px-2 rounded-none outline-none focus:border-neutral-700 w-[160px] sm:w-[190px] disabled:opacity-40"
            />

            {/* Filter by League */}
            {availableTranscribeLeagues &&
              availableTranscribeLeagues.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                    League:
                  </span>
                  <select
                    className="bg-neutral-900 border border-neutral-800 text-[9px] font-mono font-bold text-neutral-300 py-1 px-2 rounded-none outline-none disabled:opacity-40 max-w-[170px] truncate"
                    value={transcribeLeague || "all"}
                    onChange={(e) => {
                      onTranscribeLeagueChange?.(e.target.value);
                      onTranscribePageChange?.(1);
                    }}
                    disabled={isProcessing}
                  >
                    <option value="all">
                      All Leagues ({totalTranscribeCount || 0})
                    </option>
                    {availableTranscribeLeagues.map((lg) => (
                      <option key={lg.id} value={lg.id}>
                        {lg.name} ({lg.count})
                      </option>
                    ))}
                  </select>
                </div>
              )}

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                Sort:
              </span>
              <select
                className="bg-neutral-900 border border-neutral-800 text-[9px] font-mono font-bold text-neutral-300 py-1 px-2 rounded-none outline-none disabled:opacity-40"
                value={transcribeSortBy || "views_desc"}
                onChange={(e) =>
                  onTranscribeSortChange?.(
                    e.target.value as TranscribeSortOption,
                  )
                }
                disabled={isProcessing}
              >
                <option value="views_desc">Most Views (Recommended)</option>
                <option value="views_asc">Least Views</option>
                <option value="date_desc">Newest Upload</option>
                <option value="date_asc">Oldest Upload</option>
                <option value="duration_desc">Longest Duration</option>
                <option value="duration_asc">Shortest Duration</option>
              </select>
            </div>

            {/* Page Size / Number of battles to show right away */}
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                Show:
              </span>
              <select
                className="bg-neutral-900 border border-neutral-800 text-[9px] font-mono font-bold text-neutral-300 py-1 px-2 rounded-none outline-none disabled:opacity-40"
                value={transcribePageSize ?? 25}
                onChange={(e) => {
                  const val =
                    e.target.value === "all" ? "all" : Number(e.target.value);
                  onTranscribePageSizeChange?.(val);
                  onTranscribePageChange?.(1);
                }}
                disabled={isProcessing}
              >
                <option value={10}>10 items</option>
                <option value={25}>25 (Default)</option>
                <option value={50}>50 items</option>
                <option value={100}>100 items</option>
                <option value="all">All</option>
              </select>
            </div>

            {/* Pagination Controls */}
            {transcribeTotalPages !== undefined && transcribeTotalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={
                    !transcribePage || transcribePage <= 1 || isProcessing
                  }
                  onClick={() =>
                    onTranscribePageChange?.(
                      Math.max(1, (transcribePage || 1) - 1),
                    )
                  }
                  className="px-2 py-1 text-[9px] font-mono uppercase tracking-wider bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 disabled:opacity-30 disabled:pointer-events-none rounded-none transition-colors"
                  title="Previous Page"
                >
                  Prev
                </button>
                <span className="text-[9px] font-mono text-neutral-400 px-1 tabular-nums">
                  {transcribePage} / {transcribeTotalPages}
                </span>
                <button
                  type="button"
                  disabled={
                    !transcribePage ||
                    transcribePage >= transcribeTotalPages ||
                    isProcessing
                  }
                  onClick={() =>
                    onTranscribePageChange?.(
                      Math.min(transcribeTotalPages, (transcribePage || 1) + 1),
                    )
                  }
                  className="px-2 py-1 text-[9px] font-mono uppercase tracking-wider bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-700 disabled:opacity-30 disabled:pointer-events-none rounded-none transition-colors"
                  title="Next Page"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}

        {mode !== "battles" && mode !== "chapters" && mode !== "transcribe" && (
          <p className="text-[9px] font-mono text-neutral-400 tabular-nums uppercase">
            Mode: {mode}
          </p>
        )}
      </div>
    </div>
  );
}

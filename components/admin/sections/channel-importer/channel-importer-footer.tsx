"use client";

import React from "react";
import { Square, Play, AlertTriangle } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import type { ImportStats } from "./types";

interface ChannelImporterFooterProps {
  stats: ImportStats;
  remainingSelectedCount: number;
  isImporting: boolean;
  isHalted: boolean;
  onImportSelected: () => void;
  onHalt: () => void;
  onOpenReview: () => void;
}

export function ChannelImporterFooter({
  stats,
  remainingSelectedCount,
  isImporting,
  isHalted,
  onImportSelected,
  onHalt,
  onOpenReview,
}: ChannelImporterFooterProps) {
  const hasProgress = stats.totalQueued > 0 || stats.processed > 0;
  const pct =
    stats.totalQueued > 0
      ? Math.min(100, Math.round((stats.processed / stats.totalQueued) * 100))
      : 0;

  return (
    <div className="shrink-0 border-t border-neutral-800 bg-neutral-950 px-6 py-3.5 space-y-2.5">
      {/* Live progress bar & outcome counters */}
      {hasProgress && (
        <div className="space-y-1.5">
          <div className="h-1 w-full bg-neutral-900 overflow-hidden">
            <div
              className="h-full bg-purple-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
            <div className="flex flex-wrap items-center gap-3">
              {stats.linked > 0 && (
                <span className="text-emerald-400">LINKED: {stats.linked}</span>
              )}
              {stats.createdDraft > 0 && (
                <span className="text-purple-400">DRAFT: {stats.createdDraft}</span>
              )}
              {stats.needsReview > 0 && (
                <span className="text-amber-400">REVIEW: {stats.needsReview}</span>
              )}
              {stats.importedOnly > 0 && (
                <span className="text-emerald-300">IMPORTED: {stats.importedOnly}</span>
              )}
              {stats.skipped > 0 && (
                <span className="text-neutral-400">SKIPPED: {stats.skipped}</span>
              )}
              {stats.failed > 0 && (
                <span className="text-red-400">FAIL: {stats.failed}</span>
              )}
            </div>

            <span className="text-neutral-500">
              {stats.processed}/{stats.totalQueued} ({pct}%)
              {isHalted && !isImporting ? " • HALTED" : ""}
            </span>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[10px] font-mono text-neutral-500">
          {isImporting
            ? "Importing oldest-first in 10-video chunks (paced for DB triggers)..."
            : remainingSelectedCount > 0
              ? `${remainingSelectedCount} video${remainingSelectedCount === 1 ? "" : "s"} selected — processed oldest-first`
              : "Select battles above to run chunked import"}
        </div>

        <div className="flex items-center gap-2">
          {stats.needsReview > 0 && !isImporting && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenReview}
              className="h-8 px-3 border-amber-700/70 bg-amber-950/30 hover:bg-amber-950/60 text-amber-300 hover:text-amber-100 text-[10px] rounded-none uppercase font-bold tracking-wider"
            >
              <AlertTriangle size={11} className="mr-1.5" />
              Review Unmatched ({stats.needsReview})
            </Button>
          )}

          {isImporting ? (
            <Button
              type="button"
              size="sm"
              onClick={onHalt}
              className="h-8 px-4 bg-red-600 hover:bg-red-700 text-white text-[10px] rounded-none uppercase font-bold tracking-wider"
            >
              <Square size={10} className="mr-1.5" />
              Halt Import
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={remainingSelectedCount === 0}
              onClick={onImportSelected}
              className="h-8 px-4 bg-white hover:bg-neutral-200 disabled:bg-neutral-900 text-black disabled:text-neutral-600 text-[10px] rounded-none uppercase font-bold tracking-wider"
            >
              {isHalted && remainingSelectedCount > 0 ? (
                <>
                  <Play size={10} className="mr-1.5" />
                  Resume ({remainingSelectedCount})
                </>
              ) : (
                `Import Selected (${remainingSelectedCount})`
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

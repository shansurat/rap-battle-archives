"use client";

import React from "react";
import Image from "next/image";
import { format } from "date-fns";
import {
  Loader2,
  Calendar,
  Check,
  Eye,
  ExternalLink,
  AlertTriangle,
  Link,
  Sparkles,
} from "@/components/ui/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  formatDuration,
  formatCompactViews,
  type ScannedMissingVideo,
  type RowImportState,
} from "./types";

interface ChannelImporterRowProps {
  video: ScannedMissingVideo;
  rowState?: RowImportState;
  checked: boolean;
  disabled: boolean;
  onToggle: (checked: boolean) => void;
  onImportSingle: () => void;
  onOpenBattle?: (battleId: string) => void;
}

export function ChannelImporterRow({
  video,
  rowState,
  checked,
  disabled,
  onToggle,
  onImportSingle,
  onOpenBattle,
}: ChannelImporterRowProps) {
  const status = rowState?.status ?? "idle";
  const isImporting = status === "importing";
  const isDone =
    status === "imported" ||
    status === "linked" ||
    status === "created_draft" ||
    status === "needs_review" ||
    status === "skipped";

  const durationText = formatDuration(video.durationSeconds);

  return (
    <div className="flex gap-3.5 py-3.5 px-6 hover:bg-neutral-950/80 transition-colors items-center group">
      {/* Checkbox */}
      <div className="flex items-center w-5 justify-center shrink-0">
        {!isDone && !isImporting && (
          <Checkbox
            checked={checked}
            disabled={disabled}
            onCheckedChange={(val) => onToggle(val === true)}
          />
        )}
      </div>

      {/* Thumbnail + Duration badge */}
      <div
        className="relative aspect-video w-24 h-[54px] shrink-0 bg-neutral-950 border border-neutral-800 overflow-hidden cursor-pointer"
        onClick={() => window.open(`https://youtube.com/watch?v=${video.youtubeId}`, "_blank")}
      >
        {video.thumbnailUrl ? (
          <Image
            src={video.thumbnailUrl}
            alt=""
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-neutral-900 text-[9px] font-mono text-neutral-600">
            NO IMG
          </div>
        )}
        {durationText && (
          <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 bg-black/85 text-[9px] font-mono font-bold text-neutral-200 tracking-tight">
            {durationText}
          </span>
        )}
      </div>

      {/* Title & Metadata */}
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <button
          type="button"
          className="text-left text-xs font-bold text-neutral-200 line-clamp-2 hover:text-white transition-colors"
          onClick={() => window.open(`https://youtube.com/watch?v=${video.youtubeId}`, "_blank")}
        >
          {video.title}
        </button>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-neutral-500 font-mono">
          {video.publishedAt && (
            <span className="inline-flex items-center gap-1">
              <Calendar size={10} />
              {format(new Date(video.publishedAt), "MMM d, yyyy")}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Eye size={10} />
            {formatCompactViews(video.viewCount)}
          </span>
          <span className="text-neutral-600">{video.youtubeId}</span>
        </div>

        {/* Unmatched emcee names or error detail */}
        {status === "needs_review" &&
          rowState?.unmatchedNames &&
          rowState.unmatchedNames.length > 0 && (
            <div className="text-[10px] font-mono text-amber-400/90 truncate">
              Unmatched: {rowState.unmatchedNames.join(", ")}
            </div>
          )}
        {status === "failed" && rowState?.error && (
          <div className="text-[10px] font-mono text-red-400 truncate" title={rowState.error}>
            {rowState.error}
          </div>
        )}
      </div>

      {/* Status Pill / Action Button */}
      <div className="flex items-center gap-1.5 shrink-0">
        {rowState?.battleId && onOpenBattle && (
          <button
            type="button"
            onClick={() => onOpenBattle(rowState.battleId!)}
            title="Open Battle in Editor"
            className="h-7 w-7 inline-flex items-center justify-center border border-neutral-800 bg-neutral-950 text-neutral-400 hover:border-neutral-600 hover:text-white rounded-none transition-colors"
          >
            <ExternalLink size={12} />
          </button>
        )}

        {status === "linked" ? (
          <span
            title={rowState?.reason}
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold font-mono uppercase tracking-wider text-emerald-300 bg-emerald-950/30 border border-emerald-800/60 rounded-none"
          >
            <Link size={10} />
            Linked
          </span>
        ) : status === "created_draft" ? (
          <span
            title={rowState?.reason}
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold font-mono uppercase tracking-wider text-purple-300 bg-purple-950/30 border border-purple-800/60 rounded-none"
          >
            <Sparkles size={10} />
            Draft
          </span>
        ) : status === "needs_review" ? (
          <span
            title={rowState?.reason}
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold font-mono uppercase tracking-wider text-amber-300 bg-amber-950/30 border border-amber-700/60 rounded-none"
          >
            <AlertTriangle size={10} />
            Review
          </span>
        ) : status === "imported" ? (
          <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold font-mono uppercase tracking-wider text-emerald-400 bg-emerald-950/20 border border-emerald-900/50 rounded-none">
            <Check size={10} />
            Imported
          </span>
        ) : status === "skipped" ? (
          <span
            title={rowState?.reason}
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold font-mono uppercase tracking-wider text-neutral-400 bg-neutral-900 border border-neutral-800 rounded-none"
          >
            Skipped
          </span>
        ) : status === "importing" ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold font-mono uppercase tracking-wider text-neutral-300 bg-neutral-900 border border-neutral-800 rounded-none">
            <Loader2 size={10} className="animate-spin text-purple-400" />
            Importing
          </span>
        ) : (
          <Button
            size="sm"
            disabled={disabled}
            onClick={onImportSingle}
            className="h-7 px-3 border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-white text-[10px] rounded-none uppercase font-bold tracking-wider"
          >
            {status === "failed" ? "Retry" : "Import"}
          </Button>
        )}
      </div>
    </div>
  );
}

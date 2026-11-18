"use client";

import React from "react";
import {
  Loader2,
  Search,
  Sparkles,
  Square,
  Play,
  RefreshCw,
  X,
  Activity,
} from "@/components/ui/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { ScanProgress } from "./types";

interface ChannelImporterToolbarProps {
  scanProgress: ScanProgress;
  scanError: string | null;
  totalMissingCount: number;
  filteredCount: number;
  autoDiscoverEnabled: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  yearFilter: string;
  onYearFilterChange: (year: string) => void;
  availableYears: string[];
  autoCreateBattles: boolean;
  onToggleAutoCreateBattles: (next: boolean) => void;
  selectableFilteredIds: string[];
  selectedIds: Set<string>;
  onSelectAllFiltered: (checked: boolean) => void;
  isImporting: boolean;
  onStopScan: () => void;
  onContinueScan: () => void;
  onRescanAll: () => void;
}

export function ChannelImporterToolbar({
  scanProgress,
  scanError,
  totalMissingCount,
  filteredCount,
  autoDiscoverEnabled,
  searchQuery,
  onSearchChange,
  yearFilter,
  onYearFilterChange,
  availableYears,
  autoCreateBattles,
  onToggleAutoCreateBattles,
  selectableFilteredIds,
  selectedIds,
  onSelectAllFiltered,
  isImporting,
  onStopScan,
  onContinueScan,
  onRescanAll,
}: ChannelImporterToolbarProps) {
  const allChecked =
    selectableFilteredIds.length > 0 &&
    selectableFilteredIds.every((id) => selectedIds.has(id));
  const someChecked =
    selectableFilteredIds.length > 0 &&
    selectableFilteredIds.some((id) => selectedIds.has(id)) &&
    !allChecked;

  return (
    <div className="shrink-0 border-b border-neutral-800 bg-neutral-950">
      {/* Row 1: Live Scan Status + Ongoing Sync Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-neutral-900">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {scanProgress.isScanning ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-white">
              <Loader2 className="h-3 w-3 animate-spin text-purple-400" />
              Scanning...
            </span>
          ) : scanProgress.isComplete ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              Full Scan Complete
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-400">
              Scan Paused
            </span>
          )}

          <span className="text-[10px] font-mono text-neutral-400">
            {scanProgress.uploadsChecked.toLocaleString()} uploads checked
            {" • "}
            <strong className="text-neutral-200">{totalMissingCount}</strong> missing
            {scanProgress.skippedShorts > 0 && (
              <>
                {" • "}
                <span className="text-neutral-500">
                  {scanProgress.skippedShorts} shorts hidden
                </span>
              </>
            )}
            {scanProgress.backfilledLinks > 0 && (
              <>
                {" • "}
                <span className="text-emerald-400/90">
                  {scanProgress.backfilledLinks} legacy links repaired
                </span>
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            title={
              autoDiscoverEnabled
                ? "New uploads on this channel are automatically captured via WebSub + daily Discovery cron."
                : "Auto-Discover is OFF for this channel. Future uploads must be imported manually unless enabled on the Details tab."
            }
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider border rounded-none",
              autoDiscoverEnabled
                ? "border-emerald-900/60 bg-emerald-950/30 text-emerald-400"
                : "border-neutral-800 bg-neutral-900 text-neutral-500"
            )}
          >
            <Activity size={10} />
            WebSub {autoDiscoverEnabled ? "ON" : "OFF"}
          </span>

          {scanProgress.isScanning ? (
            <button
              type="button"
              onClick={onStopScan}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 hover:text-white rounded-none transition-colors"
            >
              <Square size={9} />
              Stop Scan
            </button>
          ) : (
            <>
              {scanProgress.nextPageToken && (
                <button
                  type="button"
                  onClick={onContinueScan}
                  disabled={isImporting}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border border-purple-700/70 bg-purple-950/30 text-purple-300 hover:bg-purple-950/60 hover:text-white disabled:opacity-40 rounded-none transition-colors"
                >
                  <Play size={9} />
                  Continue Scan
                </button>
              )}
              <button
                type="button"
                onClick={onRescanAll}
                disabled={isImporting}
                title="Rescan entire channel from newest to oldest"
                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider border border-neutral-800 bg-black text-neutral-400 hover:border-neutral-600 hover:text-white disabled:opacity-40 rounded-none transition-colors"
              >
                <RefreshCw size={10} />
                Rescan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Select All + Search + Year Filter + Auto-Battles Toggle */}
      <div className="flex flex-wrap items-center gap-2.5 px-6 py-2.5 bg-black">
        <div className="flex items-center gap-2 pr-2 border-r border-neutral-800">
          <Checkbox
            checked={allChecked ? true : someChecked ? "indeterminate" : false}
            onCheckedChange={(checked) => onSelectAllFiltered(checked === true)}
            disabled={isImporting || selectableFilteredIds.length === 0}
          />
          <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
            Select All ({filteredCount})
          </span>
        </div>

        <div className="relative flex-1 min-w-[180px]">
          <Search
            size={12}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter missing battles..."
            className="w-full h-7 pl-7 pr-7 bg-neutral-950 border border-neutral-800 rounded-none text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-neutral-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
              aria-label="Clear search"
            >
              <X size={11} />
            </button>
          )}
        </div>

        <select
          value={yearFilter}
          onChange={(e) => onYearFilterChange(e.target.value)}
          className="h-7 px-2 bg-neutral-950 border border-neutral-800 rounded-none text-[11px] font-mono text-neutral-300 focus:outline-none focus:border-neutral-600"
        >
          <option value="all">All Years</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={isImporting}
          onClick={() => onToggleAutoCreateBattles(!autoCreateBattles)}
          title="When ON, imported videos immediately link to existing poster battles or auto-create Draft/Review battles (processed oldest-first)."
          className={cn(
            "inline-flex items-center gap-1.5 h-7 px-2.5 text-[10px] font-bold uppercase tracking-wider border rounded-none transition-colors disabled:opacity-50",
            autoCreateBattles
              ? "border-purple-600/70 bg-purple-950/40 text-purple-200 hover:bg-purple-950/70"
              : "border-neutral-800 bg-neutral-950 text-neutral-500 hover:text-neutral-300"
          )}
        >
          <Sparkles size={11} />
          Auto-Battles: {autoCreateBattles ? "ON" : "OFF"}
        </button>
      </div>

      {scanError && (
        <div className="px-6 py-2 bg-red-950/30 border-t border-red-900/50 text-[11px] text-red-300 font-mono">
          Scan Error: {scanError}
        </div>
      )}
    </div>
  );
}

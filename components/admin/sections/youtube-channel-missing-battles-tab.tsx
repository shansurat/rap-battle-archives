"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check, AlertCircle } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { BatchManagerSheet } from "@/components/admin/modals/batch-manager-sheet";
import { useChannelImporter } from "./channel-importer/use-channel-importer";
import { ChannelImporterToolbar } from "./channel-importer/channel-importer-toolbar";
import { ChannelImporterRow } from "./channel-importer/channel-importer-row";
import { ChannelImporterFooter } from "./channel-importer/channel-importer-footer";

interface YoutubeChannelMissingBattlesTabProps {
  dbChannelId: string;
  youtubeChannelId: string;
  autoDiscover?: boolean;
  autoCreateBattles?: boolean;
  onChannelUpdated?: () => void;
}

export default function YoutubeChannelMissingBattlesTab({
  dbChannelId,
  youtubeChannelId,
  autoDiscover = false,
  autoCreateBattles = false,
  onChannelUpdated,
}: YoutubeChannelMissingBattlesTabProps) {
  const router = useRouter();
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  const importer = useChannelImporter({
    dbChannelId,
    youtubeChannelId,
    defaultAutoCreateBattles: autoCreateBattles,
    onChannelUpdated,
  });

  const handleOpenBattle = (battleId: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set("edit-battle", battleId);
    router.push(`${window.location.pathname}?${params.toString()}`, { scroll: false });
  };

  const isInitialLoading =
    importer.scanProgress.isScanning &&
    importer.scanProgress.pagesScanned === 0 &&
    importer.videos.length === 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-black">
      <ChannelImporterToolbar
        scanProgress={importer.scanProgress}
        scanError={importer.scanError}
        totalMissingCount={importer.videos.length}
        filteredCount={importer.filteredVideos.length}
        autoDiscoverEnabled={autoDiscover}
        searchQuery={importer.searchQuery}
        onSearchChange={importer.setSearchQuery}
        yearFilter={importer.yearFilter}
        onYearFilterChange={importer.setYearFilter}
        availableYears={importer.availableYears}
        autoCreateBattles={importer.autoCreateBattles}
        onToggleAutoCreateBattles={importer.setAutoCreateBattles}
        selectableFilteredIds={importer.selectableFilteredIds}
        selectedIds={importer.selectedIds}
        onSelectAllFiltered={importer.selectAllFiltered}
        isImporting={importer.isImporting}
        onStopScan={importer.stopScan}
        onContinueScan={importer.continueScan}
        onRescanAll={importer.rescanAll}
      />

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isInitialLoading ? (
          <div className="flex flex-col items-center justify-center py-24 px-6 text-neutral-400">
            <Loader2 className="h-6 w-6 animate-spin text-purple-500 mb-3" />
            <span className="text-[11px] uppercase tracking-widest font-bold text-neutral-300">
              Scanning channel uploads...
            </span>
            <span className="text-[10px] font-mono text-neutral-500 mt-1">
              Filtering non-battles, Shorts (&lt;2m), and already-imported videos
            </span>
          </div>
        ) : importer.scanError && importer.videos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-6 text-center text-neutral-400">
            <AlertCircle className="h-8 w-8 text-red-500 mb-3" />
            <p className="text-sm font-bold text-neutral-200 mb-1">Failed to scan channel</p>
            <p className="text-xs text-neutral-500 max-w-sm mb-4 font-mono">{importer.scanError}</p>
            <Button
              variant="outline"
              size="sm"
              className="border-neutral-800 rounded-none text-xs text-neutral-300 hover:bg-neutral-900 uppercase tracking-wider font-bold"
              onClick={importer.rescanAll}
            >
              Retry Scan
            </Button>
          </div>
        ) : importer.videos.length === 0 && importer.scanProgress.isComplete ? (
          <div className="flex flex-col items-center justify-center py-24 text-center text-neutral-400 px-6">
            <Check className="h-8 w-8 text-emerald-500 mb-3" />
            <p className="text-sm font-bold text-neutral-200 uppercase tracking-wide">
              All Battle Videos Imported
            </p>
            <p className="text-xs text-neutral-500 mt-1.5 max-w-sm">
              Scanned all {importer.scanProgress.uploadsChecked.toLocaleString()} uploads on this channel — every detected battle is already in your archive.
            </p>
          </div>
        ) : importer.videos.length === 0 && importer.scanProgress.isScanning ? (
          <div className="flex flex-col items-center justify-center py-24 text-center text-neutral-400 px-6">
            <Loader2 className="h-6 w-6 animate-spin text-purple-500 mb-3" />
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-300">
              Checking older pages...
            </p>
            <p className="text-[11px] font-mono text-neutral-500 mt-1">
              {importer.scanProgress.uploadsChecked.toLocaleString()} recent uploads already imported — continuing scan
            </p>
          </div>
        ) : importer.filteredVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center text-neutral-500 px-6">
            <p className="text-xs font-mono uppercase tracking-wider">
              No missing battles match your current filters.
            </p>
            {(importer.searchQuery || importer.yearFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  importer.setSearchQuery("");
                  importer.setYearFilter("all");
                }}
                className="mt-3 px-3 py-1 text-[10px] font-bold uppercase tracking-wider border border-neutral-800 bg-neutral-950 text-neutral-300 hover:text-white rounded-none"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-neutral-900">
            {importer.filteredVideos.map((video) => (
              <ChannelImporterRow
                key={video.youtubeId}
                video={video}
                rowState={importer.rowStates[video.youtubeId]}
                checked={importer.selectedIds.has(video.youtubeId)}
                disabled={importer.isImporting}
                onToggle={(checked) => importer.toggleSelect(video.youtubeId, checked)}
                onImportSingle={() => importer.importSingle(video)}
                onOpenBattle={handleOpenBattle}
              />
            ))}
          </div>
        )}
      </div>

      {/* Sticky Progress & Import Footer */}
      {importer.videos.length > 0 && (
        <ChannelImporterFooter
          stats={importer.importStats}
          remainingSelectedCount={importer.remainingSelectedCount}
          isImporting={importer.isImporting}
          isHalted={importer.isHalted}
          onImportSelected={importer.importSelected}
          onHalt={importer.haltImport}
          onOpenReview={() => setIsReviewOpen(true)}
        />
      )}

      {/* 1-Click Grouped Review Modal for Unmatched Emcees */}
      <BatchManagerSheet
        open={isReviewOpen}
        onOpenChange={setIsReviewOpen}
        initialMode="review"
        onComplete={onChannelUpdated}
      />
    </div>
  );
}

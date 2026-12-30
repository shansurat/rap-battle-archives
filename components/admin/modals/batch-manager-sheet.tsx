"use client";

import { useRouter } from "next/navigation";
import { CheckSquare, Loader2 } from "@/components/ui/icons";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { BatchMode } from "./batch-manager/types";
import { useBatchManager } from "./batch-manager/use-batch-manager";
import { BatchTabsBar } from "./batch-manager/batch-tabs-bar";
import { BatchStatusBar } from "./batch-manager/batch-status-bar";
import { BatchTaskCard } from "./batch-manager/batch-task-card";
import { BatchFooterBar } from "./batch-manager/batch-footer-bar";
import { BatchReviewPanel } from "./batch-manager/batch-review-panel";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: BatchMode;
  onComplete?: () => void;
};

export function BatchManagerSheet({
  open,
  onOpenChange,
  initialMode,
  onComplete,
}: Props) {
  const router = useRouter();
  const bm = useBatchManager({ open, initialMode, onComplete });

  const handleOpenBattle = (battleId: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set("edit-battle", battleId);
    router.push(`${window.location.pathname}?${params.toString()}`, {
      scroll: false,
    });
  };

  const isFilteredEmptyTranscribe =
    bm.mode === "transcribe" &&
    bm.totalTranscribeCount > 0 &&
    bm.visibleTasks.length === 0;

  const emptyHeading = isFilteredEmptyTranscribe
    ? "No Matching Videos"
    : "Everything Optimized";

  const emptyMessage = isFilteredEmptyTranscribe
    ? "No untranscribed videos matched your current search or league filter."
    : bm.mode === "battles"
      ? bm.hiddenNonBattleCount > 0 && bm.onlyBattleTitles
        ? `No unlinked battle titles left (${bm.hiddenNonBattleCount} non-battle/short videos hidden).`
        : "Every video in your archive is already linked to a battle."
      : bm.mode === "transcribe"
        ? "All videos in your archive have been successfully transcribed."
        : bm.mode === "chapters"
          ? "Every video in your archive has a complete chapter timeline."
          : bm.mode === "sync"
            ? "All videos have been successfully synced with YouTube."
            : "No orphaned audio files found. Storage is at 100% efficiency.";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="h-dvh !w-[min(96vw,960px)] !max-w-none gap-0 border-l border-neutral-800 bg-black p-0 text-neutral-100 sm:!max-w-none flex flex-col overflow-hidden"
      >
        <SheetHeader className="border-b border-neutral-800 px-6 py-4 flex flex-row items-center gap-4 shrink-0">
          <div className="flex-1 min-w-0">
            <SheetTitle className="text-neutral-100 mt-0 text-xl font-bold">
              Batch Manager
            </SheetTitle>
          </div>
        </SheetHeader>

        <BatchTabsBar
          mode={bm.mode}
          isProcessing={bm.isProcessing}
          onSelectMode={bm.setMode}
        />

        {bm.mode === "review" ? (
          <BatchReviewPanel
            open={open}
            onResolved={onComplete}
            onOpenBattle={handleOpenBattle}
          />
        ) : (
          <>
            {!bm.isLoading &&
              (bm.tasks.length > 0 || bm.hiddenNonBattleCount > 0) && (
                <BatchStatusBar
                  mode={bm.mode}
                  visibleCount={bm.visibleTasks.length}
                  hiddenNonBattleCount={bm.hiddenNonBattleCount}
                  isProcessing={bm.isProcessing}
                  onlyBattleTitles={bm.onlyBattleTitles}
                  onToggleBattleTitles={bm.setOnlyBattleTitles}
                  battlesSortBy={bm.battlesSortBy}
                  onBattlesSortChange={bm.setBattlesSortBy}
                  chapterSortBy={bm.chapterSortBy}
                  onChapterSortChange={bm.setChapterSortBy}
                  transcribeSortBy={bm.transcribeSortBy}
                  onTranscribeSortChange={bm.setTranscribeSortBy}
                  transcribeLeague={bm.transcribeLeague}
                  onTranscribeLeagueChange={bm.setTranscribeLeague}
                  transcribeSearch={bm.transcribeSearch}
                  onTranscribeSearchChange={bm.setTranscribeSearch}
                  availableTranscribeLeagues={bm.availableTranscribeLeagues}
                  transcribePage={bm.transcribePage}
                  onTranscribePageChange={bm.setTranscribePage}
                  transcribePageSize={bm.transcribePageSize}
                  onTranscribePageSizeChange={bm.setTranscribePageSize}
                  transcribeTotalPages={bm.transcribeTotalPages}
                  totalTranscribeCount={bm.totalTranscribeCount}
                  filteredTranscribeCount={bm.filteredTranscribeCount}
                  battlesLeague={bm.battlesLeague}
                  onBattlesLeagueChange={bm.setBattlesLeague}
                  availableBattlesLeagues={bm.availableBattlesLeagues}
                />
              )}

            <div className="flex-1 overflow-y-auto min-h-0 bg-black">
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {bm.isLoading ? (
                  <div className="col-span-full flex flex-col items-center justify-center gap-4 py-32 text-neutral-500">
                    <Loader2 className="size-8 animate-spin text-neutral-700" />
                    <p className="text-xs uppercase tracking-[0.2em] font-black text-neutral-700">
                      Syncing with Database
                    </p>
                  </div>
                ) : bm.visibleTasks.length === 0 ? (
                  <div className="col-span-full flex flex-col items-center justify-center gap-4 py-32 text-center">
                    <div className="size-16 rounded-none bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-2">
                      <CheckSquare className="size-8 text-emerald-500/50" />
                    </div>
                    <div>
                      <p className="text-lg font-black text-white uppercase tracking-tighter">
                        {emptyHeading}
                      </p>
                      <p className="text-sm text-neutral-500 mt-1 max-w-[320px] mx-auto">
                        {emptyMessage}
                      </p>
                    </div>
                  </div>
                ) : (
                  bm.visibleTasks.map((task) => (
                    <BatchTaskCard
                      key={task.id}
                      task={task}
                      mode={bm.mode}
                      isQuickDrafting={bm.quickDraftingId === task.id}
                      onQuickDraft={bm.handleQuickDraftBattle}
                      onOpenBattle={handleOpenBattle}
                    />
                  ))
                )}
              </div>
            </div>

            <BatchFooterBar
              mode={bm.mode}
              stats={bm.stats}
              isProcessing={bm.isProcessing}
              onStart={bm.runBatch}
              onStop={bm.handleStop}
              onRetry={bm.handleRetry}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

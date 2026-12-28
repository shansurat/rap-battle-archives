"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  ImageIcon,
  Loader2,
  Maximize2,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { PosterUploadStep } from "./poster-generator/poster-upload-step";
import { PosterLightbox } from "./poster-generator/poster-lightbox";
import { useTournamentPosterGenerator } from "./tournament-poster-generator/use-tournament-poster-generator";
import { TournamentPosterDetailsForm } from "./tournament-poster-generator/tournament-poster-details-form";
import { TournamentPosterBattlesToolbar } from "./tournament-poster-generator/tournament-poster-battles-toolbar";
import { TournamentPosterBattleForm } from "./tournament-poster-generator/tournament-poster-battle-form";
import type { PosterTournamentGeneratorModalProps } from "./tournament-poster-generator/types";

export type { PosterTournamentGeneratorModalProps };

export function PosterTournamentGeneratorModal(
  props: PosterTournamentGeneratorModalProps
) {
  const g = useTournamentPosterGenerator(props);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const showTabBar = Boolean(g.posterPreviewUrl) && g.hasAnalyzed;

  const submitLabel =
    g.newBattlesCount === 0 && g.linkedBattlesCount === 0
      ? g.tournamentMode === "link"
        ? "Update Tournament"
        : "Save Tournament"
      : g.linkedBattlesCount === 0
        ? `${g.tournamentMode === "link" ? "Update" : "Save"} Tournament & ${g.newBattlesCount} Battle${g.newBattlesCount === 1 ? "" : "s"}`
        : g.newBattlesCount === 0
          ? `${g.tournamentMode === "link" ? "Update" : "Save"} Tournament & Link ${g.linkedBattlesCount} Battle${g.linkedBattlesCount === 1 ? "" : "s"}`
          : `${g.tournamentMode === "link" ? "Update" : "Save"} Tournament (${g.newBattlesCount} New, ${g.linkedBattlesCount} Linked)`;

  return (
    <>
      <Sheet
        open={props.isOpen}
        onOpenChange={(open) => {
          if (!open) {
            if (isLightboxOpen) return;
            g.handleClose();
          }
        }}
      >
        <SheetContent
          side="right"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="h-dvh border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col sm:!max-w-none !w-[min(96vw,960px)] overflow-hidden"
        >
          {/* Sheet Header with Landscape Bracket Thumbnail */}
          <div className="flex flex-col border-b border-neutral-800 shrink-0 bg-neutral-950">
            <SheetHeader className="px-6 py-3.5 border-none items-center">
              <div className="flex flex-row items-center gap-4 text-left">
                <button
                  type="button"
                  onClick={() => {
                    if (g.posterPreviewUrl) setIsLightboxOpen(true);
                  }}
                  disabled={!g.posterPreviewUrl}
                  className={cn(
                    "group relative w-16 h-10 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0 transition-all focus:outline-hidden",
                    g.posterPreviewUrl
                      ? "cursor-zoom-in hover:border-neutral-400 ring-purple-500/20 hover:ring-2"
                      : "cursor-default opacity-80"
                  )}
                  title={
                    g.posterPreviewUrl
                      ? "Click to inspect full bracket poster"
                      : "No poster uploaded"
                  }
                >
                  {g.posterPreviewUrl ? (
                    <>
                      <Image
                        src={g.posterPreviewUrl}
                        alt="Tournament bracket poster thumbnail"
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-200 pointer-events-none"
                        unoptimized
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-150 pointer-events-none">
                        <Maximize2
                          size={14}
                          className="text-white drop-shadow-md"
                        />
                      </div>
                    </>
                  ) : (
                    <Sparkles className="w-5 h-5 text-amber-400" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-neutral-100 mt-0 truncate text-lg font-bold tracking-tight">
                    {showTabBar && g.tournamentName
                      ? g.tournamentName
                      : "Generate Tournament from Poster"}
                  </SheetTitle>
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest flex items-center gap-1.5">
                    {showTabBar ? (
                      <>
                        <span>{g.matchups.length} Matchups</span>
                        <span>·</span>
                        <span>
                          {g.availableStages.length}{" "}
                          {g.availableStages.length === 1 ? "Round" : "Rounds"}
                        </span>
                        {g.posterPreviewUrl && (
                          <>
                            <span>·</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setIsLightboxOpen(true);
                              }}
                              className="text-neutral-300 hover:text-purple-400 underline cursor-pointer transition-colors font-mono text-[10px] p-0 h-auto inline bg-transparent border-none"
                            >
                              Inspect Bracket
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <span>
                        Upload a tournament bracket poster to extract details,
                        rounds, matchups, and winners
                      </span>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>
          </div>

          {/* 3 Primary Tabs: Poster | Tournament Details | Battles */}
          {showTabBar && (
            <div className="flex border-b border-neutral-800 bg-neutral-950 shrink-0">
              <button
                type="button"
                onClick={() => g.setActiveMainTab("poster")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 py-2.5 text-[11px] font-mono uppercase tracking-wider transition-colors border-b",
                  g.activeMainTab === "poster"
                    ? "border-b-purple-500 bg-neutral-900/40 text-white font-semibold"
                    : "border-b-transparent text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/20"
                )}
              >
                <ImageIcon size={13} />
                <span>Poster</span>
              </button>

              <button
                type="button"
                onClick={() => g.setActiveMainTab("tournament")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 py-2.5 text-[11px] font-mono uppercase tracking-wider transition-colors border-b",
                  g.activeMainTab === "tournament"
                    ? "border-b-purple-500 bg-neutral-900/40 text-white font-semibold"
                    : "border-b-transparent text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/20"
                )}
              >
                <Trophy size={13} />
                <span>Tournament Details</span>
              </button>

              <button
                type="button"
                onClick={() => g.setActiveMainTab("battles")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 py-2.5 text-[11px] font-mono uppercase tracking-wider transition-colors border-b",
                  g.activeMainTab === "battles"
                    ? "border-b-purple-500 bg-neutral-900/40 text-white font-semibold"
                    : "border-b-transparent text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/20"
                )}
              >
                <Swords size={13} />
                <span>Battles</span>
                <span className="rounded-none bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300 font-mono">
                  {g.matchups.length}
                </span>
              </button>
            </div>
          )}

          {/* Main Tab Content */}
          <div className="flex-1 overflow-hidden relative bg-neutral-950">
            {!showTabBar || g.activeMainTab === "poster" ? (
              <PosterUploadStep
                posterPreviewUrl={g.posterPreviewUrl}
                isAnalyzing={g.isAnalyzing}
                onFileSelect={g.handleFileSelect}
                onClearPreview={() => {
                  g.setPosterFile(null);
                  g.setPosterPreviewUrl(null);
                }}
                onAnalyze={g.handleAnalyze}
                onCancel={g.handleClose}
                canReturnToReview={g.hasAnalyzed}
                onReturnToReview={() => g.setActiveMainTab("battles")}
                emptyTitle="Drop Tournament Bracket Poster Here"
                analyzingLabel="Extracting Tournament & Bracket..."
                analyzeButtonLabel="Analyze Bracket with AI"
              />
            ) : g.activeMainTab === "tournament" ? (
              <div className="flex-1 h-full overflow-y-auto">
                <TournamentPosterDetailsForm
                  tournamentMode={g.tournamentMode}
                  onSwitchTournamentMode={g.handleSwitchTournamentMode}
                  existingTournamentId={g.existingTournamentId}
                  onSelectExistingTournament={g.handleSelectExistingTournament}
                  existingTournamentMatches={g.existingTournamentMatches}
                  selectedExistingTournament={g.selectedExistingTournament}
                  replaceTournamentPoster={g.replaceTournamentPoster}
                  setReplaceTournamentPoster={g.setReplaceTournamentPoster}
                  tournamentName={g.tournamentName}
                  setTournamentName={g.setTournamentName}
                  slug={g.slug}
                  setSlug={g.setSlug}
                  setIsCustomSlug={g.setIsCustomSlug}
                  organizationId={g.organizationId}
                  setOrganizationId={g.setOrganizationId}
                  seriesId={g.seriesId}
                  setSeriesId={g.setSeriesId}
                  year={g.year}
                  setYear={g.setYear}
                  tournamentStatus={g.tournamentStatus}
                  setTournamentStatus={g.setTournamentStatus}
                  placements={g.placements}
                  setPlacements={g.setPlacements}
                  onMarkPlacementsManuallyEdited={g.onMarkPlacementsManuallyEdited}
                  onSyncPlacementsFromFinals={g.handleSyncPlacementsFromFinals}
                  posterPreviewUrl={g.posterPreviewUrl}
                  onPosterSelect={g.handleFileSelect}
                  onRemovePoster={() => {
                    g.setPosterFile(null);
                    if (
                      g.posterPreviewUrl &&
                      g.posterPreviewUrl.startsWith("blob:")
                    ) {
                      URL.revokeObjectURL(g.posterPreviewUrl);
                    }
                    g.setPosterPreviewUrl(null);
                  }}
                  posterAlt={g.posterAlt}
                  setPosterAlt={g.setPosterAlt}
                  posterCaption={g.posterCaption}
                  setPosterCaption={g.setPosterCaption}
                  posterCredit={g.posterCredit}
                  setPosterCredit={g.setPosterCredit}
                  posterSourceUrl={g.posterSourceUrl}
                  setPosterSourceUrl={g.setPosterSourceUrl}
                  logoPreviewUrl={g.logoPreviewUrl}
                  onLogoSelect={g.handleLogoSelect}
                  onRemoveLogo={() => {
                    g.setLogoFile(null);
                    if (
                      g.logoPreviewUrl &&
                      g.logoPreviewUrl.startsWith("blob:")
                    ) {
                      URL.revokeObjectURL(g.logoPreviewUrl);
                    }
                    g.setLogoPreviewUrl(null);
                  }}
                  logoAlt={g.logoAlt}
                  setLogoAlt={g.setLogoAlt}
                  logoCaption={g.logoCaption}
                  setLogoCaption={g.setLogoCaption}
                  logoCredit={g.logoCredit}
                  setLogoCredit={g.setLogoCredit}
                  logoSourceUrl={g.logoSourceUrl}
                  setLogoSourceUrl={g.setLogoSourceUrl}
                />
              </div>
            ) : (
              <div className="flex flex-col h-full overflow-hidden">
                <TournamentPosterBattlesToolbar
                  availableStages={g.availableStages}
                  roundFilter={g.roundFilter}
                  matchups={g.matchups}
                  displayedMatchups={g.displayedMatchups}
                  activeBattle={g.activeBattle}
                  currentFilteredIndex={g.currentFilteredIndex}
                  detectedExistingBattlesCount={g.detectedExistingBattlesCount}
                  highConfidenceMatchCount={g.highConfidenceMatchCount}
                  linkedBattlesCount={g.linkedBattlesCount}
                  onFilterRound={g.onFilterRound}
                  onSelectBattle={g.onSelectBattle}
                  onNext={g.onNextBattle}
                  onPrev={g.onPrevBattle}
                  onAddNewBattle={g.handleAddNewBattle}
                  onDeleteBattle={g.handleDeleteBattle}
                  onBulkLinkHighConfidence={g.handleBulkLinkHighConfidence}
                  onBulkCreateAll={g.handleBulkCreateAll}
                />

                <TournamentPosterBattleForm
                  activeBattle={g.activeBattle}
                  activeBattleIndex={g.activeBattleIndex}
                  matchups={g.matchups}
                  setMatchups={g.setMatchups}
                  onFormatChange={g.handleFormatChange}
                  isDrafting={g.isDrafting}
                  onQuickCreateDraft={g.handleQuickCreateDraft}
                  onAddPartner={g.handleAddPartner}
                  onRemoveParticipant={g.handleRemoveParticipant}
                  onAddSide={g.handleAddSide}
                  onRemoveSide={g.handleRemoveSide}
                  onResetRoundFilter={() => g.onFilterRound("all")}
                  onSetActionMode={g.handleSetBattleActionMode}
                  onSelectExistingCandidate={g.handleSelectExistingBattleCandidate}
                  onToggleOverwriteWinner={g.handleToggleOverwriteWinner}
                  onRecheckMatches={g.handleRecheckBattleMatches}
                />
              </div>
            )}
          </div>

          {/* Sticky Bottom Footer */}
          {showTabBar && g.activeMainTab !== "poster" && (
            <div className="px-6 py-3 border-t border-neutral-800 bg-neutral-950 shrink-0 flex items-center justify-between gap-4">
              <div className="text-xs text-neutral-400 font-mono truncate max-w-md flex items-center gap-1.5">
                <strong className="text-white truncate">
                  {g.tournamentName ||
                    g.selectedExistingTournament?.name ||
                    "Untitled"}
                </strong>
                {g.tournamentMode === "link" && (
                  <span className="px-1 py-0.2 text-[9px] uppercase bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 shrink-0">
                    Existing
                  </span>
                )}
                <span>·</span>
                {g.linkedBattlesCount > 0 || g.skippedBattlesCount > 0 ? (
                  <span className="truncate">
                    {g.newBattlesCount} New · {g.linkedBattlesCount} Linked
                    {g.skippedBattlesCount > 0
                      ? ` · ${g.skippedBattlesCount} Skipped`
                      : ""}
                  </span>
                ) : (
                  <span className="truncate">
                    {g.newBattlesCount} Battles · {g.resolvedParticipantsCount}/
                    {g.totalStagedParticipants} Resolved
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={g.handleClose}
                  disabled={g.isSubmitting || g.isAnalyzing}
                  className="rounded-none text-xs text-neutral-400 hover:text-white hover:bg-neutral-800"
                >
                  Cancel
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={g.handleSubmit}
                  disabled={g.isSubmitting || g.isAnalyzing}
                  className="rounded-none bg-white text-black hover:bg-neutral-200 text-xs font-semibold px-5 h-9"
                >
                  {g.isSubmitting ? (
                    <>
                      <Loader2 size={13} className="mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      {submitLabel}
                      <ArrowRight size={13} className="ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <PosterLightbox
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        imageUrl={g.posterPreviewUrl}
        title={g.tournamentName || "Tournament Bracket Poster"}
      />
    </>
  );
}

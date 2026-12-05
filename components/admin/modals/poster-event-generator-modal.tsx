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
import { cn, formatDate } from "@/lib/utils";
import {
  ImageIcon,
  Loader2,
  Sparkles,
  Calendar,
  Swords,
  ArrowRight,
  Maximize2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  StagedParticipant,
  StagedSide,
  StagedMatchup,
  StagedDayEvent,
  PosterEventGeneratorModalProps,
} from "./poster-generator/types";
import { usePosterGenerator } from "./poster-generator/use-poster-generator";
import { PosterUploadStep } from "./poster-generator/poster-upload-step";
import { PosterLightbox } from "./poster-generator/poster-lightbox";
import { PosterEventDetailsForm } from "./poster-generator/poster-event-details-form";
import { PosterDayDetailsForm } from "./poster-generator/poster-day-details-form";
import { PosterBattlesToolbar } from "./poster-generator/poster-battles-toolbar";
import { PosterBattleForm } from "./poster-generator/poster-battle-form";

// Re-export types for backward compatibility across consumers
export type {
  StagedParticipant,
  StagedSide,
  StagedMatchup,
  StagedDayEvent,
  PosterEventGeneratorModalProps,
};

export function PosterEventGeneratorModal(props: PosterEventGeneratorModalProps) {
  const g = usePosterGenerator(props);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  // Progressive Disclosure: Only reveal navigation tabs and review controls once poster has staged matchups
  const showTabBar = Boolean(g.posterPreviewUrl) && g.matchups.length > 0;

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
          onPointerDownOutside={(e) => {
            // Prevent dismissing the poster generator sheet when clicking outside
            e.preventDefault();
          }}
          onInteractOutside={(e) => {
            e.preventDefault();
          }}
          className="h-dvh border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col sm:!max-w-none !w-[min(96vw,960px)] overflow-hidden"
        >
          {/* Sheet Header with Clickable Poster Thumbnail */}
          <div className="flex flex-col border-b border-neutral-800 shrink-0 bg-neutral-950">
            <SheetHeader className="px-6 py-3.5 border-none items-center">
              <div className="flex flex-row items-center gap-4 text-left">
                {/* Clickable Header Poster Thumbnail */}
                <button
                  type="button"
                  onClick={() => {
                    if (g.posterPreviewUrl) {
                      setIsLightboxOpen(true);
                    }
                  }}
                  disabled={!g.posterPreviewUrl}
                  className={cn(
                    "group relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0 transition-all focus:outline-hidden",
                    g.posterPreviewUrl
                      ? "cursor-zoom-in hover:border-neutral-400 ring-purple-500/20 hover:ring-2"
                      : "cursor-default opacity-80"
                  )}
                  title={g.posterPreviewUrl ? "Click to view full poster in Lightbox" : "No poster uploaded"}
                >
                  {g.posterPreviewUrl ? (
                    <>
                      <Image
                        src={g.posterPreviewUrl}
                        alt="Event poster thumbnail"
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-200 pointer-events-none"
                        unoptimized
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-150 pointer-events-none">
                        <Maximize2 size={16} className="text-white drop-shadow-md" />
                      </div>
                    </>
                  ) : (
                    <Sparkles className="w-5 h-5 text-amber-400" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-neutral-100 mt-0 truncate text-lg font-bold tracking-tight">
                    {showTabBar && g.eventName ? g.eventName : "Generate Event from Poster"}
                  </SheetTitle>
                  <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest flex items-center gap-1.5">
                    {showTabBar ? (
                      <>
                        <span>{g.matchups.length} Battles</span>
                        <span>•</span>
                        <span>{g.isSplit ? `${g.days.length} Days` : "Single Day"}</span>
                        {g.posterPreviewUrl && (
                          <>
                            <span>•</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setIsLightboxOpen(true);
                              }}
                              className="text-neutral-300 hover:text-white underline cursor-pointer hover:text-purple-400 transition-colors font-mono text-[10px] p-0 h-auto inline bg-transparent border-none"
                            >
                              Inspect Poster
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <span>Upload an event poster to extract details and battles</span>
                    )}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>
          </div>

          {/* Primary Tabs: Poster vs Event Details vs Battles (Progressive Disclosure: Only shown after analysis) */}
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
                onClick={() => g.setActiveMainTab("event")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 py-2.5 text-[11px] font-mono uppercase tracking-wider transition-colors border-b",
                  g.activeMainTab === "event"
                    ? "border-b-purple-500 bg-neutral-900/40 text-white font-semibold"
                    : "border-b-transparent text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/20"
                )}
              >
                <Calendar size={13} />
                <span>Event Details</span>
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

          {/* Secondary Sub-Tabs under Event Details (Only shown when multi-day / split and active tab is event) */}
          {showTabBar && g.activeMainTab === "event" && g.isSplit && (
            <div className="border-b border-neutral-800 px-6 py-2 bg-neutral-950 shrink-0 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
              {/* Left: Tab Pills + Minimalist '+' Add Day */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
                {/* Parent Event Tab */}
                <button
                  type="button"
                  onClick={() => g.setEventDetailsActiveTab("parent")}
                  className={cn(
                    "h-8 px-2.5 text-[11px] font-mono rounded-none border transition-colors flex items-center gap-1.5 shrink-0",
                    g.eventDetailsActiveTab === "parent"
                      ? "border-purple-500 bg-neutral-900 text-white font-semibold shadow-xs"
                      : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-800"
                  )}
                >
                  <span>Parent Event</span>
                </button>

                {/* Day Tabs */}
                {g.days.map((d, di) => {
                  const dayBattleCount = g.matchups.filter(
                    (m) =>
                      (m.day_label || "").toLowerCase() ===
                      d.day_label.toLowerCase()
                  ).length;
                  const isSelected = g.eventDetailsActiveTab === di;

                  return (
                    <button
                      key={di}
                      type="button"
                      onClick={() => g.setEventDetailsActiveTab(di)}
                      className={cn(
                        "h-8 px-2.5 text-[11px] font-mono rounded-none border transition-colors flex items-center gap-2 shrink-0",
                        isSelected
                          ? "border-purple-500 bg-neutral-900 text-white font-semibold shadow-xs"
                          : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-800"
                      )}
                    >
                      <span>{d.day_label || `Day ${di + 1}`}</span>
                      {d.date && (
                        <span className="text-[10px] text-neutral-500 font-sans">
                          ({formatDate(d.date)})
                        </span>
                      )}
                      <span className="text-[9px] px-1.5 py-0.5 bg-neutral-800 text-neutral-300 font-mono">
                        {dayBattleCount}
                      </span>
                    </button>
                  );
                })}

                {/* Minimalist Add Day Button (Square '+', No Text) */}
                <button
                  type="button"
                  onClick={g.handleAddDay}
                  className="h-8 w-8 flex items-center justify-center border border-neutral-800 bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-white rounded-none shrink-0 transition-colors"
                  title="Add another day"
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Right: Actions */}
              <div className="flex items-center gap-2 shrink-0">
                {g.eventDetailsActiveTab !== "parent" && g.days.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      g.handleRemoveDay(g.eventDetailsActiveTab as number)
                    }
                    className="h-8 w-8 rounded-none border border-red-900/40 bg-red-950/10 text-red-400 hover:bg-red-900/30 hover:text-red-200 hover:border-red-700 transition-colors flex items-center justify-center shrink-0"
                    title="Remove this day"
                  >
                    <Trash2 size={13} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={g.handleConvertToSingleDay}
                  className="h-8 px-2.5 rounded-none border border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-colors text-[11px] font-mono shrink-0"
                  title="Revert all days to single parent event"
                >
                  <span>Convert to Single Day</span>
                </button>
              </div>
            </div>
          )}

          {/* Main Tab Content Area */}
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
                canReturnToReview={g.matchups.length > 0}
                onReturnToReview={() => g.setActiveMainTab("battles")}
              />
            ) : g.activeMainTab === "event" ? (
              <div className="flex-1 h-full overflow-y-auto">
                {g.eventDetailsActiveTab === "parent" ? (
                  <PosterEventDetailsForm
                    eventMode={g.eventMode}
                    onSwitchEventMode={g.handleSwitchEventMode}
                    existingEventId={g.existingEventId}
                    onSelectExistingEvent={g.handleSelectExistingEvent}
                    existingEventMatches={g.existingEventMatches}
                    selectedExistingEvent={g.selectedExistingEvent}
                    replaceEventPoster={g.replaceEventPoster}
                    setReplaceEventPoster={g.setReplaceEventPoster}
                    eventName={g.eventName}
                    setEventName={g.setEventName}
                    organizers={g.organizers}
                    setOrganizers={g.setOrganizers}
                    seriesId={g.seriesId}
                    setSeriesId={g.setSeriesId}
                    parentEventId={g.parentEventId}
                    setParentEventId={g.setParentEventId}
                    singleDate={g.singleDate}
                    setSingleDate={g.setSingleDate}
                    year={g.year}
                    setYear={g.setYear}
                    venueName={g.venueName}
                    setVenueName={g.setVenueName}
                    address={g.address}
                    setAddress={g.setAddress}
                    city={g.city}
                    setCity={g.setCity}
                    country={g.country}
                    setCountry={g.setCountry}
                    googleMapsUrl={g.googleMapsUrl}
                    setGoogleMapsUrl={g.setGoogleMapsUrl}
                    description={g.description}
                    setDescription={g.setDescription}
                    logoPreviewUrl={g.logoPreviewUrl}
                    onLogoSelect={g.handleLogoSelect}
                    onRemoveLogo={() => {
                      g.setLogoFile(null);
                      if (g.logoPreviewUrl && g.logoPreviewUrl.startsWith("blob:")) {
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
                    posterPreviewUrl={g.posterPreviewUrl}
                    onPosterSelect={g.handleFileSelect}
                    onRemovePoster={() => {
                      g.setPosterFile(null);
                      if (g.posterPreviewUrl && g.posterPreviewUrl.startsWith("blob:")) {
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
                    slug={g.slug}
                    setSlug={g.setSlug}
                    setIsCustomSlug={g.setIsCustomSlug}
                    eventStatus={g.eventStatus}
                    setEventStatus={g.setEventStatus}
                    isSplit={g.isSplit}
                    daysCount={g.days.length}
                    onSplitIntoMultiDay={g.handleSplitIntoMultiDay}
                    onConvertToSingleDay={g.handleConvertToSingleDay}
                  />
                ) : (
                  <PosterDayDetailsForm
                    dayIndex={Number(g.eventDetailsActiveTab)}
                    days={g.days}
                    setDays={g.setDays}
                    eventName={g.eventName}
                    parentSlug={g.slug}
                    parentOrgId={g.organizationId}
                    parentOrganizers={g.organizers}
                    parentSeriesId={g.seriesId}
                    parentYear={g.year}
                    parentVenueName={g.venueName}
                    parentAddress={g.address}
                    parentCity={g.city}
                    parentCountry={g.country}
                    parentGoogleMapsUrl={g.googleMapsUrl}
                    parentDescription={g.description}
                    parentLogoPreviewUrl={g.logoPreviewUrl}
                    parentPosterPreviewUrl={g.posterPreviewUrl}
                    parentStatus={g.eventStatus}
                    matchups={g.matchups}
                    onRemoveDay={g.handleRemoveDay}
                    onViewInFightCard={(dayLabel) => {
                      g.setBattlesDayFilter(dayLabel);
                      g.setActiveMainTab("battles");
                    }}
                    setParentYear={g.setYear}
                  />
                )}
              </div>
            ) : (
              <div className="flex flex-col h-full overflow-hidden">
                <PosterBattlesToolbar
                  isSplit={g.isSplit}
                  days={g.days}
                  matchups={g.matchups}
                  displayedMatchups={g.displayedMatchups}
                  activeBattle={g.activeBattle}
                  currentFilteredIndex={g.currentFilteredIndex}
                  battlesDayFilter={g.battlesDayFilter}
                  detectedExistingBattlesCount={g.detectedExistingBattlesCount}
                  highConfidenceMatchCount={g.highConfidenceMatchCount}
                  linkedBattlesCount={g.linkedBattlesCount}
                  onFilterDay={g.onFilterDay}
                  onSelectBattle={g.onSelectBattle}
                  onNext={g.onNextBattle}
                  onPrev={g.onPrevBattle}
                  onAddNewBattle={g.handleAddNewBattle}
                  onDeleteBattle={g.handleDeleteBattle}
                  onBulkLinkHighConfidence={g.handleBulkLinkHighConfidence}
                  onBulkCreateAll={g.handleBulkCreateAll}
                />

                <PosterBattleForm
                  activeBattle={g.activeBattle}
                  activeBattleIndex={g.activeBattleIndex}
                  matchups={g.matchups}
                  setMatchups={g.setMatchups}
                  eventName={g.eventName}
                  eventYear={g.year}
                  eventSlug={g.slug}
                  eventPosterCredit={g.posterCredit}
                  eventPosterSourceUrl={g.posterSourceUrl}
                  isSplit={g.isSplit}
                  days={g.days}
                  singleDate={g.singleDate}
                  onFormatChange={g.handleFormatChange}
                  isDrafting={g.isDrafting}
                  onQuickCreateDraft={g.handleQuickCreateDraft}
                  onAddPartner={g.handleAddPartner}
                  onRemoveParticipant={g.handleRemoveParticipant}
                  onAddSide={g.handleAddSide}
                  onRemoveSide={g.handleRemoveSide}
                  onResetDayFilter={() => g.setBattlesDayFilter("all")}
                  onSetActionMode={g.handleSetBattleActionMode}
                  onSelectExistingCandidate={g.handleSelectExistingBattleCandidate}
                  onToggleReassignEvent={g.handleToggleBattleReassignEvent}
                  onRecheckMatches={g.handleRecheckBattleMatches}
                />
              </div>
            )}
          </div>

          {/* Modal Sticky Footer (Only shown after analysis and when not in Poster tab, since PosterUploadStep has its own bottom toolbar) */}
          {showTabBar && g.activeMainTab !== "poster" && (
            <div className="px-6 py-3 border-t border-neutral-800 bg-neutral-950 shrink-0 flex items-center justify-between gap-4">
              <div className="text-xs text-neutral-400 font-mono truncate max-w-md flex items-center gap-1.5">
                <strong className="text-white truncate">
                  {g.eventName || g.selectedExistingEvent?.event_name || "Untitled"}
                </strong>
                {g.eventMode === "link" && (
                  <span className="px-1 py-0.2 text-[9px] uppercase bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 shrink-0">
                    Existing
                  </span>
                )}
                <span>•</span>
                {g.linkedBattlesCount > 0 || g.skippedBattlesCount > 0 ? (
                  <span className="truncate">
                    {g.newBattlesCount} New • {g.linkedBattlesCount} Linked
                    {g.skippedBattlesCount > 0 ? ` • ${g.skippedBattlesCount} Skipped` : ""}
                  </span>
                ) : (
                  <span className="truncate">
                    {g.newBattlesCount} Battles • {g.resolvedParticipantsCount}/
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
                      {g.newBattlesCount === 0 && g.linkedBattlesCount === 0
                        ? g.eventMode === "link"
                          ? "Attach Poster to Event"
                          : "Save Event"
                        : g.linkedBattlesCount === 0
                          ? `${g.eventMode === "link" ? "Update" : "Save"} Event & ${g.newBattlesCount} Battle${g.newBattlesCount === 1 ? "" : "s"}`
                          : g.newBattlesCount === 0
                            ? `${g.eventMode === "link" ? "Update" : "Save"} Event & Link ${g.linkedBattlesCount} Battle${g.linkedBattlesCount === 1 ? "" : "s"}`
                            : `${g.eventMode === "link" ? "Update" : "Save"} Event (${g.newBattlesCount} New, ${g.linkedBattlesCount} Linked)`}
                      <ArrowRight size={13} className="ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Full-Featured Poster Inspection Lightbox (Rendered outside Sheet for reliable portal display) */}
      <PosterLightbox
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        imageUrl={g.posterPreviewUrl}
        title={g.eventName || "Event Poster"}
      />
    </>
  );
}

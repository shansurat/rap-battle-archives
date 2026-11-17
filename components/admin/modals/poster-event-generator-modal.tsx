"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Swords,
  ArrowRight,
  PanelLeft,
  Plus,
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
import { PosterSidebarViewer } from "./poster-generator/poster-sidebar-viewer";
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

  return (
    <Sheet open={props.isOpen} onOpenChange={(open) => !open && g.handleClose()}>
      <SheetContent
        side="right"
        className={cn(
          "h-dvh border-l border-neutral-800 bg-black p-0 text-neutral-100 gap-0 flex flex-col sm:!max-w-none overflow-hidden transition-[width] duration-200",
          g.showPosterSidebar ? "!w-[min(98vw,1240px)]" : "!w-[min(96vw,960px)]"
        )}
      >
        {/* Tier 1: Fixed SheetHeader with Themed Poster Sidebar Toggle */}
        <div className="flex flex-col border-b border-neutral-800 shrink-0 bg-neutral-950">
          <SheetHeader
            className="px-6 py-3.5 border-none items-center"
            right={
              <div className="flex items-center gap-2">
                {g.step === "review" && (
                  <>
                    {/* Accuracy Badge */}
                    <span
                      className={`text-xs font-mono px-2.5 py-1 rounded-none border flex items-center gap-1.5 ${
                        g.resolvedParticipantsCount === g.totalStagedParticipants
                          ? "border-green-800/60 bg-green-950/30 text-green-400"
                          : "border-amber-800/60 bg-amber-950/30 text-amber-400"
                      }`}
                    >
                      {g.resolvedParticipantsCount === g.totalStagedParticipants ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <AlertCircle size={12} />
                      )}
                      <span>
                        {g.resolvedParticipantsCount}/{g.totalStagedParticipants} Resolved
                      </span>
                    </span>

                    {/* Themed Poster Sidebar Toggle */}
                    <button
                      type="button"
                      onClick={() => g.setShowPosterSidebar((prev) => !prev)}
                      className={`rounded-none h-9 w-9 flex items-center justify-center transition-all shrink-0 ${
                        g.showPosterSidebar
                          ? "opacity-100 bg-neutral-800 text-white"
                          : "opacity-40 hover:opacity-100 hover:bg-neutral-800 text-neutral-400 hover:text-white"
                      }`}
                      title={g.showPosterSidebar ? "Collapse Poster Dock" : "Expand Poster Dock"}
                    >
                      <PanelLeft size={18} />
                    </button>
                  </>
                )}
              </div>
            }
          >
            <div className="flex flex-row items-center gap-4 text-left">
              <div className="relative w-12 h-12 rounded-none overflow-hidden bg-neutral-900 border border-neutral-700 flex items-center justify-center shrink-0">
                {g.posterPreviewUrl ? (
                  <Image
                    src={g.posterPreviewUrl}
                    alt="Event poster thumbnail"
                    fill
                    className="object-cover"
                  />
                ) : (
                  <Sparkles className="w-5 h-5 text-amber-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-neutral-100 mt-0 truncate text-lg font-bold tracking-tight">
                  {g.eventName || "Generate Event from Poster"}
                </SheetTitle>
                <SheetDescription className="text-neutral-400 truncate text-[10px] font-mono tracking-widest">
                  Gemini 2.5 Flash • {g.matchups.length} Battles Staged •{" "}
                  {g.isSplit ? `Split (${g.days.length} Days)` : "Single Day"}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
        </div>

        {/* Sheet Body: Split into Left Collapsible Poster Dock and Right Main Tabbed Area */}
        <div className="flex-1 overflow-hidden relative">
          {g.step === "upload" ? (
            /* STEP 1: Upload View */
            <PosterUploadStep
              posterPreviewUrl={g.posterPreviewUrl}
              isAnalyzing={g.isAnalyzing}
              onFileSelect={g.handleFileSelect}
              onClearPreview={() => {
                g.setPosterFile(null);
                g.setPosterPreviewUrl(null);
              }}
              onAnalyze={g.handleAnalyze}
            />
          ) : (
            /* STEP 2: Review & Edit */
            <div className="h-full flex divide-x divide-neutral-800">
              {/* Poster Sidebar */}
              {g.showPosterSidebar && (
                <PosterSidebarViewer
                  previewUrl={g.posterPreviewUrl}
                  zoomLevel={g.zoomLevel}
                  setZoomLevel={g.setZoomLevel}
                  onFileSelect={g.handleFileSelect}
                />
              )}

              {/* Main Workspace Area */}
              <div className="flex-1 flex flex-col min-w-0 bg-neutral-950 overflow-hidden">
                {/* Primary Tabs: Event Details vs Battles */}
                <div className="flex border-b border-neutral-800 bg-neutral-950 shrink-0">
                  <button
                    type="button"
                    onClick={() => g.setActiveMainTab("event")}
                    className={`flex flex-1 items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                      g.activeMainTab === "event"
                        ? "border-b-purple-500 bg-neutral-900/50 text-white font-semibold"
                        : "border-b-transparent text-neutral-400 hover:text-white hover:bg-neutral-900/30"
                    }`}
                  >
                    <Calendar size={14} />
                    <span>Event Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => g.setActiveMainTab("battles")}
                    className={`flex flex-1 items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                      g.activeMainTab === "battles"
                        ? "border-b-purple-500 bg-neutral-900/50 text-white font-semibold"
                        : "border-b-transparent text-neutral-400 hover:text-white hover:bg-neutral-900/30"
                    }`}
                  >
                    <Swords size={14} />
                    <span>Battles</span>
                    <span className="rounded-none bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300 font-mono">
                      {g.matchups.length}
                    </span>
                  </button>
                </div>

                {/* Secondary Sub-Tabs under Event Details (Only shown when multi-day / split) */}
                {g.activeMainTab === "event" && g.isSplit && (
                  <div className="flex items-center justify-between border-b border-neutral-800 bg-neutral-950/70 shrink-0 px-4 py-1">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                      {/* Parent Event Tab */}
                      <button
                        type="button"
                        onClick={() => g.setEventDetailsActiveTab("parent")}
                        className={`px-3 py-1.5 text-xs font-mono rounded-none border transition-colors flex items-center gap-1.5 ${
                          g.eventDetailsActiveTab === "parent"
                            ? "border-purple-500 bg-neutral-900 text-white font-semibold shadow-xs"
                            : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-800"
                        }`}
                      >
                        <span>Parent Event</span>
                      </button>

                      {/* Day Tabs */}
                      {g.days.map((d, di) => {
                        const dayBattleCount = g.matchups.filter(
                          (m) => (m.day_label || "").toLowerCase() === d.day_label.toLowerCase()
                        ).length;

                        return (
                          <button
                            key={di}
                            type="button"
                            onClick={() => g.setEventDetailsActiveTab(di)}
                            className={`px-3 py-1.5 text-xs font-mono rounded-none border transition-colors flex items-center gap-2 ${
                              g.eventDetailsActiveTab === di
                                ? "border-purple-500 bg-neutral-900 text-white font-semibold shadow-xs"
                                : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-800"
                            }`}
                          >
                            <span>{d.day_label || `Day ${di + 1}`}</span>
                            {d.date && (
                              <span className="text-[10px] text-neutral-500 font-sans">
                                ({d.date})
                              </span>
                            )}
                            <span className="text-[9px] px-1.5 py-0.2 bg-neutral-800 text-neutral-300 font-mono">
                              {dayBattleCount}
                            </span>
                          </button>
                        );
                      })}

                      {/* Add Day Button */}
                      <button
                        type="button"
                        onClick={g.handleAddDay}
                        className="text-xs text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center gap-1 px-2.5 py-1.5 border border-dashed border-neutral-700 rounded-none transition-colors font-mono shrink-0 ml-1"
                        title="Add another day"
                      >
                        <Plus size={11} />
                        <span>Add Day</span>
                      </button>
                    </div>

                    {/* Quick convert back to single day button */}
                    <button
                      type="button"
                      onClick={g.handleConvertToSingleDay}
                      className="text-[10px] text-neutral-500 hover:text-neutral-300 font-mono hover:underline shrink-0 px-2 py-1"
                      title="Revert all days to single parent event"
                    >
                      Convert to Single Day
                    </button>
                  </div>
                )}

                {/* Tab Content Area */}
                <div className="flex-1 overflow-y-auto">
                  {g.activeMainTab === "event" ? (
                    g.eventDetailsActiveTab === "parent" ? (
                      <PosterEventDetailsForm
                        eventName={g.eventName}
                        setEventName={g.setEventName}
                        organizationId={g.organizationId}
                        setOrganizationId={g.setOrganizationId}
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
                    )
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
                        onFilterDay={g.onFilterDay}
                        onSelectBattle={g.onSelectBattle}
                        onNext={g.onNextBattle}
                        onPrev={g.onPrevBattle}
                        onAddNewBattle={g.handleAddNewBattle}
                        onDeleteBattle={g.handleDeleteBattle}
                      />

                      <PosterBattleForm
                        activeBattle={g.activeBattle}
                        activeBattleIndex={g.activeBattleIndex}
                        matchups={g.matchups}
                        setMatchups={g.setMatchups}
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
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal/Sheet Sticky Footer */}
        <div className="px-6 py-3 border-t border-neutral-800 bg-neutral-950 shrink-0 flex items-center justify-between">
          <div className="text-xs text-neutral-400 font-mono truncate max-w-md">
            {g.step === "review" ? (
              <span>
                Event: <strong className="text-white">{g.eventName || "Untitled"}</strong> •{" "}
                {g.matchups.length} Battles • {g.resolvedParticipantsCount}/
                {g.totalStagedParticipants} Resolved
              </span>
            ) : (
              <span>Upload high-resolution event poster to extract battles</span>
            )}
          </div>

          <div className="flex items-center gap-3">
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

            {g.step === "review" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => g.setStep("upload")}
                  disabled={g.isSubmitting}
                  className="rounded-none border-neutral-700 text-xs hover:bg-neutral-800 hover:text-white transition-colors"
                >
                  Back to Upload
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
                      Saving Event & Battles...
                    </>
                  ) : (
                    <>
                      Save Event & {g.matchups.length} Battles
                      <ArrowRight size={13} className="ml-2" />
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

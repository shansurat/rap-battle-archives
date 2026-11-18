"use client";

import {
  AlertTriangle,
  Ban,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  RotateCcw,
  Swords,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import DivisionDropdown from "@/components/admin/fields/division-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { SlugField } from "@/components/admin/fields/slug-field";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { cn, formatDate } from "@/lib/utils";
import { PosterBattleParticipants } from "./poster-battle-participants";
import { PosterBattlePosters } from "./poster-battle-posters";
import {
  BattleActionMode,
  ExistingBattleCandidate,
  StagedMatchup,
  TOURNAMENT_STAGE_PRESETS,
  getStagedBattleTitle,
  slugify,
} from "./types";

interface PosterBattleFormProps {
  activeBattle: StagedMatchup | null;
  activeBattleIndex: number;
  matchups: StagedMatchup[];
  setMatchups: React.Dispatch<React.SetStateAction<StagedMatchup[]>>;
  eventName?: string;
  eventYear?: number | "";
  eventSlug?: string;
  eventPosterCredit?: string;
  eventPosterSourceUrl?: string;
  isSplit: boolean;
  days: Array<{ day_label: string; date: string }>;
  singleDate: string;
  onFormatChange: (matchupId: string, newFormat: string) => void;
  isDrafting: string | null;
  onQuickCreateDraft: (
    matchupId: string,
    sideIndex: number,
    participantIndex: number,
    rawName: string
  ) => void;
  onAddPartner: (matchupId: string, sideIndex: number) => void;
  onRemoveParticipant: (
    matchupId: string,
    sideIndex: number,
    participantIndex: number
  ) => void;
  onAddSide: (matchupId: string) => void;
  onRemoveSide: (matchupId: string, sideIndex: number) => void;
  onResetDayFilter: () => void;
  onSetActionMode: (battleId: string, mode: BattleActionMode) => void;
  onSelectExistingCandidate: (battleId: string, candidateId: string) => void;
  onToggleReassignEvent: (battleId: string, reassign: boolean) => void;
  onRecheckMatches: (battleId: string, updatedBattle?: StagedMatchup) => void;
}

function getMatchReasonLabel(reason: ExistingBattleCandidate["match_reason"]): string {
  switch (reason) {
    case "same_event":
      return "Same Event Match";
    case "unassigned_event":
      return "Unassigned Event Match";
    case "same_year_lineup":
      return "Same Year Lineup";
    case "rematch_lineup":
      return "Previous Matchup (Rematch?)";
    case "slug_match":
      return "Slug Match";
  }
}

export function PosterBattleForm({
  activeBattle,
  activeBattleIndex,
  matchups,
  setMatchups,
  eventName,
  eventYear,
  eventSlug,
  eventPosterCredit,
  eventPosterSourceUrl,
  isSplit,
  days,
  singleDate,
  onFormatChange,
  isDrafting,
  onQuickCreateDraft,
  onAddPartner,
  onRemoveParticipant,
  onAddSide,
  onRemoveSide,
  onResetDayFilter,
  onSetActionMode,
  onSelectExistingCandidate,
  onToggleReassignEvent,
  onRecheckMatches,
}: PosterBattleFormProps) {
  if (!activeBattle) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500 space-y-3">
        <Swords size={32} className="opacity-40" />
        <p className="text-sm">No battles found for selected day filter.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetDayFilter}
          className="rounded-none border-neutral-700 text-xs"
        >
          View All Battles ({matchups.length})
        </Button>
      </div>
    );
  }

  const battleTitle =
    activeBattle.name?.trim() || getStagedBattleTitle(activeBattle) || "Add New Battle";
  const battleInitial =
    battleTitle.replace(/^(Special Match: |Battle: )/i, "").charAt(0).toUpperCase() || "B";

  const candidates = activeBattle.existing_candidates || [];
  const hasCandidates = candidates.length > 0;
  const actionMode: BattleActionMode = activeBattle.action_mode || "create";
  const selectedCandidate =
    candidates.find((c) => c.id === activeBattle.existing_battle_id) || candidates[0] || null;

  const isAssignedToDifferentEvent = Boolean(
    selectedCandidate?.event_id && selectedCandidate.match_reason !== "same_event"
  );

  const suggestedRematchSuffix = eventYear
    ? String(eventYear)
    : eventSlug
      ? slugify(eventSlug)
      : "";

  const handleApplyRematchSlug = () => {
    const base = slugify(activeBattle.name || getStagedBattleTitle(activeBattle));
    if (!base) return;
    const suffix = suggestedRematchSuffix || "rematch";
    const updated = [...matchups];
    updated[activeBattleIndex].slug = `${base}-${suffix}`;
    setMatchups(updated);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full px-6 py-6 space-y-8">
        {/* Battle Sheet Header Banner */}
        <div className="flex items-center justify-between gap-4 pb-6 border-b border-neutral-800">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-none bg-neutral-900 border border-neutral-700 flex items-center justify-center font-bold text-white text-lg shrink-0">
              {battleInitial}
            </div>
            <div className="min-w-0 flex-1">
              <h1
                className={cn(
                  "text-neutral-100 truncate text-xl font-bold tracking-tight",
                  actionMode === "skip" && "line-through text-neutral-500"
                )}
              >
                {battleTitle}
              </h1>
              <p className="text-neutral-400 truncate text-[10px] font-mono tracking-widest uppercase mt-0.5">
                Battle #{activeBattleIndex + 1} of {matchups.length}
                {activeBattle.day_label ? ` • ${activeBattle.day_label}` : ""}
                {actionMode === "link" ? " • LINKED TO EXISTING" : ""}
                {actionMode === "skip" ? " • SKIPPED" : ""}
              </p>
            </div>
          </div>

          {!hasCandidates && actionMode === "create" && (
            <button
              type="button"
              onClick={() => onSetActionMode(activeBattle.id, "skip")}
              className="h-7 px-2.5 text-[10px] font-mono uppercase tracking-wider border border-neutral-800 bg-neutral-900/60 text-neutral-500 hover:text-neutral-200 hover:border-neutral-700 rounded-none transition-colors shrink-0"
              title="Skip this battle on save"
            >
              Skip
            </button>
          )}
        </div>

        {/* Existing Battle Reconciliation Panel (Only shown when matches exist or mode != create) */}
        {(hasCandidates || actionMode !== "create") && (
          <div
            className={cn(
              "border rounded-none p-4 space-y-3 transition-colors",
              actionMode === "link"
                ? "border-cyan-500/35 bg-cyan-950/15"
                : actionMode === "skip"
                  ? "border-neutral-800 bg-neutral-900/40"
                  : "border-amber-500/30 bg-amber-950/10"
            )}
          >
            {/* Panel Header + Segmented Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {actionMode === "link" ? (
                  <Link2 size={14} className="text-cyan-400 shrink-0" />
                ) : actionMode === "skip" ? (
                  <Ban size={14} className="text-neutral-500 shrink-0" />
                ) : (
                  <AlertTriangle size={14} className="text-amber-400 shrink-0" />
                )}
                <span
                  className={cn(
                    "text-[10px] font-mono uppercase tracking-widest font-bold",
                    actionMode === "link"
                      ? "text-cyan-300"
                      : actionMode === "skip"
                        ? "text-neutral-400"
                        : "text-amber-300"
                  )}
                >
                  {actionMode === "link"
                    ? "Linked to Existing Battle"
                    : actionMode === "skip"
                      ? "Battle Skipped"
                      : selectedCandidate
                        ? getMatchReasonLabel(selectedCandidate.match_reason)
                        : "Existing Match Detected"}
                </span>
              </div>

              <div className="flex items-center border border-neutral-800 bg-black p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSetActionMode(activeBattle.id, "create")}
                  className={cn(
                    "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                    actionMode === "create"
                      ? "bg-neutral-800 text-white font-semibold"
                      : "text-neutral-500 hover:text-neutral-300"
                  )}
                >
                  Create New
                </button>
                {hasCandidates && (
                  <button
                    type="button"
                    onClick={() => onSetActionMode(activeBattle.id, "link")}
                    className={cn(
                      "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                      actionMode === "link"
                        ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                        : "text-neutral-500 hover:text-neutral-300"
                    )}
                  >
                    Link Existing
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSetActionMode(activeBattle.id, "skip")}
                  className={cn(
                    "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                    actionMode === "skip"
                      ? "bg-neutral-800 text-neutral-300 font-semibold"
                      : "text-neutral-500 hover:text-neutral-300"
                  )}
                >
                  Skip
                </button>
              </div>
            </div>

            {/* Mode 1: LINK EXISTING */}
            {actionMode === "link" && selectedCandidate && (
              <div className="space-y-3 pt-1">
                {candidates.length > 1 && (
                  <div className="space-y-1">
                    <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                      Choose Existing Record ({candidates.length} matches)
                    </Label>
                    <Select
                      value={selectedCandidate.id}
                      onValueChange={(val) => onSelectExistingCandidate(activeBattle.id, val)}
                    >
                      <SelectTrigger className="h-9 border-neutral-800 bg-black text-xs text-neutral-200 rounded-none">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                        {candidates.map((cand) => (
                          <SelectItem key={cand.id} value={cand.id} className="text-xs">
                            {cand.name || cand.slug} —{" "}
                            {cand.event_name
                              ? `${cand.event_name}${cand.event_year ? ` (${cand.event_year})` : ""}`
                              : "Unassigned Event"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Linked Battle Summary Card */}
                <div className="bg-black/70 border border-neutral-800 p-3 rounded-none space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-100 truncate">
                        {selectedCandidate.name || selectedCandidate.slug}
                      </p>
                      <a
                        href={`/battle/${selectedCandidate.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-mono text-neutral-400 hover:text-cyan-300 inline-flex items-center gap-1"
                      >
                        <span>/battle/{selectedCandidate.slug}</span>
                        <ExternalLink size={10} />
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {selectedCandidate.status === "draft" &&
                        (activeBattle.status || "published") === "published" && (
                          <span
                            title="This existing draft battle will be promoted to Published when you save"
                            className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-emerald-950/40 border border-emerald-800/60 text-emerald-300"
                          >
                            Draft → Publish
                          </span>
                        )}
                      {selectedCandidate.has_video && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono uppercase bg-neutral-900 border border-neutral-800 text-neutral-300">
                          <Film size={10} /> Video
                        </span>
                      )}
                      {selectedCandidate.has_poster && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono uppercase bg-neutral-900 border border-neutral-800 text-neutral-300">
                          <ImageIcon size={10} /> Poster
                        </span>
                      )}
                      {selectedCandidate.match_format && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-neutral-900 border border-neutral-800 text-neutral-400">
                          {selectedCandidate.match_format}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-neutral-400 pt-1 border-t border-neutral-800/70">
                    Current Event:{" "}
                    {selectedCandidate.event_name ? (
                      <span className="text-neutral-200">
                        {selectedCandidate.event_name}
                        {selectedCandidate.event_date
                          ? ` (${formatDate(selectedCandidate.event_date)})`
                          : selectedCandidate.event_year
                            ? ` (${selectedCandidate.event_year})`
                            : ""}
                      </span>
                    ) : (
                      <span className="text-cyan-400">Unassigned (will be attached to this event)</span>
                    )}
                  </div>
                </div>

                {/* Safety guard if existing battle already belongs to a DIFFERENT event */}
                {isAssignedToDifferentEvent && (
                  <div className="flex items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-none">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor={`reassign-${activeBattle.id}`}
                        className="text-xs text-amber-200 font-medium"
                      >
                        Move battle from &ldquo;{selectedCandidate.event_name}&rdquo; to this event?
                      </Label>
                      <p className="text-[11px] text-amber-300/70">
                        Leave off to keep its current event unchanged.
                      </p>
                    </div>
                    <Switch
                      id={`reassign-${activeBattle.id}`}
                      checked={Boolean(activeBattle.reassign_event)}
                      onCheckedChange={(checked) =>
                        onToggleReassignEvent(activeBattle.id, checked)
                      }
                      className="data-[state=checked]:bg-amber-500"
                    />
                  </div>
                )}

                <p className="text-[11px] text-neutral-400 font-mono">
                  Non-destructive link: fills blank event/tournament fields and promotes Draft to Published.
                  Existing participants, videos, winner, and judgments are preserved.
                </p>
              </div>
            )}

            {/* Mode 2: SKIP */}
            {actionMode === "skip" && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-neutral-400">
                  This battle will be excluded when saving the event.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSetActionMode(activeBattle.id, "create")}
                  className="h-7 px-3 text-[10px] font-mono uppercase tracking-wider rounded-none border-neutral-700 text-neutral-200 hover:bg-neutral-800"
                >
                  <RotateCcw size={11} className="mr-1.5" /> Restore
                </Button>
              </div>
            )}

            {/* Mode 3: CREATE NEW (with existing candidate notice) */}
            {actionMode === "create" && selectedCandidate && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                <div className="text-neutral-300 min-w-0">
                  <span className="text-neutral-400">Found in DB: </span>
                  <strong className="text-neutral-100">
                    {selectedCandidate.name || selectedCandidate.slug}
                  </strong>{" "}
                  <span className="text-neutral-500 font-mono text-[11px]">
                    (
                    {selectedCandidate.event_name
                      ? `${selectedCandidate.event_name}${selectedCandidate.event_year ? ` • ${selectedCandidate.event_year}` : ""}`
                      : "Unassigned Event"}
                    )
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {suggestedRematchSuffix && (
                    <button
                      type="button"
                      onClick={handleApplyRematchSlug}
                      className="text-[11px] font-mono text-amber-300 hover:text-amber-200 hover:underline"
                    >
                      Use -{suggestedRematchSuffix} slug
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSetActionMode(activeBattle.id, "link")}
                    className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 hover:underline font-semibold"
                  >
                    Link Instead
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* LINKED MODE: Compact Enrichment Fields Only (Scheduled Day, Division, Tournament) */}
        {actionMode === "link" && (
          <div className="space-y-6">
            <div className="border-b border-neutral-800 pb-2">
              <h2 className="text-base font-semibold text-neutral-100">
                Optional Link Enrichment
              </h2>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                Fields below only fill empty values on the existing battle record.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {isSplit && (
                <div className="space-y-1.5">
                  <Label className="text-neutral-300 text-sm">Scheduled Day</Label>
                  <Select
                    value={activeBattle.day_label || ""}
                    onValueChange={(val) => {
                      const updated = [...matchups];
                      updated[activeBattleIndex].day_label = val;
                      setMatchups(updated);
                    }}
                  >
                    <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-full rounded-none">
                      <SelectValue placeholder="Select Day..." />
                    </SelectTrigger>
                    <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                      {days.map((d, di) => (
                        <SelectItem key={di} value={d.day_label}>
                          {d.day_label} {d.date ? `(${formatDate(d.date)})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-neutral-300 text-sm">Division (If Empty)</Label>
                <DivisionDropdown
                  value={activeBattle.division_id || ""}
                  onValueChange={(val: string) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].division_id = val || null;
                    setMatchups(updated);
                  }}
                  placeholder="Select a Division..."
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-neutral-300 text-sm">Tournament (If Empty)</Label>
                <TournamentDropdown
                  value={activeBattle.tournament_id || ""}
                  onValueChange={(tId: string) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].tournament_id = tId || null;
                    if (!tId) {
                      updated[activeBattleIndex].tournament_stage = null;
                    }
                    setMatchups(updated);
                  }}
                  placeholder="Select a Tournament..."
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="linked_tournament_stage"
                  className={cn(
                    "text-neutral-300 text-sm transition-opacity",
                    !activeBattle.tournament_id && "opacity-50"
                  )}
                >
                  Tournament Stage
                </Label>
                <Input
                  id="linked_tournament_stage"
                  list={`linked-stage-presets-${activeBattle.id}`}
                  value={activeBattle.tournament_stage || ""}
                  onChange={(e) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].tournament_stage = e.target.value;
                    setMatchups(updated);
                  }}
                  disabled={!activeBattle.tournament_id}
                  placeholder={
                    activeBattle.tournament_id
                      ? "e.g. Finals, Semifinals..."
                      : "Select tournament first..."
                  }
                  className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <datalist id={`linked-stage-presets-${activeBattle.id}`}>
                  {TOURNAMENT_STAGE_PRESETS.map((st) => (
                    <option key={st} value={st} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="pt-4">
              <PosterBattlePosters
                battleId={activeBattle.id}
                posters={activeBattle.posters || []}
                onUpdatePosters={(updater) => {
                  const targetId = activeBattle.id;
                  setMatchups((prev) =>
                    prev.map((m) =>
                      m.id === targetId ? { ...m, posters: updater(m.posters || []) } : m
                    )
                  );
                }}
                title="Add Matchup Posters (Optional)"
                description="Non-destructively append matchup-specific posters to this linked battle."
                eventPosterCredit={eventPosterCredit}
                eventPosterSourceUrl={eventPosterSourceUrl}
              />
            </div>
          </div>
        )}

        {/* CREATE MODE: Full Standard Battle Form */}
        {actionMode === "create" && (
          <>
            {/* Section 1: Participants */}
            <PosterBattleParticipants
              activeBattle={activeBattle}
              activeBattleIndex={activeBattleIndex}
              matchups={matchups}
              setMatchups={setMatchups}
              isDrafting={isDrafting}
              onQuickCreateDraft={onQuickCreateDraft}
              onAddPartner={onAddPartner}
              onRemoveParticipant={onRemoveParticipant}
              onAddSide={onAddSide}
              onRemoveSide={onRemoveSide}
              onParticipantsChanged={(updated) => onRecheckMatches(activeBattle.id, updated)}
            />

        {/* Section 2: Event Details */}
        <section id="battle-event-details-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Event Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Event</Label>
              <Input
                value={
                  eventName
                    ? `${eventName}${activeBattle.day_label ? ` (${activeBattle.day_label})` : singleDate ? ` (${formatDate(singleDate)})` : ""}`
                    : "Current Event"
                }
                disabled
                className="h-11 border-neutral-800 bg-neutral-900 text-neutral-300 rounded-none text-sm disabled:opacity-80 cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Division</Label>
              <DivisionDropdown
                value={activeBattle.division_id || ""}
                onValueChange={(val: string) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].division_id = val || null;
                  setMatchups(updated);
                }}
                placeholder="Select a Division..."
              />
            </div>

            {isSplit && (
              <div className="space-y-1.5">
                <Label className="text-neutral-300 text-sm">Scheduled Day</Label>
                <Select
                  value={activeBattle.day_label || ""}
                  onValueChange={(val) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].day_label = val;
                    setMatchups(updated);
                  }}
                >
                  <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-full rounded-none">
                    <SelectValue placeholder="Select Day..." />
                  </SelectTrigger>
                  <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                    {days.map((d, di) => (
                      <SelectItem key={di} value={d.day_label}>
                        {d.day_label} {d.date ? `(${formatDate(d.date)})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Tournament Details */}
        <section id="battle-tournament-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Tournament Details</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Tournament</Label>
              <TournamentDropdown
                value={activeBattle.tournament_id || ""}
                onValueChange={(tId: string) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].tournament_id = tId || null;
                  if (!tId) {
                    updated[activeBattleIndex].tournament_stage = null;
                  }
                  setMatchups(updated);
                }}
                placeholder="Select a Tournament..."
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="tournament_stage"
                className={cn(
                  "text-neutral-300 text-sm transition-opacity",
                  !activeBattle.tournament_id && "opacity-50"
                )}
              >
                Tournament Stage
              </Label>
              <Input
                id="tournament_stage"
                list={`stage-presets-${activeBattle.id}`}
                value={activeBattle.tournament_stage || ""}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].tournament_stage = e.target.value;
                  setMatchups(updated);
                }}
                disabled={!activeBattle.tournament_id}
                placeholder={
                  activeBattle.tournament_id
                    ? "e.g. Finals, Semifinals..."
                    : "Select tournament first..."
                }
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <datalist id={`stage-presets-${activeBattle.id}`}>
                {TOURNAMENT_STAGE_PRESETS.map((st) => (
                  <option key={st} value={st} />
                ))}
              </datalist>
            </div>
          </div>
        </section>

        {/* Section 4: Format & Settings */}
        <section id="battle-format-settings-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Format & Settings
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="battle_name_override" className="text-neutral-300 text-sm">
                Battle Name (Optional Override)
              </Label>
              <Input
                id="battle_name_override"
                value={activeBattle.name || ""}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].name = e.target.value;
                  setMatchups(updated);
                }}
                placeholder="e.g. Special Match: Emcee A vs Emcee B"
                className="h-11 border-neutral-800 bg-neutral-900 text-white text-sm focus:border-purple-500/60 rounded-none transition-colors"
              />
              <p className="text-[10px] text-neutral-500 italic px-1">
                If left blank, the title will be automatically generated from
                participants (e.g. &quot;Emcee A vs Emcee B&quot;).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Match Format</Label>
              <Select
                value={activeBattle.match_format || "1v1"}
                onValueChange={(val) => onFormatChange(activeBattle.id, val)}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-full rounded-none">
                  <SelectValue placeholder="Format" />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  <SelectItem value="1v1">1v1</SelectItem>
                  <SelectItem value="2v2">2v2</SelectItem>
                  <SelectItem value="3v3">3v3</SelectItem>
                  <SelectItem value="5v5">5v5</SelectItem>
                  <SelectItem value="3way">3-Way</SelectItem>
                  <SelectItem value="royal_rumble">Royal Rumble</SelectItem>
                  <SelectItem value="handicap">Handicap</SelectItem>
                  <SelectItem value="1v1_noshow">1v1 (No-Show)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Vocal Format</Label>
              <Select
                value={activeBattle.vocal_format || "a_cappella"}
                onValueChange={(val) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].vocal_format = val;
                  setMatchups(updated);
                }}
              >
                <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-full rounded-none">
                  <SelectValue placeholder="Vocal Format" />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  <SelectItem value="a_cappella">A Cappella</SelectItem>
                  <SelectItem value="on_beat">On Beat</SelectItem>
                  <SelectItem value="written">Written</SelectItem>
                  <SelectItem value="freestyle">Freestyle</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="primary_language" className="text-neutral-300 text-sm">
                Primary Language
              </Label>
              <Input
                id="primary_language"
                value={activeBattle.primary_language || "Tagalog"}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].primary_language = e.target.value;
                  setMatchups(updated);
                }}
                placeholder="e.g. Tagalog"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none"
              />
            </div>

            <div className="space-y-4 pt-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="is_promo"
                  checked={Boolean(activeBattle.is_promo)}
                  onCheckedChange={(checked) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].is_promo = checked;
                    setMatchups(updated);
                  }}
                  className="data-[state=checked]:bg-amber-500"
                />
                <div className="space-y-0.5">
                  <Label htmlFor="is_promo" className="text-neutral-300 text-sm font-medium">
                    Promo Battle
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    Unjudged promo battle (does not affect win/loss stats).
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <Switch
                  id="is_tryout"
                  checked={Boolean(activeBattle.is_tryout)}
                  onCheckedChange={(checked) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].is_tryout = checked;
                    setMatchups(updated);
                  }}
                  className="data-[state=checked]:bg-amber-500"
                />
                <div className="space-y-0.5">
                  <Label htmlFor="is_tryout" className="text-neutral-300 text-sm font-medium">
                    Tryout Battle
                  </Label>
                  <p className="text-[11px] text-neutral-500">
                    An audition battle for new emcees.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Host */}
        <section id="battle-host-section" className="space-y-6">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">Host</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Emcee Host</Label>
              <EmceeDropdown
                value={activeBattle.host_id || ""}
                onValueChange={(val: string) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].host_id = val || null;
                  setMatchups(updated);
                }}
                placeholder="Select Host Emcee..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guest_host_name" className="text-neutral-300 text-sm">
                Guest Host Name
              </Label>
              <Input
                id="guest_host_name"
                value={activeBattle.guest_host_name || ""}
                onChange={(e) => {
                  const updated = [...matchups];
                  updated[activeBattleIndex].guest_host_name = e.target.value;
                  setMatchups(updated);
                }}
                placeholder="Guest Host (if not emcee)"
                className="h-11 border-neutral-800 bg-neutral-900 text-white rounded-none"
              />
            </div>
          </div>
        </section>

        {/* Section 5.5: Battle Posters (Standardized with Battle Form Sheet) */}
        <PosterBattlePosters
          battleId={activeBattle.id}
          posters={activeBattle.posters || []}
          onUpdatePosters={(updater) => {
            const targetId = activeBattle.id;
            setMatchups((prev) =>
              prev.map((m) =>
                m.id === targetId ? { ...m, posters: updater(m.posters || []) } : m
              )
            );
          }}
          eventPosterCredit={eventPosterCredit}
          eventPosterSourceUrl={eventPosterSourceUrl}
        />

        {/* Section 6: Publishing Details (Standardized with Battle Form Sheet) */}
        <section id="battle-publishing-section" className="space-y-4">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Publishing Details
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SlugField
              id="slug"
              label="Slug"
              value={
                activeBattle.slug !== undefined
                  ? activeBattle.slug
                  : slugify(activeBattle.name || getStagedBattleTitle(activeBattle))
              }
              watchValue={
                activeBattle.slug !== undefined
                  ? activeBattle.slug
                  : slugify(activeBattle.name || getStagedBattleTitle(activeBattle))
              }
              onChange={(e) => {
                const updated = [...matchups];
                updated[activeBattleIndex].slug = slugify(e.target.value);
                setMatchups(updated);
              }}
              table="battles"
              pathname="/battle"
              mode="add"
              description="Unique URL slug for this battle."
              required
              className="text-neutral-300 text-sm"
            />
            <Field className="space-y-1.5 gap-0">
              <FieldLabel className="text-neutral-300 text-sm">
                Publishing Status <span className="text-neutral-300">*</span>
              </FieldLabel>
              <FieldContent className="gap-1.5">
                <PublishedStatusDropdown
                  value={activeBattle.status || "published"}
                  onValueChange={(val: any) => {
                    const updated = [...matchups];
                    updated[activeBattleIndex].status = val;
                    setMatchups(updated);
                  }}
                />
                <p className="text-xs text-neutral-500">
                  Controls content visibility: published, unlisted, or draft.
                </p>
              </FieldContent>
            </Field>
          </div>
        </section>
          </>
        )}
      </div>
    </div>
  );
}

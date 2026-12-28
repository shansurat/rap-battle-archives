"use client";

import type React from "react";
import {
  AlertTriangle,
  Ban,
  ExternalLink,
  Film,
  GitBranch,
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
import EventDropdown from "@/components/admin/fields/event-dropdown";
import PublishedStatusDropdown from "@/components/admin/fields/published-status-dropdown";
import { cn, formatDate } from "@/lib/utils";
import { PosterBattleParticipants } from "../poster-generator/poster-battle-participants";
import {
  MATCH_FORMAT_OPTIONS,
  VOCAL_FORMAT_OPTIONS,
  getStagedBattleTitle,
  slugify,
  type BattleActionMode,
  type ExistingBattleCandidate,
  type StagedMatchup,
} from "../poster-generator/types";
import {
  BRACKET_STAGE_PRESETS,
  type StagedTournamentMatchup,
} from "./types";

interface TournamentPosterBattleFormProps {
  activeBattle: StagedTournamentMatchup | null;
  activeBattleIndex: number;
  matchups: StagedTournamentMatchup[];
  setMatchups: React.Dispatch<React.SetStateAction<StagedTournamentMatchup[]>>;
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
  onResetRoundFilter: () => void;
  onSetActionMode: (battleId: string, mode: BattleActionMode) => void;
  onSelectExistingCandidate: (battleId: string, candidateId: string) => void;
  onToggleOverwriteWinner: (battleId: string, overwrite: boolean) => void;
  onRecheckMatches: (battleId: string, updatedBattle?: StagedMatchup) => void;
}

function getMatchReasonLabel(
  reason: ExistingBattleCandidate["match_reason"]
): string {
  switch (reason) {
    case "same_event":
      return "Same Tournament / Event";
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

export function TournamentPosterBattleForm({
  activeBattle,
  activeBattleIndex,
  matchups,
  setMatchups,
  onFormatChange,
  isDrafting,
  onQuickCreateDraft,
  onAddPartner,
  onRemoveParticipant,
  onAddSide,
  onRemoveSide,
  onResetRoundFilter,
  onSetActionMode,
  onSelectExistingCandidate,
  onToggleOverwriteWinner,
  onRecheckMatches,
}: TournamentPosterBattleFormProps) {
  if (!activeBattle || activeBattleIndex < 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-neutral-500 space-y-3">
        <Swords size={32} className="opacity-40" />
        <p className="text-sm">No matchups found for the selected round.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetRoundFilter}
          className="rounded-none border-neutral-700 text-xs"
        >
          View All Rounds ({matchups.length})
        </Button>
      </div>
    );
  }

  const updateCurrent = (patch: Partial<StagedTournamentMatchup>) => {
    setMatchups((prev) =>
      prev.map((m, idx) => (idx === activeBattleIndex ? { ...m, ...patch } : m))
    );
  };

  // Safe adapter so PosterBattleParticipants updates preserve all tournament bracket fields
  const setStagedMatchupsAdapter: React.Dispatch<
    React.SetStateAction<StagedMatchup[]>
  > = (updater) => {
    setMatchups((prev) => {
      const nextBase = typeof updater === "function" ? updater(prev) : updater;
      return nextBase.map((item, idx) => {
        const existing = prev[idx];
        return existing ? { ...existing, ...item } : (item as StagedTournamentMatchup);
      });
    });
  };

  const battleTitle =
    activeBattle.name?.trim() || getStagedBattleTitle(activeBattle) || "Matchup";
  const candidates = activeBattle.existing_candidates || [];
  const hasCandidates = candidates.length > 0;
  const actionMode: BattleActionMode = activeBattle.action_mode || "create";
  const selectedCandidate =
    candidates.find((c) => c.id === activeBattle.existing_battle_id) ||
    candidates[0] ||
    null;

  // Potential parent matches this slot can feed into
  const feederTargets = matchups.filter(
    (m) => m.id !== activeBattle.id && m.slot_key !== activeBattle.slot_key
  );

  const stageValue = activeBattle.tournament_stage || "Round of 16";
  const stageOptions = BRACKET_STAGE_PRESETS.includes(stageValue)
    ? BRACKET_STAGE_PRESETS
    : [...BRACKET_STAGE_PRESETS, stageValue];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full px-6 py-6 space-y-8">
        {/* Battle Header Banner */}
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-neutral-800">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/30">
                {stageValue} #{activeBattle.match_number}
              </span>
              {activeBattle.is_tbd && (
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  TBD Slot (Skipped by default)
                </span>
              )}
              {activeBattle.feeds_into_slot_key && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-400">
                  <GitBranch size={11} />
                  Feeds into:{" "}
                  {(() => {
                    const target = matchups.find(
                      (m) => m.slot_key === activeBattle.feeds_into_slot_key
                    );
                    return target
                      ? `${target.tournament_stage} #${target.match_number}`
                      : activeBattle.feeds_into_slot_key;
                  })()}
                </span>
              )}
            </div>
            <h1
              className={cn(
                "text-neutral-100 truncate text-xl font-bold tracking-tight",
                actionMode === "skip" && "line-through text-neutral-500"
              )}
            >
              {battleTitle}
            </h1>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRecheckMatches(activeBattle.id)}
            className="rounded-none border-neutral-700 bg-neutral-900 text-neutral-300 hover:text-white hover:bg-neutral-800 text-[11px] h-8 shrink-0"
          >
            <RotateCcw size={12} className="mr-1.5" />
            Re-check Matches
          </Button>
        </div>

        {/* Action Mode & Existing Battle Reconciliation Panel */}
        <div
          className={cn(
            "border rounded-none p-4 space-y-4 transition-colors",
            actionMode === "link"
              ? "border-cyan-500/35 bg-cyan-950/15"
              : actionMode === "skip"
                ? "border-neutral-800 bg-neutral-950/80"
                : "border-neutral-800 bg-neutral-900/40"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-300">
              {actionMode === "link" ? (
                <Link2 size={14} className="text-cyan-400" />
              ) : actionMode === "skip" ? (
                <Ban size={14} className="text-neutral-500" />
              ) : (
                <Swords size={14} className="text-purple-400" />
              )}
              <span>Battle Action</span>
            </div>

            <div className="flex items-center border border-neutral-800 bg-black p-0.5">
              <button
                type="button"
                onClick={() => onSetActionMode(activeBattle.id, "create")}
                className={cn(
                  "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                  actionMode === "create"
                    ? "bg-white text-black font-bold"
                    : "text-neutral-400 hover:text-white"
                )}
              >
                Create New
              </button>
              <button
                type="button"
                disabled={!hasCandidates}
                onClick={() => onSetActionMode(activeBattle.id, "link")}
                className={cn(
                  "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors disabled:opacity-35",
                  actionMode === "link"
                    ? "bg-cyan-500 text-black font-bold"
                    : "text-neutral-400 hover:text-white"
                )}
              >
                Link Existing {hasCandidates ? `(${candidates.length})` : ""}
              </button>
              <button
                type="button"
                onClick={() => onSetActionMode(activeBattle.id, "skip")}
                className={cn(
                  "px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider transition-colors",
                  actionMode === "skip"
                    ? "bg-neutral-700 text-white font-bold"
                    : "text-neutral-400 hover:text-white"
                )}
              >
                Skip
              </button>
            </div>
          </div>

          {hasCandidates && (
            <div className="space-y-2">
              <p className="text-[11px] text-neutral-400 flex items-center gap-1.5">
                <AlertTriangle size={12} className="text-amber-400 shrink-0" />
                <span>
                  Existing battle match found in database. Link it to attach to
                  this tournament bracket without duplicating.
                </span>
              </p>

              <div className="space-y-1.5">
                {candidates.map((cand) => {
                  const isSelected =
                    actionMode === "link" &&
                    selectedCandidate?.id === cand.id;
                  return (
                    <div
                      key={cand.id}
                      onClick={() =>
                        onSelectExistingCandidate(activeBattle.id, cand.id)
                      }
                      className={cn(
                        "cursor-pointer border p-2.5 flex items-center justify-between gap-3 transition-colors",
                        isSelected
                          ? "border-cyan-400 bg-cyan-500/10"
                          : "border-neutral-800 bg-neutral-950 hover:border-neutral-600"
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-neutral-100 truncate">
                            {cand.name || cand.slug}
                          </span>
                          <span
                            className={cn(
                              "px-1.5 py-0.2 text-[9px] font-mono uppercase border",
                              cand.confidence === "high"
                                ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                            )}
                          >
                            {getMatchReasonLabel(cand.match_reason)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                          <span>{cand.event_name || "No Event"}</span>
                          {cand.event_date && (
                            <>
                              <span>·</span>
                              <span>{formatDate(cand.event_date)}</span>
                            </>
                          )}
                          {cand.has_video && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-400">
                              <Film size={11} /> Video
                            </span>
                          )}
                          {cand.has_poster && (
                            <span className="inline-flex items-center gap-0.5 text-purple-400">
                              <ImageIcon size={11} /> Poster
                            </span>
                          )}
                        </div>
                      </div>

                      <a
                        href={`/battle/${cand.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 text-neutral-400 hover:text-white shrink-0"
                        title="Open battle in new tab"
                      >
                        <ExternalLink size={13} />
                      </a>
                    </div>
                  );
                })}
              </div>

              {actionMode === "link" && (
                <div className="flex items-center justify-between gap-3 border border-neutral-800 bg-black/50 px-3 py-2 mt-2">
                  <div>
                    <p className="text-xs font-medium text-neutral-200">
                      Overwrite existing battle winner
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Off by default: only backfills winner if the linked battle
                      has no winner recorded yet.
                    </p>
                  </div>
                  <Switch
                    checked={Boolean(activeBattle.overwrite_winner)}
                    onCheckedChange={(checked) =>
                      onToggleOverwriteWinner(activeBattle.id, checked)
                    }
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bracket Position & Metadata Grid */}
        <section className="space-y-4">
          <div className="border-b border-neutral-800 pb-2">
            <h2 className="text-base font-semibold text-neutral-100">
              Bracket Placement & Battle Settings
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Bracket Stage
              </Label>
              <Select
                value={stageValue}
                onValueChange={(val) =>
                  updateCurrent({ tournament_stage: val })
                }
              >
                <SelectTrigger className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  {stageOptions.map((st) => (
                    <SelectItem key={st} value={st} className="text-xs">
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Match # (Seed Order)
              </Label>
              <Input
                type="number"
                min={1}
                max={64}
                value={activeBattle.match_number}
                onChange={(e) =>
                  updateCurrent({
                    match_number: Math.max(1, parseInt(e.target.value, 10) || 1),
                  })
                }
                className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-xs font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Feeds Into (Next Round)
              </Label>
              <Select
                value={activeBattle.feeds_into_slot_key || "__none__"}
                onValueChange={(val) =>
                  updateCurrent({
                    feeds_into_slot_key: val === "__none__" ? null : val,
                  })
                }
              >
                <SelectTrigger className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-xs">
                  <SelectValue placeholder="None (Finals / Terminal)" />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200 max-h-64">
                  <SelectItem value="__none__" className="text-xs text-neutral-400">
                    None (Finals / Terminal)
                  </SelectItem>
                  {feederTargets.map((target) => (
                    <SelectItem
                      key={target.slot_key}
                      value={target.slot_key}
                      className="text-xs"
                    >
                      {target.tournament_stage} #{target.match_number} —{" "}
                      {getStagedBattleTitle(target)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Event (Optional)
              </Label>
              <EventDropdown
                value={activeBattle.event_id || ""}
                onValueChange={(val) =>
                  updateCurrent({ event_id: val || null })
                }
                placeholder="Assign event (optional)..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Match Format
              </Label>
              <Select
                value={activeBattle.match_format || "1v1"}
                onValueChange={(val) => onFormatChange(activeBattle.id, val)}
              >
                <SelectTrigger className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  {MATCH_FORMAT_OPTIONS.map((opt) => (
                    <SelectItem
                      key={opt.value}
                      value={opt.value}
                      className="text-xs"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                Vocal Format
              </Label>
              <Select
                value={activeBattle.vocal_format || "a_cappella"}
                onValueChange={(val) => updateCurrent({ vocal_format: val })}
              >
                <SelectTrigger className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                  {VOCAL_FORMAT_OPTIONS.map((opt) => (
                    <SelectItem
                      key={opt.value}
                      value={opt.value}
                      className="text-xs"
                    >
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {actionMode === "create" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Battle Title
                  </Label>
                  <Input
                    value={activeBattle.name}
                    onChange={(e) =>
                      updateCurrent({
                        name: e.target.value,
                        slug: slugify(e.target.value),
                      })
                    }
                    placeholder="Emcee A vs Emcee B"
                    className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-100 h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Battle Slug
                  </Label>
                  <Input
                    value={activeBattle.slug || ""}
                    onChange={(e) => updateCurrent({ slug: e.target.value })}
                    placeholder="emcee-a-vs-emcee-b"
                    className="rounded-none bg-neutral-900 border-neutral-800 text-neutral-200 font-mono h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Status
                  </Label>
                  <PublishedStatusDropdown
                    value={activeBattle.status || "published"}
                    onValueChange={(val) => {
                      if (
                        val === "published" ||
                        val === "draft" ||
                        val === "unlisted"
                      ) {
                        updateCurrent({ status: val });
                      }
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Reused Participants & Winner Selector */}
        <PosterBattleParticipants
          activeBattle={activeBattle}
          activeBattleIndex={activeBattleIndex}
          matchups={matchups}
          setMatchups={setStagedMatchupsAdapter}
          isDrafting={isDrafting}
          onQuickCreateDraft={onQuickCreateDraft}
          onAddPartner={onAddPartner}
          onRemoveParticipant={onRemoveParticipant}
          onAddSide={onAddSide}
          onRemoveSide={onRemoveSide}
          onParticipantsChanged={(updated) =>
            onRecheckMatches(activeBattle.id, updated)
          }
        />
      </div>
    </div>
  );
}

"use client";

import { CheckCircle2, Plus, Trash2, X, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import { cn } from "@/lib/utils";
import { StagedMatchup, getSideAccent } from "./types";

interface PosterBattleParticipantsProps {
  activeBattle: StagedMatchup;
  activeBattleIndex: number;
  matchups: StagedMatchup[];
  setMatchups: React.Dispatch<React.SetStateAction<StagedMatchup[]>>;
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
}

export function PosterBattleParticipants({
  activeBattle,
  activeBattleIndex,
  matchups,
  setMatchups,
  isDrafting,
  onQuickCreateDraft,
  onAddPartner,
  onRemoveParticipant,
  onAddSide,
  onRemoveSide,
}: PosterBattleParticipantsProps) {
  const isUnjudged =
    Array.isArray(activeBattle.winner) && activeBattle.winner.includes("Unjudged");
  const isDraw =
    Array.isArray(activeBattle.winner) && activeBattle.winner.includes("Draw");

  return (
    <section id="battle-participants-section" className="space-y-6">
      <div className="border-b border-neutral-800 pb-2 flex items-center justify-between flex-wrap gap-2">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-neutral-100">
            {activeBattle.sides.reduce((acc, s) => acc + s.participants.length, 0)} Participants
          </h2>
          <p className="text-[11px] text-neutral-500">
            Assign emcees to sides. Winning side will be marked across all its members.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const updated = [...matchups];
              updated[activeBattleIndex].winner = isUnjudged ? null : ["Unjudged"];
              setMatchups(updated);
            }}
            className={cn(
              "h-7 px-2 text-[10px] font-bold uppercase tracking-widest rounded-none transition-all flex items-center",
              isUnjudged
                ? "bg-indigo-500/10 border-indigo-500/50 text-indigo-400 hover:bg-indigo-500/20 hover:text-indigo-300"
                : "bg-neutral-900 border-neutral-800 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300"
            )}
          >
            {isUnjudged && (
              <div className="h-1.5 w-1.5 rounded-none bg-indigo-400 mr-1.5 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
            )}
            {isUnjudged ? "Unjudged Selected" : "Mark as Unjudged"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const updated = [...matchups];
              updated[activeBattleIndex].winner = isDraw ? null : ["Draw"];
              setMatchups(updated);
            }}
            className={cn(
              "h-7 px-2 text-[10px] font-bold uppercase tracking-widest rounded-none transition-all flex items-center",
              isDraw
                ? "bg-amber-500/10 border-amber-500/50 text-amber-400 hover:bg-amber-500/20 hover:text-amber-300"
                : "bg-neutral-900 border-neutral-800 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300"
            )}
          >
            {isDraw && (
              <div className="h-1.5 w-1.5 rounded-none bg-amber-400 mr-1.5 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
            )}
            {isDraw ? "Draw Selected" : "Mark as Draw"}
          </Button>

          <button
            type="button"
            onClick={() => onAddSide(activeBattle.id)}
            className="text-xs text-neutral-400 hover:text-white hover:bg-neutral-800 px-2.5 py-1 border border-dashed border-neutral-700 transition-colors font-mono flex items-center gap-1.5 rounded-none"
          >
            <Plus size={11} />
            <span>Add Opposing Side</span>
          </button>
        </div>
      </div>

      {/* Side Cards */}
      <div className="space-y-4">
        {activeBattle.sides.map((side, sIdx) => {
          const accent = getSideAccent(side.team_side);
          const isWinner =
            Array.isArray(activeBattle.winner) && activeBattle.winner.includes(side.team_side);

          return (
            <div
              key={side.team_side}
              className={cn(
                "border p-4 transition-all rounded-none",
                isWinner ? "border-emerald-500/40 bg-emerald-950/10" : "border-neutral-800 bg-neutral-950/40"
              )}
            >
              {/* Side Header */}
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-800/80">
                <div className="flex items-center gap-2">
                  <div className={`h-2.5 w-2.5 rounded-none ${accent.dot}`} />
                  <span
                    className={`text-xs font-bold uppercase tracking-wider font-mono ${accent.text}`}
                  >
                    {side.label}
                  </span>
                  <span className="text-[10px] text-neutral-500 font-mono">
                    ({side.participants.length} {side.participants.length === 1 ? "emcee" : "emcees"})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Mark as Winner button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const updated = [...matchups];
                      const currentWinners = Array.isArray(activeBattle.winner)
                        ? activeBattle.winner
                        : [];
                      if (currentWinners.includes(side.team_side)) {
                        updated[activeBattleIndex].winner = currentWinners.filter(
                          (w) => w !== side.team_side
                        );
                      } else {
                        updated[activeBattleIndex].winner = [side.team_side];
                      }
                      setMatchups(updated);
                    }}
                    className={cn(
                      "h-7 px-2.5 text-[10px] font-bold uppercase tracking-wider rounded-none transition-all",
                      isWinner
                        ? "bg-emerald-500/20 border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/30"
                        : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                    )}
                  >
                    {isWinner ? (
                      <div className="flex items-center gap-1">
                        <CheckCircle2 size={11} className="text-emerald-400" />
                        <span>Winner</span>
                      </div>
                    ) : (
                      "Mark as Winner"
                    )}
                  </Button>

                  {activeBattle.sides.length > 2 && (
                    <button
                      type="button"
                      onClick={() => onRemoveSide(activeBattle.id, sIdx)}
                      className="flex items-center gap-1 px-2 py-1 rounded-none border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 transition-colors text-[10px] font-mono"
                      title="Remove this side"
                    >
                      <Trash2 size={11} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Participants Rows */}
              <div className="space-y-3">
                {side.participants.map((p, pIdx) => {
                  const isUnlinked = !p.emcee_id && Boolean(p.raw_name?.trim());

                  return (
                    <div key={pIdx} className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-[1.5fr,1.2fr,auto,auto] gap-3 items-end bg-neutral-900/50 p-3 rounded-none border border-neutral-800/80">
                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-0.5">
                            Participant
                          </Label>
                          <EmceeDropdown
                            value={p.emcee_id}
                            onValueChange={(val: string) => {
                              const updated = [...matchups];
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].emcee_id =
                                val;
                              setMatchups(updated);
                            }}
                            placeholder="Select archive emcee..."
                            triggerClassName="h-10 text-xs border-neutral-700 bg-neutral-900 rounded-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-0.5">
                            Billed As
                          </Label>
                          <Input
                            value={p.raw_name}
                            onChange={(e) => {
                              const updated = [...matchups];
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].raw_name =
                                e.target.value;
                              setMatchups(updated);
                            }}
                            placeholder="Stage name on poster..."
                            className="h-10 text-xs bg-neutral-900 border-neutral-700 text-white font-mono rounded-none"
                          />
                        </div>

                        <div className="flex flex-col gap-1.5 pb-1">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-0.5">
                            Type
                          </Label>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...matchups];
                              const current = Boolean(
                                updated[activeBattleIndex].sides[sIdx].participants[pIdx].is_unofficial
                              );
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].is_unofficial =
                                !current;
                              setMatchups(updated);
                            }}
                            className={cn(
                              "flex items-center justify-center h-8 px-3 rounded-none border transition-all text-[9px] font-bold uppercase tracking-widest",
                              p.is_unofficial
                                ? "bg-neutral-900 border-neutral-800 text-neutral-600 hover:text-neutral-400 hover:border-neutral-700"
                                : "bg-purple-500/10 border-purple-500/40 text-purple-400"
                            )}
                            title="Toggle participant official status"
                          >
                            {p.is_unofficial ? "Unofficial" : "Official"}
                          </button>
                        </div>

                        <div className="flex items-center justify-end pb-1">
                          {side.participants.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                onRemoveParticipant(activeBattle.id, sIdx, pIdx)
                              }
                              className="h-8 w-8 flex items-center justify-center rounded-none border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 transition-colors text-xs font-mono"
                              title="Remove partner"
                            >
                              <X size={14} />
                            </button>
                          ) : (
                            <div className="w-8" />
                          )}
                        </div>
                      </div>

                      {/* Unlinked notice with 1-click draft creation */}
                      {isUnlinked && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 rounded-none text-xs text-amber-300">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold uppercase tracking-wider text-[9px] bg-amber-500/20 px-1.5 py-0.5 border border-amber-500/30 shrink-0 font-mono">
                              Unlinked Emcee
                            </span>
                            <span className="truncate text-xs text-amber-200 font-mono">
                              No archive record linked for &ldquo;{p.raw_name}&rdquo;
                            </span>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            disabled={isDrafting === `${activeBattle.id}-s${sIdx}-p${pIdx}`}
                            onClick={() =>
                              onQuickCreateDraft(
                                activeBattle.id,
                                sIdx,
                                pIdx,
                                p.raw_name
                              )
                            }
                            className="h-7 px-3 text-[10px] font-bold uppercase tracking-wider bg-white text-black hover:bg-neutral-200 rounded-none shrink-0 transition-colors"
                          >
                            {isDrafting === `${activeBattle.id}-s${sIdx}-p${pIdx}` ? (
                              <Loader2 size={12} className="animate-spin mr-1.5" />
                            ) : (
                              <Plus size={12} className="mr-1.5" />
                            )}
                            Create as Draft Emcee
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Add Partner */}
                <button
                  type="button"
                  onClick={() => onAddPartner(activeBattle.id, sIdx)}
                  className="w-full h-8 border border-dashed border-neutral-800 bg-neutral-900/30 text-[10px] font-bold uppercase tracking-widest text-neutral-400 hover:text-white hover:bg-neutral-800 hover:border-neutral-700 transition-all flex items-center justify-center gap-1.5 font-mono rounded-none"
                >
                  <UserPlus size={12} />
                  <span>Add Partner to {side.label} (2v2 / Tag Team)</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

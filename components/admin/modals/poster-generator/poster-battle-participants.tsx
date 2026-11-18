"use client";

import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import OrganizationDropdown from "@/components/admin/fields/organization-dropdown";
import { cn } from "@/lib/utils";
import { StagedMatchup } from "./types";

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
  onParticipantsChanged?: (updatedBattle: StagedMatchup) => void;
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
  onParticipantsChanged,
}: PosterBattleParticipantsProps) {
  const isUnjudged =
    Array.isArray(activeBattle.winner) && activeBattle.winner.includes("Unjudged");
  const isDraw =
    Array.isArray(activeBattle.winner) && activeBattle.winner.includes("Draw");

  const getSideColor = (side: string) => {
    const colors: Record<string, { text: string; border: string; bg: string; dot: string }> = {
      a: { text: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/5", dot: "bg-blue-500" },
      b: { text: "text-purple-400", border: "border-purple-500/20", bg: "bg-purple-500/5", dot: "bg-purple-500" },
      c: { text: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", dot: "bg-emerald-500" },
      d: { text: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", dot: "bg-amber-500" },
      e: { text: "text-pink-400", border: "border-pink-500/20", bg: "bg-pink-500/5", dot: "bg-pink-500" },
      f: { text: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/5", dot: "bg-cyan-500" },
    };
    return colors[side.toLowerCase()] || { text: "text-neutral-500", border: "border-neutral-800", bg: "bg-neutral-900/30", dot: "bg-neutral-700" };
  };

  return (
    <section id="battle-participants-section" className="space-y-6">
      {/* Section Header with Participant Count & Unjudged/Draw Toggles */}
      <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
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
                ? "bg-amber-500/10 border-amber-500/40 text-amber-400 hover:bg-amber-500/20 hover:text-amber-300"
                : "bg-neutral-900 border-neutral-800 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300"
            )}
          >
            {isDraw && (
              <div className="h-1.5 w-1.5 rounded-none bg-amber-400 mr-1.5 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
            )}
            {isDraw ? "Draw Selected" : "Mark as Draw"}
          </Button>
        </div>
      </div>

      {/* Sides List */}
      <div className="space-y-6">
        {activeBattle.sides.map((side, sIdx) => {
          const colors = getSideColor(side.team_side);
          const isWinner =
            Array.isArray(activeBattle.winner) && activeBattle.winner.includes(side.team_side);

          const handleToggleSideWinner = (checked: boolean) => {
            const currentWinners = Array.isArray(activeBattle.winner) ? activeBattle.winner : [];
            const newWinners = checked
              ? [...currentWinners.filter((w) => w !== "Draw" && w !== "Unjudged"), side.team_side]
              : currentWinners.filter((w) => w !== side.team_side);
            const updated = [...matchups];
            updated[activeBattleIndex].winner = newWinners.length > 0 ? newWinners : null;
            setMatchups(updated);
          };

          return (
            <div key={side.team_side} className="space-y-2.5">
              {/* Side Divider Header */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                  <div className={cn("h-1 w-1 rounded-none", colors.dot)} />
                  <h3 className={cn("text-[10px] font-bold uppercase tracking-[0.15em]", colors.text)}>
                    Side {side.team_side.toUpperCase()}
                  </h3>
                </div>
                <div className="h-px flex-1 opacity-20 bg-current" />

                <div className="flex items-center gap-1 shrink-0">
                  {side.team_side !== "a" && side.team_side !== "b" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 transition-colors rounded-none"
                      onClick={() => onRemoveSide(activeBattle.id, sIdx)}
                      title={`Remove Side ${side.team_side.toUpperCase()}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleSideWinner(!isWinner)}
                    className={cn(
                      "flex items-center justify-center h-7 px-3 rounded-none border transition-all text-[9px] font-bold uppercase tracking-widest shrink-0",
                      isWinner
                        ? "bg-green-500/10 border-green-500/40 text-green-400 shadow-[0_0_12px_rgba(34,197,94,0.05)]"
                        : "bg-neutral-900 border-neutral-800 text-neutral-600 hover:text-neutral-400 hover:border-neutral-700"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      {isWinner && <div className="h-1 w-1 rounded-none bg-green-400 animate-pulse" />}
                      Winner
                    </div>
                  </button>
                </div>
              </div>

              {/* Participants Rows */}
              <div className="space-y-3">
                {side.participants.map((p, pIdx) => {
                  const isGuest = Boolean(p.is_guest);
                  const billedAs = p.billed_as ?? (isGuest ? p.guest_name : p.raw_name) ?? "";
                  const isUnlinked = !isGuest && !p.emcee_id && Boolean(billedAs.trim());

                  return (
                    <div key={pIdx} className="space-y-1.5">
                      <div className="grid grid-cols-1 sm:grid-cols-[1.15fr,1fr,1.1fr,auto,auto] gap-3 items-end bg-neutral-900/40 p-3 rounded-none border border-neutral-800/50 group/participant relative transition-all hover:bg-neutral-800/30">
                        {/* 1. Emcee or Guest */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 px-1">
                            <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
                              {isGuest ? "Guest / Stand-In" : "Emcee"}
                            </Label>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...matchups];
                                const target = updated[activeBattleIndex].sides[sIdx].participants[pIdx];
                                if (isGuest) {
                                  target.is_guest = false;
                                  target.guest_name = undefined;
                                } else {
                                  const name = (billedAs || "").trim() || "Crowd";
                                  target.is_guest = true;
                                  target.emcee_id = "";
                                  target.emcee_name = "";
                                  target.guest_name = name;
                                  if (!target.billed_as?.trim()) target.billed_as = name;
                                  target.is_unofficial = true;
                                }
                                setMatchups(updated);
                              }}
                              className={cn(
                                "text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 border rounded-none transition-colors",
                                isGuest
                                  ? "border-amber-600/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/50"
                                  : "border-neutral-800 bg-black text-neutral-500 hover:text-neutral-200 hover:border-neutral-600"
                              )}
                            >
                              {isGuest ? "Guest ✓" : "Use Guest"}
                            </button>
                          </div>

                          {isGuest ? (
                            <>
                              <Input
                                list={`poster-guest-presets-${activeBattle.id}-${sIdx}-${pIdx}`}
                                placeholder="e.g. Crowd, Random Stand-in..."
                                className="h-9 text-xs bg-black border-amber-500/40 focus:border-amber-400 transition-colors rounded-none"
                                value={p.guest_name || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const updated = [...matchups];
                                  const target = updated[activeBattleIndex].sides[sIdx].participants[pIdx];
                                  const prevGuest = target.guest_name || "";
                                  target.guest_name = val;
                                  if (!target.billed_as?.trim() || target.billed_as === prevGuest) {
                                    target.billed_as = val;
                                    target.raw_name = val;
                                  }
                                  setMatchups(updated);
                                }}
                              />
                              <datalist id={`poster-guest-presets-${activeBattle.id}-${sIdx}-${pIdx}`}>
                                <option value="Crowd" />
                                <option value="Random Stand-in" />
                                <option value="Guest Emcee" />
                                <option value="No-Show / Solo" />
                              </datalist>
                            </>
                          ) : (
                            <EmceeDropdown
                              value={p.emcee_id || ""}
                              onValueChange={(val: string) => {
                                const updated = [...matchups];
                                updated[activeBattleIndex].sides[sIdx].participants[pIdx].emcee_id = val;
                                if (val) {
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].is_guest = false;
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].guest_name = undefined;
                                }
                                setMatchups(updated);
                                if (!val) {
                                  onParticipantsChanged?.(updated[activeBattleIndex]);
                                }
                              }}
                              onSelectOption={(emcee) => {
                                if (emcee) {
                                  const updated = [...matchups];
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].is_guest = false;
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].guest_name = undefined;
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].emcee_id = emcee.id;
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].emcee_name = emcee.stage_name || "";
                                  updated[activeBattleIndex].sides[sIdx].participants[pIdx].billed_as = emcee.stage_name || "";
                                  setMatchups(updated);
                                  onParticipantsChanged?.(updated[activeBattleIndex]);
                                }
                              }}
                              triggerClassName="h-9 bg-black border-neutral-800"
                            />
                          )}
                        </div>

                        {/* 2. Billed As */}
                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">
                            Billed As
                          </Label>
                          <Input
                            placeholder="Stage name..."
                            className="h-9 text-xs bg-black border-neutral-800 focus:border-purple-500/50 transition-colors"
                            value={billedAs}
                            onChange={(e) => {
                              const updated = [...matchups];
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].billed_as = e.target.value;
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].raw_name = e.target.value;
                              setMatchups(updated);
                            }}
                          />
                        </div>

                        {/* 3. Representing Organization */}
                        <div className="space-y-1.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">
                            Representing
                          </Label>
                          <OrganizationDropdown
                            value={p.representing_organization_id || ""}
                            onValueChange={(val: string) => {
                              const updated = [...matchups];
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].representing_organization_id = val || null;
                              setMatchups(updated);
                            }}
                            triggerClassName="h-9 bg-black border-neutral-800"
                          />
                        </div>

                        {/* 4. Type (Official / Unofficial) */}
                        <div className="flex flex-col gap-1.5 pb-0.5">
                          <Label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest px-1">
                            Type
                          </Label>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...matchups];
                              const current = Boolean(updated[activeBattleIndex].sides[sIdx].participants[pIdx].is_unofficial);
                              updated[activeBattleIndex].sides[sIdx].participants[pIdx].is_unofficial = !current;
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

                        {/* 5. Remove Participant */}
                        <div className="flex items-center justify-end pb-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-neutral-600 hover:text-neutral-400 hover:bg-purple-400/10 rounded-none transition-all"
                            onClick={() => onRemoveParticipant(activeBattle.id, sIdx, pIdx)}
                            disabled={side.participants.length <= 1 && (side.team_side === "a" || side.team_side === "b")}
                          >
                            <X size={14} />
                          </Button>
                        </div>
                      </div>

                      {/* Unlinked Notice with 1-Click Draft Creation */}
                      {isUnlinked && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-none text-xs text-amber-300">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold uppercase tracking-wider text-[9px] bg-amber-500/20 px-1.5 py-0.5 border border-amber-500/30 shrink-0">
                              Unlinked Emcee
                            </span>
                            <span className="truncate text-xs text-amber-200">
                              No archive record linked for &ldquo;{billedAs}&rdquo;
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const updated = [...matchups];
                                const target = updated[activeBattleIndex].sides[sIdx].participants[pIdx];
                                target.is_guest = true;
                                target.emcee_id = "";
                                target.emcee_name = "";
                                target.guest_name = billedAs.trim() || "Crowd";
                                target.is_unofficial = true;
                                setMatchups(updated);
                              }}
                              className="h-7 px-2.5 text-[10px] font-bold uppercase tracking-wider border-amber-600/60 bg-amber-950/30 text-amber-200 hover:bg-amber-950/60 hover:text-white rounded-none transition-colors"
                            >
                              Set as Guest
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isDrafting === `${activeBattle.id}-s${sIdx}-p${pIdx}`}
                              onClick={() =>
                                onQuickCreateDraft(
                                  activeBattle.id,
                                  sIdx,
                                  pIdx,
                                  billedAs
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
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Add Participant to Side Button */}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-10 border-dashed border-neutral-800 bg-transparent text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/50 hover:border-neutral-700 transition-all group/add rounded-none"
                  onClick={() => onAddPartner(activeBattle.id, sIdx)}
                >
                  <Plus size={14} className="mr-2 text-neutral-600 group-hover/add:text-neutral-400" />
                  Add Participant to Side {side.team_side.toUpperCase()}
                </Button>
              </div>
            </div>
          );
        })}

        {/* Add New Side Button */}
        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-4 text-[10px] font-bold uppercase tracking-widest text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900 border border-transparent hover:border-neutral-800 rounded-none flex items-center gap-1.5"
            onClick={() => onAddSide(activeBattle.id)}
          >
            <Plus size={14} />
            Add New Side
          </Button>
        </div>
      </div>
    </section>
  );
}

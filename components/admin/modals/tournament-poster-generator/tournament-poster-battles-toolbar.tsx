"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, Link2, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStagedBattleTitle } from "../poster-generator/types";
import type { StagedTournamentMatchup } from "./types";

interface TournamentPosterBattlesToolbarProps {
  availableStages: string[];
  roundFilter: string;
  matchups: StagedTournamentMatchup[];
  displayedMatchups: StagedTournamentMatchup[];
  activeBattle: StagedTournamentMatchup | null;
  currentFilteredIndex: number;
  detectedExistingBattlesCount: number;
  highConfidenceMatchCount: number;
  linkedBattlesCount: number;
  onFilterRound: (stage: string) => void;
  onSelectBattle: (battleId: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onAddNewBattle: () => void;
  onDeleteBattle: (battleId: string) => void;
  onBulkLinkHighConfidence: () => void;
  onBulkCreateAll: () => void;
}

export function TournamentPosterBattlesToolbar({
  availableStages,
  roundFilter,
  matchups,
  displayedMatchups,
  activeBattle,
  currentFilteredIndex,
  detectedExistingBattlesCount,
  highConfidenceMatchCount,
  linkedBattlesCount,
  onFilterRound,
  onSelectBattle,
  onNext,
  onPrev,
  onAddNewBattle,
  onDeleteBattle,
  onBulkLinkHighConfidence,
  onBulkCreateAll,
}: TournamentPosterBattlesToolbarProps) {
  return (
    <div className="shrink-0">
      {/* Round Filter Strip */}
      {availableStages.length > 1 && (
        <div className="border-b border-neutral-800 px-6 py-2 bg-neutral-950 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => onFilterRound("all")}
            className={cn(
              "h-7 px-2.5 text-[10px] font-mono uppercase tracking-wider border rounded-none transition-colors shrink-0 flex items-center gap-1.5",
              roundFilter === "all"
                ? "border-purple-500 bg-neutral-900 text-white font-semibold"
                : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-900"
            )}
          >
            <span>All Rounds</span>
            <span className="text-[9px] px-1 bg-neutral-800 text-neutral-300">
              {matchups.length}
            </span>
          </button>

          {availableStages.map((stage) => {
            const count = matchups.filter(
              (m) => (m.tournament_stage || "Unassigned").trim() === stage
            ).length;
            const isActive = roundFilter === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => onFilterRound(stage)}
                className={cn(
                  "h-7 px-2.5 text-[10px] font-mono uppercase tracking-wider border rounded-none transition-colors shrink-0 flex items-center gap-1.5",
                  isActive
                    ? "border-purple-500 bg-neutral-900 text-white font-semibold"
                    : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-900"
                )}
              >
                <span>{stage}</span>
                <span className="text-[9px] px-1 bg-neutral-800 text-neutral-300">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Battle Selector & Stepper Row */}
      <div className="border-b border-neutral-800 px-6 py-2 bg-neutral-950 flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Select value={activeBattle?.id || ""} onValueChange={onSelectBattle}>
            <SelectTrigger className="h-8 flex-1 min-w-[200px] max-w-md border-neutral-800 bg-neutral-900 text-xs text-neutral-200 rounded-none truncate">
              <SelectValue placeholder="Select matchup..." />
            </SelectTrigger>
            <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200 max-h-72">
              {displayedMatchups.map((m) => {
                const isResolved = m.sides.every(
                  (s) =>
                    s.participants.length > 0 &&
                    s.participants.every((p) => Boolean(p.emcee_id))
                );
                const isLinked = m.action_mode === "link";
                const isSkipped = m.action_mode === "skip";

                return (
                  <SelectItem key={m.id} value={m.id} className="text-xs">
                    <div className="flex items-center gap-2 truncate">
                      {m.is_tbd ? (
                        <span className="px-1 py-0.2 text-[9px] font-mono font-bold uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                          TBD
                        </span>
                      ) : isLinked ? (
                        <span className="px-1 py-0.2 text-[9px] font-mono font-bold uppercase bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 shrink-0">
                          LINK
                        </span>
                      ) : isSkipped ? (
                        <span className="px-1 py-0.2 text-[9px] font-mono font-bold uppercase bg-neutral-800 text-neutral-500 border border-neutral-700 shrink-0">
                          SKIP
                        </span>
                      ) : (
                        <div
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isResolved ? "bg-green-400" : "bg-amber-400"
                          }`}
                        />
                      )}
                      <span className="font-mono text-neutral-500 shrink-0">
                        {m.tournament_stage} #{m.match_number}
                      </span>
                      <span
                        className={`truncate ${
                          isSkipped ? "line-through text-neutral-500" : ""
                        }`}
                      >
                        {getStagedBattleTitle(m)}
                      </span>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <div className="flex items-center border border-neutral-800 bg-neutral-900 shrink-0">
            <button
              type="button"
              disabled={currentFilteredIndex <= 0}
              onClick={onPrev}
              className="h-8 w-7 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Previous Matchup"
            >
              <ChevronLeft size={13} />
            </button>
            <span className="text-[10px] font-mono text-neutral-400 px-2 min-w-[45px] text-center select-none whitespace-nowrap">
              {displayedMatchups.length > 0
                ? `${currentFilteredIndex + 1} / ${displayedMatchups.length}`
                : "0 / 0"}
            </span>
            <button
              type="button"
              disabled={currentFilteredIndex >= displayedMatchups.length - 1}
              onClick={onNext}
              className="h-8 w-7 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Next Matchup"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={onAddNewBattle}
            className="h-8 w-8 flex items-center justify-center border border-neutral-800 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-white rounded-none shrink-0 transition-colors"
            title="Add new matchup"
          >
            <Plus size={14} />
          </button>
        </div>

        {activeBattle && (
          <button
            type="button"
            onClick={() => onDeleteBattle(activeBattle.id)}
            className="h-8 w-8 flex items-center justify-center border border-red-900/40 bg-red-950/10 text-red-400 hover:bg-red-900/30 hover:text-red-200 hover:border-red-700 rounded-none shrink-0 transition-colors"
            title="Remove this matchup"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {/* Existing Battle Bulk Reconciliation Strip */}
      {detectedExistingBattlesCount > 0 && (
        <div className="border-b border-neutral-800 px-6 py-1.5 bg-cyan-950/20 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-300">
            <Link2 size={12} className="shrink-0" />
            <span>
              {detectedExistingBattlesCount} existing{" "}
              {detectedExistingBattlesCount === 1 ? "battle" : "battles"} matched
              across events ({linkedBattlesCount} linked)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {highConfidenceMatchCount > 0 && (
              <button
                type="button"
                onClick={onBulkLinkHighConfidence}
                className="text-[10px] font-mono uppercase tracking-wider px-2 py-1 border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 transition-colors"
              >
                Link All High-Confidence ({highConfidenceMatchCount})
              </button>
            )}
            <button
              type="button"
              onClick={onBulkCreateAll}
              className="text-[10px] font-mono uppercase tracking-wider px-2 py-1 border border-neutral-700 bg-neutral-900 text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              Create All New
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

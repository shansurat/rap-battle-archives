"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, Link2, Plus, Trash2 } from "lucide-react";
import { StagedMatchup, getStagedBattleTitle } from "./types";

interface PosterBattlesToolbarProps {
  isSplit: boolean;
  days: Array<{ day_label: string; date: string }>;
  matchups: StagedMatchup[];
  displayedMatchups: StagedMatchup[];
  activeBattle: StagedMatchup | null;
  currentFilteredIndex: number;
  battlesDayFilter: string;
  detectedExistingBattlesCount: number;
  highConfidenceMatchCount: number;
  linkedBattlesCount: number;
  onFilterDay: (day: string) => void;
  onSelectBattle: (battleId: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onAddNewBattle: () => void;
  onDeleteBattle: (battleId: string) => void;
  onBulkLinkHighConfidence: () => void;
  onBulkCreateAll: () => void;
}

export function PosterBattlesToolbar({
  isSplit,
  days,
  matchups,
  displayedMatchups,
  activeBattle,
  currentFilteredIndex,
  battlesDayFilter,
  detectedExistingBattlesCount,
  highConfidenceMatchCount,
  linkedBattlesCount,
  onFilterDay,
  onSelectBattle,
  onNext,
  onPrev,
  onAddNewBattle,
  onDeleteBattle,
  onBulkLinkHighConfidence,
  onBulkCreateAll,
}: PosterBattlesToolbarProps) {
  return (
    <div className="shrink-0">
      <div className="border-b border-neutral-800 px-6 py-2 bg-neutral-950 flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* 1. Day Filter (Only shown when event is split into multi-days) */}
          {isSplit && (
            <Select value={battlesDayFilter} onValueChange={onFilterDay}>
              <SelectTrigger className="h-8 w-[125px] border-neutral-800 bg-neutral-900 text-xs text-neutral-200 shrink-0 rounded-none">
                <SelectValue placeholder="Filter Day" />
              </SelectTrigger>
              <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200">
                <SelectItem value="all">All Days ({matchups.length})</SelectItem>
                {days.map((d) => {
                  const count = matchups.filter(
                    (m) => (m.day_label || "").toLowerCase() === d.day_label.toLowerCase()
                  ).length;
                  return (
                    <SelectItem key={d.day_label} value={d.day_label}>
                      {d.day_label} ({count})
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}

          {/* 2. Battle Dropdown */}
          <Select value={activeBattle?.id || ""} onValueChange={onSelectBattle}>
            <SelectTrigger className="h-8 flex-1 min-w-[200px] max-w-sm border-neutral-800 bg-neutral-900 text-xs text-neutral-200 rounded-none truncate">
              <SelectValue placeholder="Select battle..." />
            </SelectTrigger>
            <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200 max-h-72">
              {displayedMatchups.map((m) => {
                const globalIndex = matchups.findIndex((orig) => orig.id === m.id);
                const isResolved = m.sides.every((s) =>
                  s.participants.every((p) => Boolean(p.emcee_id))
                );
                const isLinked = m.action_mode === "link";
                const isSkipped = m.action_mode === "skip";

                return (
                  <SelectItem key={m.id} value={m.id} className="text-xs">
                    <div className="flex items-center gap-2 truncate">
                      {isLinked ? (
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
                      <span className="font-mono text-neutral-500 shrink-0">#{globalIndex + 1}</span>
                      <span className={`truncate ${isSkipped ? "line-through text-neutral-500" : ""}`}>
                        {getStagedBattleTitle(m)}
                      </span>
                      {isSplit && m.day_label && (
                        <span className="text-[10px] font-mono text-neutral-500 shrink-0">
                          ({m.day_label})
                        </span>
                      )}
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          {/* 3. Stepper (< X of Y >) */}
          <div className="flex items-center border border-neutral-800 bg-neutral-900 shrink-0">
            <button
              type="button"
              disabled={currentFilteredIndex <= 0}
              onClick={onPrev}
              className="h-8 w-7 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Previous Battle"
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
              title="Next Battle"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          {/* 4. Add Battle Button (Minimalist Square '+', No Text) */}
          <button
            type="button"
            onClick={onAddNewBattle}
            className="h-8 w-8 flex items-center justify-center border border-neutral-800 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-white rounded-none shrink-0 transition-colors"
            title="Add new battle"
          >
            <Plus size={14} />
          </button>
        </div>

        {/* 5. Delete Battle Button (Minimalist Square Icon, No Text) */}
        {activeBattle && (
          <button
            type="button"
            onClick={() => onDeleteBattle(activeBattle.id)}
            className="h-8 w-8 rounded-none border border-red-900/40 bg-red-950/10 text-red-400 hover:bg-red-900/30 hover:text-red-200 hover:border-red-700 transition-colors flex items-center justify-center shrink-0"
            title="Delete this battle"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {/* Compact Bulk Reconciliation Strip (Only when 2+ battles have existing DB matches) */}
      {detectedExistingBattlesCount >= 2 && (
        <div className="border-b border-neutral-800 px-6 py-1.5 bg-neutral-950/90 flex items-center justify-between gap-3 text-[11px] font-mono">
          <div className="flex items-center gap-2 text-neutral-400 min-w-0 truncate">
            <Link2 size={12} className="text-cyan-400 shrink-0" />
            <span className="truncate">
              <strong className="text-neutral-200">{detectedExistingBattlesCount}</strong> existing
              battle matches found{" "}
              <span className="text-neutral-500">({linkedBattlesCount} linked)</span>
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {highConfidenceMatchCount > 0 && (
              <button
                type="button"
                onClick={onBulkLinkHighConfidence}
                className="text-cyan-400 hover:text-cyan-300 hover:underline transition-colors"
              >
                Link All Matched ({highConfidenceMatchCount})
              </button>
            )}
            <button
              type="button"
              onClick={onBulkCreateAll}
              className="text-neutral-400 hover:text-neutral-200 hover:underline transition-colors"
            >
              Create All New
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

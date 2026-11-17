"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { StagedMatchup } from "./types";

interface PosterBattlesToolbarProps {
  isSplit: boolean;
  days: Array<{ day_label: string; date: string }>;
  matchups: StagedMatchup[];
  displayedMatchups: StagedMatchup[];
  activeBattle: StagedMatchup | null;
  currentFilteredIndex: number;
  battlesDayFilter: string;
  onFilterDay: (day: string) => void;
  onSelectBattle: (battleId: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onAddNewBattle: () => void;
  onDeleteBattle: (battleId: string) => void;
}

export function PosterBattlesToolbar({
  isSplit,
  days,
  matchups,
  displayedMatchups,
  activeBattle,
  currentFilteredIndex,
  battlesDayFilter,
  onFilterDay,
  onSelectBattle,
  onNext,
  onPrev,
  onAddNewBattle,
  onDeleteBattle,
}: PosterBattlesToolbarProps) {
  return (
    <div className="border-b border-neutral-800 px-6 py-2.5 bg-neutral-900/70 shrink-0 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        {/* 1. Day Filter (Only shown when event is split into multi-days) */}
        {isSplit && (
          <Select value={battlesDayFilter} onValueChange={onFilterDay}>
            <SelectTrigger className="h-9 w-[130px] border-neutral-800 bg-neutral-900 text-xs text-neutral-200 shrink-0 rounded-none">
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
          <SelectTrigger className="h-9 flex-1 min-w-[200px] max-w-sm border-neutral-800 bg-neutral-900 text-xs text-neutral-200 rounded-none truncate">
            <SelectValue placeholder="Select battle..." />
          </SelectTrigger>
          <SelectContent className="z-[130] rounded-none border-neutral-800 bg-neutral-950 text-neutral-200 max-h-72">
            {displayedMatchups.map((m) => {
              const globalIndex = matchups.findIndex((orig) => orig.id === m.id);
              const isResolved = m.sides.every((s) =>
                s.participants.every((p) => Boolean(p.emcee_id))
              );
              return (
                <SelectItem key={m.id} value={m.id} className="text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <div
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isResolved ? "bg-green-400" : "bg-amber-400"
                      }`}
                    />
                    <span className="font-mono text-neutral-500 shrink-0">#{globalIndex + 1}</span>
                    <span className="truncate">{m.name || "Untitled Battle"}</span>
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
            className="h-9 w-8 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Previous Battle"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="text-[11px] font-mono text-neutral-400 px-2 min-w-[50px] text-center select-none whitespace-nowrap">
            {displayedMatchups.length > 0
              ? `${currentFilteredIndex + 1} / ${displayedMatchups.length}`
              : "0 / 0"}
          </span>
          <button
            type="button"
            disabled={currentFilteredIndex >= displayedMatchups.length - 1}
            onClick={onNext}
            className="h-9 w-8 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Next Battle"
          >
            <ChevronRight size={14} />
          </button>
        </div>

        {/* 4. Add Battle Button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAddNewBattle}
          className="h-9 px-2.5 text-xs font-mono border-neutral-800 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-white rounded-none shrink-0"
          title="Add new battle"
        >
          <Plus size={13} className="mr-1" />
          <span>Add</span>
        </Button>
      </div>

      {/* 5. Delete Battle Button (Right Aligned with Red Accent) */}
      {activeBattle && (
        <button
          type="button"
          onClick={() => onDeleteBattle(activeBattle.id)}
          className="h-9 px-3 rounded-none border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 transition-colors text-xs font-mono flex items-center gap-1.5 shrink-0"
          title="Delete this battle"
        >
          <Trash2 size={13} />
          <span>Delete Battle</span>
        </button>
      )}
    </div>
  );
}

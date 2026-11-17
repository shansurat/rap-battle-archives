"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import DatepickerField from "@/components/admin/fields/datepicker-field";
import { StagedMatchup, slugify } from "./types";

interface PosterDayDetailsFormProps {
  dayIndex: number;
  days: Array<{ day_label: string; date: string }>;
  setDays: (val: Array<{ day_label: string; date: string }>) => void;
  eventName: string;
  slug: string;
  matchups: StagedMatchup[];
  onRemoveDay: (dayIndex: number) => void;
  onViewInFightCard: (dayLabel: string) => void;
  setYear: (val: number | "") => void;
}

export function PosterDayDetailsForm({
  dayIndex,
  days,
  setDays,
  eventName,
  slug,
  matchups,
  onRemoveDay,
  onViewInFightCard,
  setYear,
}: PosterDayDetailsFormProps) {
  const currentDay = days[dayIndex];

  if (!currentDay) {
    return (
      <div className="max-w-3xl mx-auto w-full px-6 py-12 text-center text-neutral-500 text-sm">
        Selected day not found.
      </div>
    );
  }

  const assignedBattlesCount = matchups.filter(
    (m) => (m.day_label || "").toLowerCase() === currentDay.day_label.toLowerCase()
  ).length;

  return (
    <div className="max-w-3xl mx-auto w-full px-6 py-6 space-y-6">
      <div className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-6 rounded-none">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-purple-400 font-bold">
              Configuring Sub-Event: {currentDay.day_label}
            </span>
            <p className="text-[11px] text-neutral-500 font-mono mt-0.5">
              Child record: &ldquo;{eventName || "Event"} - {currentDay.day_label}&rdquo;
            </p>
          </div>

          {days.length > 1 && (
            <button
              type="button"
              onClick={() => onRemoveDay(dayIndex)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 transition-colors text-xs font-mono"
            >
              <Trash2 size={13} />
              <span>Remove Day</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Day Label</Label>
            <Input
              value={currentDay.day_label}
              onChange={(e) => {
                const updated = [...days];
                updated[dayIndex].day_label = e.target.value;
                setDays(updated);
              }}
              placeholder="e.g. Day 1"
              className="h-11 bg-neutral-900 border-neutral-800 text-white text-sm rounded-none font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Sub-Event Date</Label>
            <DatepickerField
              value={currentDay.date}
              onChange={(d) => {
                const updated = [...days];
                updated[dayIndex].date = d;
                setDays(updated);
                if (d && dayIndex === 0) {
                  const yr = new Date(d).getFullYear();
                  if (!Number.isNaN(yr)) setYear(yr);
                }
              }}
              placeholder="Select day date..."
            />
          </div>

          {/* Sub-Event Name Preview */}
          <div className="space-y-1.5">
            <Label className="text-neutral-400 text-xs font-mono">
              Generated Child Event Name
            </Label>
            <Input
              value={`${eventName || "Event"} - ${currentDay.day_label}`}
              disabled
              className="h-11 bg-neutral-950 border-neutral-800 text-neutral-400 text-xs rounded-none font-mono disabled:opacity-80"
            />
          </div>

          {/* Sub-Event Slug Preview */}
          <div className="space-y-1.5">
            <Label className="text-neutral-400 text-xs font-mono">
              Generated Child Event Slug
            </Label>
            <Input
              value={`/events/${slug || "event"}-${slugify(currentDay.day_label)}`}
              disabled
              className="h-11 bg-neutral-950 border-neutral-800 text-neutral-400 text-xs rounded-none font-mono disabled:opacity-80"
            />
          </div>
        </div>

        {/* Battles Assigned Summary */}
        <div className="pt-3 border-t border-neutral-800/80 flex items-center justify-between text-xs text-neutral-400">
          <span>
            Battles scheduled on {currentDay.day_label}:{" "}
            <strong className="text-white font-mono">{assignedBattlesCount}</strong>
          </span>

          <button
            type="button"
            onClick={() => onViewInFightCard(currentDay.day_label)}
            className="text-purple-400 hover:text-purple-300 underline font-mono text-[11px]"
          >
            View in Fight Card &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

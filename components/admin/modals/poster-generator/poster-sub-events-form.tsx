"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import DatepickerField from "@/components/admin/fields/datepicker-field";
import { StagedMatchup, slugify } from "./types";

interface PosterSubEventsFormProps {
  isSplit: boolean;
  setIsSplit: (val: boolean) => void;
  singleDate: string;
  days: Array<{ day_label: string; date: string }>;
  setDays: (val: Array<{ day_label: string; date: string }>) => void;
  activeEventDayTab: number;
  setActiveEventDayTab: React.Dispatch<React.SetStateAction<number>>;
  matchups: StagedMatchup[];
  eventName: string;
  slug: string;
  setYear: (val: number | "") => void;
  onViewInFightCard: (dayLabel: string) => void;
}

export function PosterSubEventsForm({
  isSplit,
  setIsSplit,
  singleDate,
  days,
  setDays,
  activeEventDayTab,
  setActiveEventDayTab,
  matchups,
  eventName,
  slug,
  setYear,
  onViewInFightCard,
}: PosterSubEventsFormProps) {
  return (
    <div className="mx-auto w-full px-6 py-5 space-y-8">
      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Schedule & Sub-Events</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Configure whether this event spans multiple days. Multi-day events create child
            sub-event records linked to this parent event.
          </p>
        </div>

        {/* Schedule Mode Selector */}
        <div className="space-y-2">
          <Label className="text-neutral-300 text-sm">Schedule Mode</Label>
          <div className="flex items-center border border-neutral-800 bg-neutral-900/60 rounded-none h-11 p-1 max-w-sm">
            <button
              type="button"
              onClick={() => setIsSplit(false)}
              className={`flex-1 h-full text-xs font-semibold rounded-none transition-colors ${
                !isSplit
                  ? "bg-white text-black shadow-xs"
                  : "text-neutral-400 hover:text-white hover:bg-neutral-800"
              }`}
            >
              Single Day
            </button>
            <button
              type="button"
              onClick={() => setIsSplit(true)}
              className={`flex-1 h-full text-xs font-semibold rounded-none transition-colors ${
                isSplit
                  ? "bg-white text-black shadow-xs"
                  : "text-neutral-400 hover:text-white hover:bg-neutral-800"
              }`}
            >
              Split Multi-Day
            </button>
          </div>
        </div>

        {!isSplit ? (
          <div className="border border-neutral-800 bg-neutral-900/30 p-5 rounded-none space-y-3">
            <h3 className="text-sm font-semibold text-neutral-200">Single Day Event</h3>
            <p className="text-xs text-neutral-400">
              This event takes place on a single date (configured in the{" "}
              <strong>Event Itself</strong> tab as <em>{singleDate || "unset"}</em>). All battles
              are assigned to this parent event directly.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsSplit(true)}
              className="rounded-none border-neutral-700 text-xs font-mono"
            >
              <Plus size={12} className="mr-1.5" />
              Split into Multi-Day Event
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Day Tabs Strip */}
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {days.map((d, di) => {
                  const dayBattleCount = matchups.filter(
                    (m) => (m.day_label || "").toLowerCase() === d.day_label.toLowerCase()
                  ).length;

                  return (
                    <button
                      key={di}
                      type="button"
                      onClick={() => setActiveEventDayTab(di)}
                      className={`px-3 py-1.5 text-xs font-mono rounded-none border transition-colors flex items-center gap-2 ${
                        activeEventDayTab === di
                          ? "border-purple-500 bg-neutral-900 text-white font-semibold"
                          : "border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-white hover:bg-neutral-800"
                      }`}
                    >
                      <span>{d.day_label || `Day ${di + 1}`}</span>
                      {d.date && (
                        <span className="text-[10px] text-neutral-500 font-sans">({d.date})</span>
                      )}
                      <span className="text-[9px] px-1.5 py-0.2 bg-neutral-800 text-neutral-300 font-mono">
                        {dayBattleCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextNum = days.length + 1;
                  const newDays = [...days, { day_label: `Day ${nextNum}`, date: "" }];
                  setDays(newDays);
                  setActiveEventDayTab(newDays.length - 1);
                }}
                className="text-xs text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center gap-1.5 px-2.5 py-1 border border-dashed border-neutral-700 rounded-none transition-colors font-mono shrink-0"
              >
                <Plus size={12} /> Add Day
              </button>
            </div>

            {/* Active Sub-Event / Day Configuration Card */}
            {days[activeEventDayTab] && (
              <div className="border border-neutral-800 bg-neutral-900/40 p-5 space-y-5 rounded-none">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
                  <div>
                    <span className="text-xs font-mono uppercase tracking-wider text-purple-400 font-bold">
                      Configuring Sub-Event: {days[activeEventDayTab].day_label}
                    </span>
                    <p className="text-[11px] text-neutral-500 font-mono mt-0.5">
                      Child record: &ldquo;{eventName || "Event"} -{" "}
                      {days[activeEventDayTab].day_label}&rdquo;
                    </p>
                  </div>

                  {days.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = days.filter((_, i) => i !== activeEventDayTab);
                        setDays(updated);
                        setActiveEventDayTab((prev) =>
                          Math.max(0, Math.min(prev, updated.length - 1))
                        );
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-none border border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40 hover:text-red-200 hover:border-red-700 transition-colors text-xs font-mono"
                    >
                      <Trash2 size={12} /> Remove Day
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <Label className="text-neutral-300 text-sm">Day Label</Label>
                    <Input
                      value={days[activeEventDayTab].day_label}
                      onChange={(e) => {
                        const updated = [...days];
                        updated[activeEventDayTab].day_label = e.target.value;
                        setDays(updated);
                      }}
                      placeholder="e.g. Day 1"
                      className="h-11 bg-neutral-900 border-neutral-800 text-white text-sm rounded-none font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-neutral-300 text-sm">Sub-Event Date</Label>
                    <DatepickerField
                      value={days[activeEventDayTab].date}
                      onChange={(d) => {
                        const updated = [...days];
                        updated[activeEventDayTab].date = d;
                        setDays(updated);
                        if (d && activeEventDayTab === 0) {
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
                      value={`${eventName || "Event"} - ${days[activeEventDayTab].day_label}`}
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
                      value={`/events/${slug || "event"}-${slugify(days[activeEventDayTab].day_label)}`}
                      disabled
                      className="h-11 bg-neutral-950 border-neutral-800 text-neutral-400 text-xs rounded-none font-mono disabled:opacity-80"
                    />
                  </div>
                </div>

                {/* Battles Assigned Summary */}
                <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-xs text-neutral-400">
                  <span>
                    Battles scheduled on {days[activeEventDayTab].day_label}:{" "}
                    <strong className="text-white">
                      {
                        matchups.filter(
                          (m) =>
                            (m.day_label || "").toLowerCase() ===
                            days[activeEventDayTab].day_label.toLowerCase()
                        ).length
                      }
                    </strong>
                  </span>

                  <button
                    type="button"
                    onClick={() => onViewInFightCard(days[activeEventDayTab].day_label)}
                    className="text-purple-400 hover:text-purple-300 underline font-mono text-[11px]"
                  >
                    View in Fight Card &rarr;
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArchivePosterTooltip,
  ArchivePosterTooltipProvider,
} from "@/components/archive";
import { cn, formatDate } from "@/lib/utils";
import type {
  EmceeBattleItem,
  EmceeBattleOutcome,
  EmceeYearActivity,
} from "../types";
import { MatchupText } from "./MatchupText";

type ContribBucket =
  | "win"
  | "loss"
  | "draw"
  | "promo"
  | "tryout"
  | "upcoming"
  | "unjudged";

interface OutcomeStyleConfig {
  bucket: ContribBucket;
  label: string;
  squareClass: string;
  tooltipMetaClass: string;
  alwaysInLegend?: boolean;
}

const OUTCOME_STYLES: Record<ContribBucket, OutcomeStyleConfig> = {
  win: {
    bucket: "win",
    label: "Win",
    squareClass: "bg-emerald-500 border border-emerald-400/30",
    tooltipMetaClass: "text-emerald-400",
    alwaysInLegend: true,
  },
  loss: {
    bucket: "loss",
    label: "Loss",
    squareClass: "bg-red-500/85 border border-red-400/25",
    tooltipMetaClass: "text-red-400",
    alwaysInLegend: true,
  },
  draw: {
    bucket: "draw",
    label: "Draw",
    squareClass: "bg-sky-400/80 border border-sky-300/30",
    tooltipMetaClass: "text-sky-300",
  },
  promo: {
    bucket: "promo",
    label: "Promo",
    squareClass: "bg-violet-500/85 border border-violet-400/30",
    tooltipMetaClass: "text-violet-300",
    alwaysInLegend: true,
  },
  tryout: {
    bucket: "tryout",
    label: "Tryout",
    squareClass: "bg-amber-500/80 border border-amber-400/30",
    tooltipMetaClass: "text-amber-300",
  },
  upcoming: {
    bucket: "upcoming",
    label: "Upcoming",
    squareClass: "bg-amber-500/20 border border-amber-400/80",
    tooltipMetaClass: "text-amber-400",
  },
  unjudged: {
    bucket: "unjudged",
    label: "Unjudged",
    squareClass: "bg-neutral-600/85 border border-neutral-500/25",
    tooltipMetaClass: "text-neutral-300",
    alwaysInLegend: true,
  },
};

const LEGEND_ORDER: ContribBucket[] = [
  "win",
  "loss",
  "draw",
  "promo",
  "tryout",
  "upcoming",
  "unjudged",
];

function toContribBucket(outcome: EmceeBattleOutcome): ContribBucket {
  if (outcome === "unofficial") return "unjudged";
  return outcome;
}

function chunkIntoColumns<T>(items: T[], maxRows: number): T[][] {
  if (items.length === 0) return [];
  const cols: T[][] = [];
  for (let i = 0; i < items.length; i += maxRows) {
    cols.push(items.slice(i, i + maxRows));
  }
  return cols;
}

interface YearColumnGroup {
  key: string;
  year: number | null;
  shortLabel: string;
  battles: EmceeBattleItem[];
  subColumns: EmceeBattleItem[][];
}

interface BattleContribGridProps {
  battles: EmceeBattleItem[];
  activityByYear: EmceeYearActivity[];
  onSelectYear: (year: string) => void;
}

export function BattleContribGrid({
  battles,
  activityByYear,
  onSelectYear,
}: BattleContribGridProps) {
  const [highlightedBucket, setHighlightedBucket] =
    useState<ContribBucket | null>(null);

  const { yearGroups, presentBuckets, peakYearEntry } = useMemo(() => {
    const byYear = new Map<number, EmceeBattleItem[]>();
    const undated: EmceeBattleItem[] = [];
    const buckets = new Set<ContribBucket>();

    const chronologicalAsc = [...battles].sort(
      (a, b) => a.effectiveDateMs - b.effectiveDateMs
    );

    for (const battle of chronologicalAsc) {
      buckets.add(toContribBucket(battle.outcome));
      if (typeof battle.yearInt === "number" && battle.yearInt > 0) {
        const list = byYear.get(battle.yearInt) || [];
        list.push(battle);
        byYear.set(battle.yearInt, list);
      } else {
        undated.push(battle);
      }
    }

    const yearsList =
      activityByYear.length > 0
        ? activityByYear.map((a) => a.year)
        : Array.from(byYear.keys()).sort((a, b) => a - b);

    const groups: YearColumnGroup[] = yearsList.map((y) => {
      const yearBattles = byYear.get(y) || [];
      return {
        key: String(y),
        year: y,
        shortLabel: String(y).slice(-2),
        battles: yearBattles,
        subColumns: chunkIntoColumns(yearBattles, 5),
      };
    });

    if (undated.length > 0) {
      groups.push({
        key: "undated",
        year: null,
        shortLabel: "—",
        battles: undated,
        subColumns: chunkIntoColumns(undated, 5),
      });
    }

    const peak = groups.reduce<{ year: number; count: number } | null>(
      (best, g) => {
        if (g.year === null || g.battles.length === 0) return best;
        if (!best || g.battles.length > best.count) {
          return { year: g.year, count: g.battles.length };
        }
        if (g.battles.length === best.count && g.year > best.year) {
          return { year: g.year, count: g.battles.length };
        }
        return best;
      },
      null
    );

    return {
      yearGroups: groups,
      presentBuckets: buckets,
      peakYearEntry: peak,
    };
  }, [battles, activityByYear]);

  if (battles.length === 0) return null;

  const visibleLegend = LEGEND_ORDER.filter(
    (bucket) =>
      OUTCOME_STYLES[bucket].alwaysInLegend || presentBuckets.has(bucket)
  );

  return (
    <section
      data-testid="emcee-battle-contrib-grid"
      className="flex flex-col gap-4 bg-card/50 border border-border/40 p-5 rounded-none"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
          Battle Activity
        </h2>
        {peakYearEntry && yearGroups.length >= 2 && (
          <span className="text-[10px] font-mono text-muted-foreground/75 tabular-nums">
            Peak: {peakYearEntry.year} · {peakYearEntry.count}{" "}
            {peakYearEntry.count === 1 ? "battle" : "battles"}
          </span>
        )}
      </div>

      {/* GitHub-Style Year-Grouped Square Matrix */}
      <ArchivePosterTooltipProvider delayDuration={60} skipDelayDuration={150}>
        <div className="overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <div className="inline-flex items-end gap-2.5 sm:gap-3 min-w-full pt-1">
            {yearGroups.map((group) => {
              const isEmptyYear = group.battles.length === 0;

              return (
                <div
                  key={group.key}
                  className="flex flex-col items-center gap-2 shrink-0"
                >
                  {isEmptyYear ? (
                    <div
                      data-testid={`contrib-gap-year-${group.key}`}
                      title={`${group.year}: 0 battles`}
                      aria-label={`${group.year}: 0 battles`}
                      className="w-[13px] h-[13px] sm:w-[14px] sm:h-[14px] bg-neutral-900/90 border border-neutral-800/70 rounded-none"
                    />
                  ) : (
                    <div className="flex items-end gap-[3px]">
                      {group.subColumns.map((col, colIdx) => (
                        <div
                          key={`${group.key}-c-${colIdx}`}
                          className="flex flex-col-reverse gap-[3px]"
                        >
                          {col.map((battle) => {
                            const bucket = toContribBucket(battle.outcome);
                            const style = OUTCOME_STYLES[bucket];
                            const isDimmed =
                              highlightedBucket !== null &&
                              highlightedBucket !== bucket;

                            const outcomeDetail =
                              battle.outcome === "unofficial"
                                ? "Unofficial"
                                : battle.scoreLabel &&
                                    (battle.outcome === "win" ||
                                      battle.outcome === "loss" ||
                                      battle.outcome === "draw")
                                  ? `${style.label} ${battle.scoreLabel}`
                                  : style.label;

                            const contextSuffix = [
                              battle.eventName,
                              battle.effectiveDate
                                ? formatDate(battle.effectiveDate)
                                : battle.yearInt
                                  ? String(battle.yearInt)
                                  : null,
                            ]
                              .filter(Boolean)
                              .join(" · ");

                            return (
                              <ArchivePosterTooltip
                                key={battle.id}
                                label={<MatchupText text={battle.matchupLabel} />}
                                meta={
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      className={cn(
                                        "font-semibold",
                                        style.tooltipMetaClass
                                      )}
                                    >
                                      {outcomeDetail}
                                    </span>
                                    {contextSuffix && (
                                      <span className="text-neutral-400">
                                        · {contextSuffix}
                                      </span>
                                    )}
                                  </span>
                                }
                              >
                                <Link
                                  href={`/battle/${battle.slug}`}
                                  data-testid="contrib-battle-square"
                                  data-outcome={battle.outcome}
                                  aria-label={`${battle.matchupLabel} — ${outcomeDetail}`}
                                  className={cn(
                                    "block w-[13px] h-[13px] sm:w-[14px] sm:h-[14px] rounded-none transition-all duration-150 hover:ring-1 hover:ring-white/80 hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                                    style.squareClass,
                                    isDimmed && "opacity-20"
                                  )}
                                />
                              </ArchivePosterTooltip>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Year Axis Label */}
                  {group.year !== null && !isEmptyYear ? (
                    <button
                      type="button"
                      onClick={() => onSelectYear(String(group.year))}
                      aria-label={`Filter battles in ${group.year} (${group.battles.length} ${group.battles.length === 1 ? "battle" : "battles"})`}
                      title={`Filter Battles to ${group.year}`}
                      className="text-[10px] font-mono tabular-nums text-muted-foreground hover:text-foreground transition-colors leading-none"
                    >
                      {group.shortLabel}
                    </button>
                  ) : (
                    <span className="text-[10px] font-mono tabular-nums text-neutral-600 leading-none select-none">
                      {group.shortLabel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </ArchivePosterTooltipProvider>

      {/* Interactive GitHub-Style Outcome Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/30">
        <span className="text-[10px] text-muted-foreground/65">
          Each square represents a battle · Click to open
        </span>

        <div
          data-testid="contrib-legend"
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
          onMouseLeave={() => setHighlightedBucket(null)}
        >
          {visibleLegend.map((bucket) => {
            const style = OUTCOME_STYLES[bucket];
            const isHighlighted = highlightedBucket === bucket;
            return (
              <button
                key={bucket}
                type="button"
                onMouseEnter={() => setHighlightedBucket(bucket)}
                onFocus={() => setHighlightedBucket(bucket)}
                onBlur={() => setHighlightedBucket(null)}
                onClick={() =>
                  setHighlightedBucket((prev) =>
                    prev === bucket ? null : bucket
                  )
                }
                aria-pressed={isHighlighted}
                className={cn(
                  "inline-flex items-center gap-1.5 text-[10px] font-medium transition-opacity outline-none",
                  highlightedBucket !== null && !isHighlighted
                    ? "opacity-40"
                    : "opacity-100 text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-block w-2.5 h-2.5 rounded-none shrink-0",
                    style.squareClass
                  )}
                />
                <span>{style.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

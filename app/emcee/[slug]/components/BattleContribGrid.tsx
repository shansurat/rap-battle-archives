"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  ChartBarsSolid,
  LayoutGridSolid,
  Trophy,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { EmceeBattleItem, EmceeYearActivity } from "../types";
import {
  BattleSquareTooltip,
  BattleTooltipProvider,
  OUTCOME_STYLES,
  toContribBucket,
  type ContribBucket,
} from "./BattleSquareTooltip";

type ActivityViewMode = "year" | "grid";

const ACTIVITY_VIEW_STORAGE_KEY = "emcee.activityViewMode";

const LEGEND_ORDER: ContribBucket[] = [
  "win",
  "loss",
  "draw",
  "promo",
  "tryout",
  "upcoming",
  "unjudged",
];

function chunkIntoColumns<T>(items: T[], maxRows: number): T[][] {
  if (items.length === 0) return [];
  const cols: T[][] = [];
  for (let i = 0; i < items.length; i += maxRows) {
    cols.push(items.slice(i, i + maxRows));
  }
  return cols;
}

function isTournamentFinalsWin(battle: EmceeBattleItem): boolean {
  if (battle.outcome !== "win") return false;
  const stage = battle.tournament?.stage?.trim();
  if (!stage) return false;
  return /^finals?$|^championship$/i.test(stage);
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
  const prefersReducedMotion = useReducedMotion();
  const [viewMode, setViewMode] = useState<ActivityViewMode>("year");
  const [highlightedBucket, setHighlightedBucket] =
    useState<ContribBucket | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ACTIVITY_VIEW_STORAGE_KEY);
      if (saved === "year" || saved === "grid") {
        setViewMode(saved);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const handleViewModeChange = (next: ActivityViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem(ACTIVITY_VIEW_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };

  const { chronologicalBattles, yearGroups, presentBuckets, peakYearEntry, yearSpanLabel } =
    useMemo(() => {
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

      const spanLabel =
        yearsList.length >= 2
          ? `${yearsList[0]}–${yearsList[yearsList.length - 1]}`
          : yearsList.length === 1
            ? String(yearsList[0])
            : null;

      return {
        chronologicalBattles: chronologicalAsc,
        yearGroups: groups,
        presentBuckets: buckets,
        peakYearEntry: peak,
        yearSpanLabel: spanLabel,
      };
    }, [battles, activityByYear]);

  if (battles.length === 0) return null;

  const visibleLegend = LEGEND_ORDER.filter((bucket) =>
    presentBuckets.has(bucket)
  );

  const squareTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        layout: {
          type: "spring" as const,
          stiffness: 520,
          damping: 40,
          mass: 0.7,
        },
      };

  const renderBattleSquare = (battle: EmceeBattleItem) => {
    const bucket = toContribBucket(battle.outcome);
    const style = OUTCOME_STYLES[bucket];
    const isFinalsWin = isTournamentFinalsWin(battle);
    const isDimmed =
      highlightedBucket !== null && highlightedBucket !== bucket;

    const outcomeLabel =
      battle.outcome === "unofficial"
        ? "Unofficial"
        : battle.scoreLabel &&
            (battle.outcome === "win" ||
              battle.outcome === "loss" ||
              battle.outcome === "draw")
          ? `${style.label} ${battle.scoreLabel}`
          : style.label;

    return (
      <motion.div
        key={battle.id}
        layout="position"
        layoutId={`contrib-sq-${battle.id}`}
        transition={squareTransition}
        className="w-[18px] h-[18px] shrink-0"
      >
        <BattleSquareTooltip battle={battle}>
          <Link
            href={`/battle/${battle.slug}`}
            data-testid="contrib-battle-square"
            data-outcome={battle.outcome}
            data-finals-win={isFinalsWin ? "true" : undefined}
            aria-label={`${battle.matchupLabel} — ${outcomeLabel}`}
            className={cn(
              "flex items-center justify-center w-[18px] h-[18px] rounded-none transition-[opacity,transform,box-shadow] duration-150 hover:ring-1 hover:ring-white/85 hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
              style.squareClass,
              isDimmed && "opacity-20"
            )}
          >
            {isFinalsWin && (
              <Trophy
                solid
                aria-hidden="true"
                data-testid="contrib-finals-trophy"
                className="w-[10px] h-[10px] text-emerald-950 shrink-0"
              />
            )}
          </Link>
        </BattleSquareTooltip>
      </motion.div>
    );
  };

  return (
    <section
      data-testid="emcee-battle-contrib-grid"
      data-layout-mode={viewMode}
      className="flex flex-col gap-3.5"
    >
      {/* Minimal Header + By Year / Grid Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Battle Activity
          </h2>
          {viewMode === "year" && peakYearEntry && yearGroups.length >= 2 && (
            <span className="text-[10px] font-mono text-muted-foreground/70 tabular-nums">
              Peak {peakYearEntry.year} · {peakYearEntry.count}{" "}
              {peakYearEntry.count === 1 ? "battle" : "battles"}
            </span>
          )}
          {viewMode === "grid" && (
            <span className="text-[10px] font-mono text-muted-foreground/70 tabular-nums">
              {battles.length} {battles.length === 1 ? "battle" : "battles"}
              {yearSpanLabel ? ` · ${yearSpanLabel}` : ""}
            </span>
          )}
        </div>

        {/* Sharp View Switcher: By Year vs Flat Grid */}
        <div
          role="group"
          aria-label="Battle activity layout"
          className="flex items-center gap-1.5 -mr-1"
        >
          <button
            type="button"
            onClick={() => handleViewModeChange("year")}
            aria-pressed={viewMode === "year"}
            aria-label="Group battles by year"
            title="Group by year"
            className={cn(
              "p-1 transition-colors rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              viewMode === "year"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ChartBarsSolid aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange("grid")}
            aria-pressed={viewMode === "grid"}
            aria-label="Arrange battles in grid"
            title="Compact grid"
            className={cn(
              "p-1 transition-colors rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              viewMode === "grid"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <LayoutGridSolid aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Animated Pixel-Perfect Square Matrix */}
      <BattleTooltipProvider delayDuration={60} skipDelayDuration={150}>
        <LayoutGroup id="emcee-battle-contrib">
          <div className="overflow-x-auto px-0.5 py-1 -mx-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {viewMode === "year" ? (
              <div
                data-testid="contrib-year-columns"
                className="inline-flex items-end gap-[14px] min-w-full"
              >
                {yearGroups.map((group) => {
                  const isEmptyYear = group.battles.length === 0;

                  return (
                    <div
                      key={group.key}
                      className="flex flex-col items-center gap-1.5 shrink-0"
                    >
                      {isEmptyYear ? (
                        <div
                          data-testid={`contrib-gap-year-${group.key}`}
                          title={`${group.year}: 0 battles`}
                          aria-label={`${group.year}: 0 battles`}
                          className="w-[18px] h-[18px]"
                        />
                      ) : (
                        <div className="flex items-end gap-[4px]">
                          {group.subColumns.map((col, colIdx) => (
                            <div
                              key={`${group.key}-c-${colIdx}`}
                              className="flex flex-col-reverse gap-[4px]"
                            >
                              {col.map(renderBattleSquare)}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Year Axis Label (identical fixed h-4 box across buttons & spans) */}
                      {group.year !== null && !isEmptyYear ? (
                        <motion.button
                          type="button"
                          initial={prefersReducedMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.14 }}
                          onClick={() => onSelectYear(String(group.year))}
                          aria-label={`Filter battles in ${group.year} (${group.battles.length} ${group.battles.length === 1 ? "battle" : "battles"})`}
                          title={`Filter Battles to ${group.year}`}
                          className="h-4 flex items-center justify-center p-0 m-0 text-[10px] font-mono tabular-nums text-muted-foreground hover:text-foreground transition-colors leading-none"
                        >
                          {group.shortLabel}
                        </motion.button>
                      ) : (
                        <motion.span
                          initial={prefersReducedMotion ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.14 }}
                          className="h-4 flex items-center justify-center p-0 m-0 text-[10px] font-mono tabular-nums text-neutral-600 leading-none select-none"
                        >
                          {group.shortLabel}
                        </motion.span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="contrib-flat-grid"
                className="grid gap-[4px]"
                style={{ gridTemplateColumns: "repeat(auto-fill, 18px)" }}
              >
                {chronologicalBattles.map(renderBattleSquare)}
              </div>
            )}
          </div>
        </LayoutGroup>
      </BattleTooltipProvider>

      {/* Minimal Interactive Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-border/25">
        <span className="text-[10px] text-muted-foreground/60">
          {viewMode === "year"
            ? "Each square is a battle · Click year to filter"
            : "Chronological · Oldest to newest"}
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

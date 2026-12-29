"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import {
  Activity,
  ChartBarsDescSolid,
  ChartBarsSolid,
  Info,
  Trophy,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import { MatchupText } from "@/app/emcee/[slug]/components/MatchupText";
import { formatDurationShort, formatRuntimeSummary } from "../stats";
import type { EventCardStats, EventDetailData, EventSplitBucket } from "../types";

type ViewsChartSort = "card" | "views";

const VIEWS_SORT_STORAGE_KEY = "event.viewsDistSort";

function SplitBarRow({
  bucket,
  maxCount,
}: {
  bucket: EventSplitBucket;
  maxCount: number;
}) {
  const widthPct =
    maxCount > 0 ? Math.max(6, Math.round((bucket.count / maxCount) * 100)) : 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-bold text-foreground truncate">
          {bucket.label}
        </span>
        <div className="flex items-baseline gap-2 shrink-0 font-mono text-[11px] tabular-nums">
          <span className="text-foreground/90 font-semibold">
            {bucket.count}
          </span>
          <span className="text-muted-foreground w-8 text-right">
            {bucket.pct}%
          </span>
        </div>
      </div>
      <div className="w-full h-1.5 bg-neutral-800/80 rounded-none overflow-hidden">
        <div
          className="h-full bg-neutral-400/80"
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
}

interface EventStatsTabProps {
  event: EventDetailData;
  stats: EventCardStats;
  showResults: boolean;
}

export function EventStatsTab({
  event,
  stats,
  showResults,
}: EventStatsTabProps) {
  const prefersReducedMotion = useReducedMotion();
  const [viewsSort, setViewsSort] = useState<ViewsChartSort>("card");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEWS_SORT_STORAGE_KEY);
      if (saved === "card" || saved === "views") {
        setViewsSort(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleViewsSortChange = (next: ViewsChartSort) => {
    setViewsSort(next);
    try {
      window.localStorage.setItem(VIEWS_SORT_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const orderedViews = useMemo(() => {
    if (viewsSort === "views") {
      return [...stats.viewsDistribution].sort(
        (a, b) =>
          b.viewCount - a.viewCount || a.cardOrderIndex - b.cardOrderIndex
      );
    }
    return stats.viewsDistribution;
  }, [stats.viewsDistribution, viewsSort]);

  const barTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        layout: {
          type: "spring" as const,
          stiffness: 520,
          damping: 40,
          mass: 0.7,
        },
      };

  const { judgingBreakdown } = stats;
  const showJudging = judgingBreakdown.scoredCount >= 2;
  const showViewsChart = stats.viewsDistribution.length >= 3;
  const showRuntime =
    stats.totalDurationSeconds > 0 && stats.longestBattle !== null;

  const judgingSegments = useMemo(() => {
    if (!showJudging) return [];
    const total = judgingBreakdown.totalBattles;
    if (total <= 0) return [];
    return [
      {
        key: "unanimous",
        label: "Unanimous",
        count: judgingBreakdown.unanimousCount,
        colorClass: "bg-emerald-500",
        dotClass: "bg-emerald-500",
      },
      {
        key: "clear-split",
        label: "Clear Split",
        count: judgingBreakdown.clearSplitCount,
        colorClass: "bg-emerald-400/55",
        dotClass: "bg-emerald-400/70",
      },
      {
        key: "close-1-vote",
        label: "1-Vote Close",
        count: judgingBreakdown.closeOneVoteCount,
        colorClass: "bg-amber-400/85",
        dotClass: "bg-amber-400",
      },
      {
        key: "draw",
        label: "Draw",
        count: judgingBreakdown.drawCount,
        colorClass: "bg-sky-400/85",
        dotClass: "bg-sky-400",
      },
      {
        key: "other",
        label: "Unscored / Promo / Other",
        count: judgingBreakdown.decidedUnscoredCount + judgingBreakdown.otherCount,
        colorClass: "bg-neutral-600/80",
        dotClass: "bg-neutral-500",
      },
    ].filter((s) => s.count > 0);
  }, [judgingBreakdown, showJudging]);

  // Combine meaningful format, vocal, and class splits (only dimensions with >= 2 buckets)
  const splitGroups = useMemo(() => {
    const groups: Array<{ title: string; buckets: EventSplitBucket[] }> = [];
    if (stats.formatSplits.length >= 2) {
      groups.push({ title: "Match Formats", buckets: stats.formatSplits });
    }
    if (stats.vocalSplits.length >= 2) {
      groups.push({ title: "Vocal Styles", buckets: stats.vocalSplits });
    }
    if (stats.classSplits.length >= 2) {
      groups.push({ title: "Battle Types", buckets: stats.classSplits });
    }
    return groups;
  }, [stats.formatSplits, stats.vocalSplits, stats.classSplits]);

  const maxViews = showViewsChart
    ? Math.max(...stats.viewsDistribution.map((b) => b.viewCount))
    : 0;
  const avgLinePct =
    maxViews > 0 && stats.avgViews > 0
      ? Math.min(96, Math.max(4, Math.round((stats.avgViews / maxViews) * 100)))
      : null;

  if (
    !showJudging &&
    !showViewsChart &&
    !showRuntime &&
    splitGroups.length === 0
  ) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center">
          <Activity className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            Not Enough Card Data Yet
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            Detailed judging, viewership, and runtime stats unlock as more
            battles are uploaded and archived for {event.eventName}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <TooltipPrimitive.Provider delayDuration={60} skipDelayDuration={150}>
      <div
        data-testid="event-stats-tab"
        className="flex flex-col gap-10 px-4 sm:px-8 md:px-0 pt-6 md:pt-0 pb-8"
      >
        {/* 1. Card Judging Summary */}
        {showJudging && (
          <section
            data-testid="event-judging-breakdown"
            className="flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                  Card Judging Breakdown
                </h2>
                <TooltipPrimitive.Root>
                  <TooltipPrimitive.Trigger asChild>
                    <button
                      type="button"
                      aria-label="About Card Judging Breakdown"
                      className="inline-flex items-center justify-center text-muted-foreground/70 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground rounded-none shrink-0 transition-colors"
                    >
                      <Info aria-hidden="true" className="w-3 h-3" />
                    </button>
                  </TooltipPrimitive.Trigger>
                  <TooltipPrimitive.Portal>
                    <TooltipPrimitive.Content
                      side="top"
                      align="center"
                      sideOffset={6}
                      className="z-[60] pointer-events-none select-none w-max max-w-[260px] bg-neutral-900 border border-neutral-700/90 rounded-none px-2.5 py-1.5 text-[11px] leading-snug text-neutral-200"
                    >
                      Distribution of scored decisions on this card: Unanimous
                      shutouts, Clear Splits (2+ vote margin), and 1-Vote Close
                      decisions (e.g. 3–2, 4–3).
                    </TooltipPrimitive.Content>
                  </TooltipPrimitive.Portal>
                </TooltipPrimitive.Root>
              </div>
              <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
                {judgingBreakdown.scoredCount} scored ·{" "}
                {judgingBreakdown.totalJudgeVotes} votes
              </span>
            </div>

            {/* Segmented Proportion Bar */}
            <div className="w-full h-2.5 bg-neutral-900 border border-border/40 rounded-none overflow-hidden flex">
              {judgingSegments.map((seg) => (
                <div
                  key={seg.key}
                  style={{
                    width: `${(seg.count / judgingBreakdown.totalBattles) * 100}%`,
                  }}
                  title={`${seg.label}: ${seg.count}`}
                  className={cn("h-full", seg.colorClass)}
                />
              ))}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              {judgingSegments.map((seg) => (
                <div
                  key={seg.key}
                  className="inline-flex items-center gap-1.5 tabular-nums"
                >
                  <span
                    aria-hidden="true"
                    className={cn("w-2 h-2 rounded-none shrink-0", seg.dotClass)}
                  />
                  <span className="text-muted-foreground">{seg.label}</span>
                  <span className="font-mono font-bold text-foreground">
                    {seg.count}
                  </span>
                </div>
              ))}
            </div>

            {/* Summary KPI Hairline Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
              <div className="bg-card/50 p-3.5 flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Unanimous Rate
                </span>
                <span className="text-base font-black text-foreground tabular-nums">
                  {judgingBreakdown.unanimousRate !== null
                    ? `${judgingBreakdown.unanimousRate}%`
                    : "—"}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {judgingBreakdown.unanimousCount} of{" "}
                  {judgingBreakdown.unanimousCount +
                    judgingBreakdown.clearSplitCount +
                    judgingBreakdown.closeOneVoteCount}{" "}
                  decided
                </span>
              </div>
              <div className="bg-card/50 p-3.5 flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  1-Vote Battles
                </span>
                <span className="text-base font-black text-foreground tabular-nums">
                  {judgingBreakdown.closeOneVoteCount}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Decided by 1 judge
                </span>
              </div>
              <div className="bg-card/50 p-3.5 flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Avg Panel Size
                </span>
                <span className="text-base font-black text-foreground tabular-nums">
                  {judgingBreakdown.avgPanelSize !== null
                    ? `${judgingBreakdown.avgPanelSize}`
                    : "—"}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Judges per battle
                </span>
              </div>
              <div className="bg-card/50 p-3.5 flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Total Votes Cast
                </span>
                <span className="text-base font-black text-foreground tabular-nums">
                  {judgingBreakdown.totalJudgeVotes}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Across {stats.uniqueJudgesCount}{" "}
                  {stats.uniqueJudgesCount === 1 ? "judge" : "judges"}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* 2. Views Distribution Chart */}
        {showViewsChart && (
          <section
            data-testid="event-views-distribution"
            data-sort-mode={viewsSort}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-3 flex-wrap">
                <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                  Views Per Battle
                </h2>
                <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground/75 tabular-nums">
                  <span>Avg {formatViews(stats.avgViews)}</span>
                  {stats.medianViews > 0 && (
                    <>
                      <span className="text-muted-foreground/40">·</span>
                      <span>Median {formatViews(stats.medianViews)}</span>
                    </>
                  )}
                  <span className="text-muted-foreground/40">·</span>
                  <span>Peak {formatViews(maxViews)}</span>
                </div>
              </div>

              <div
                role="group"
                aria-label="Views distribution ordering"
                className="flex items-center gap-1.5 -mr-1"
              >
                <button
                  type="button"
                  onClick={() => handleViewsSortChange("card")}
                  aria-pressed={viewsSort === "card"}
                  aria-label="Arrange bars in card order"
                  title="Card order"
                  className={cn(
                    "p-1 transition-colors rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                    viewsSort === "card"
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ChartBarsSolid aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewsSortChange("views")}
                  aria-pressed={viewsSort === "views"}
                  aria-label="Sort bars by views"
                  title="Sort by views"
                  className={cn(
                    "p-1 transition-colors rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                    viewsSort === "views"
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ChartBarsDescSolid aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="pt-2">
              <LayoutGroup id="event-views-distribution">
                <div className="relative flex items-end gap-[3px] h-20">
                  {avgLinePct !== null && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-neutral-700/75"
                      style={{ bottom: `${avgLinePct}%` }}
                    />
                  )}
                  {orderedViews.map((battle) => {
                    const rawPct =
                      maxViews > 0 ? (battle.viewCount / maxViews) * 100 : 0;
                    const heightPct = Math.max(8, Math.round(rawPct));
                    const isAboveAvg =
                      stats.avgViews > 0 && battle.viewCount >= stats.avgViews;

                    return (
                      <motion.div
                        key={battle.id}
                        layout="position"
                        layoutId={`event-views-bar-${battle.id}`}
                        transition={barTransition}
                        className="flex-1 min-w-[6px] max-w-[36px] h-full flex items-end"
                      >
                        <TooltipPrimitive.Root>
                          <TooltipPrimitive.Trigger asChild>
                            <Link
                              href={`/battle/${battle.slug}`}
                              data-testid="event-views-bar"
                              data-views={battle.viewCount}
                              aria-label={`${battle.matchupLabel} — ${formatViews(battle.viewCount)} views`}
                              className="group relative w-full h-full flex items-end focus-visible:outline-none"
                            >
                              <span
                                style={{ height: `${heightPct}%` }}
                                className={cn(
                                  "block w-full rounded-none transition-colors duration-150",
                                  isAboveAvg
                                    ? "bg-neutral-400/80 group-hover:bg-white group-focus-visible:bg-white"
                                    : "bg-neutral-700/85 group-hover:bg-neutral-300 group-focus-visible:bg-neutral-300"
                                )}
                              />
                            </Link>
                          </TooltipPrimitive.Trigger>
                          <TooltipPrimitive.Portal>
                            <TooltipPrimitive.Content
                              side="top"
                              align="center"
                              sideOffset={8}
                              className="z-[60] pointer-events-none select-none w-max max-w-[260px] bg-neutral-900 border border-neutral-700/90 rounded-none px-3 py-2 text-left flex flex-col gap-1"
                            >
                              <div className="text-[12px] font-bold text-white leading-snug">
                                <MatchupText text={battle.matchupLabel} />
                              </div>
                              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                                <span className="font-bold text-white">
                                  {formatViews(battle.viewCount)} views
                                </span>
                                {showResults && battle.scoreLabel && (
                                  <span className="text-emerald-400">
                                    {battle.scoreLabel}
                                  </span>
                                )}
                              </div>
                              {battle.tournament && (
                                <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400/95">
                                  <Trophy
                                    solid
                                    aria-hidden="true"
                                    className="w-2.5 h-2.5 shrink-0"
                                  />
                                  <span>
                                    {[
                                      battle.tournament.name,
                                      battle.tournament.stage,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                </div>
                              )}
                            </TooltipPrimitive.Content>
                          </TooltipPrimitive.Portal>
                        </TooltipPrimitive.Root>
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>

              <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-muted-foreground/60 tabular-nums">
                <span>{viewsSort === "views" ? "Highest" : "Card Start"}</span>
                <span>
                  {viewsSort === "views"
                    ? "Lowest"
                    : `${stats.viewsDistribution.length} uploaded`}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* 3. Format, Style & Class Breakdowns */}
        {splitGroups.length > 0 && (
          <section
            data-testid="event-format-splits"
            className="flex flex-col gap-5"
          >
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Format &amp; Style Breakdown
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              {splitGroups.map((group) => {
                const maxCount = group.buckets.reduce(
                  (max, b) => Math.max(max, b.count),
                  0
                );
                return (
                  <div key={group.title} className="flex flex-col gap-3">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/80">
                      {group.title}
                    </h3>
                    <div className="flex flex-col gap-2.5">
                      {group.buckets.map((bucket) => (
                        <SplitBarRow
                          key={bucket.key}
                          bucket={bucket}
                          maxCount={maxCount}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Runtime Summary */}
        {showRuntime && (
          <section
            data-testid="event-runtime-summary"
            className="flex flex-col gap-3"
          >
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Runtime Summary
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
              <div className="bg-card/50 p-3.5 flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Total Runtime
                </span>
                <span className="text-base font-black text-foreground tabular-nums">
                  {formatRuntimeSummary(stats.totalDurationSeconds)}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Combined footage
                </span>
              </div>

              <div className="bg-card/50 p-3.5 flex flex-col gap-0.5">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Avg Battle Length
                </span>
                <span className="text-base font-black text-foreground tabular-nums">
                  {formatDurationShort(stats.avgDurationSeconds)}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Per uploaded battle
                </span>
              </div>

              {stats.longestBattle && (
                <Link
                  href={`/battle/${stats.longestBattle.slug}`}
                  className="bg-card/50 hover:bg-card p-3.5 flex flex-col gap-0.5 transition-colors min-w-0"
                >
                  <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    Longest
                  </span>
                  <span className="text-base font-black text-foreground tabular-nums">
                    {formatDurationShort(stats.longestBattle.durationSeconds)}
                  </span>
                  <span className="text-[10px] text-muted-foreground truncate">
                    {stats.longestBattle.matchupLabel}
                  </span>
                </Link>
              )}

              {stats.shortestBattle && (
                <Link
                  href={`/battle/${stats.shortestBattle.slug}`}
                  className="bg-card/50 hover:bg-card p-3.5 flex flex-col gap-0.5 transition-colors min-w-0"
                >
                  <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    Shortest
                  </span>
                  <span className="text-base font-black text-foreground tabular-nums">
                    {formatDurationShort(stats.shortestBattle.durationSeconds)}
                  </span>
                  <span className="text-[10px] text-muted-foreground truncate">
                    {stats.shortestBattle.matchupLabel}
                  </span>
                </Link>
              )}
            </div>
          </section>
        )}
      </div>
    </TooltipPrimitive.Provider>
  );
}

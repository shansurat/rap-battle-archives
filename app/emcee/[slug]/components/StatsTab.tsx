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
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import { groupCareerFirsts } from "../stats";
import type {
  EmceeCareerStats,
  EmceeProfileData,
  EmceeSplitBucket,
} from "../types";
import {
  BattleSquareTooltip,
  BattleTooltipProvider,
} from "./BattleSquareTooltip";
import { CareerFirstsSection } from "./CareerFirstsSection";
import { DecisionMarginBreakdown } from "./DecisionAndStageBreakdowns";

type ViewsTrendSort = "date" | "views";

const VIEWS_TREND_SORT_STORAGE_KEY = "emcee.viewsTrendSort";

function formatRecordShort(wins: number, losses: number, draws: number): string {
  const base = `${wins}W–${losses}L`;
  return draws > 0 ? `${base}–${draws}D` : base;
}

function formatLayoffDuration(gapDays: number): string {
  if (gapDays < 365) {
    const months = Math.max(6, Math.round(gapDays / 30));
    return `${months} mos`;
  }
  const years = Math.floor(gapDays / 365);
  const remMonths = Math.round((gapDays % 365) / 30);
  if (remMonths >= 12) {
    return `${years + 1} yrs`;
  }
  if (remMonths === 0) {
    return `${years} ${years === 1 ? "yr" : "yrs"}`;
  }
  return `${years}y ${remMonths}m`;
}

function formatYearRange(
  startYear: number | null,
  endYear: number | null
): string | null {
  if (!startYear) return null;
  if (!endYear || startYear === endYear) return String(startYear);
  return `${startYear}–${endYear}`;
}

function SplitRow({
  bucket,
  maxCount,
}: {
  bucket: EmceeSplitBucket;
  maxCount: number;
}) {
  const hasDecided = bucket.record.winRate !== null;
  const fillPct = hasDecided
    ? bucket.record.winRate!
    : maxCount > 0
      ? Math.round((bucket.count / maxCount) * 100)
      : 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-bold text-foreground truncate">
          {bucket.label}
        </span>
        <div className="flex items-baseline gap-2 shrink-0 font-mono text-[11px] tabular-nums">
          <span className="text-muted-foreground">
            {bucket.count} {bucket.count === 1 ? "battle" : "battles"}
          </span>
          {bucket.record.judgedCount > 0 && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <span className="text-foreground/90 font-semibold">
                {formatRecordShort(
                  bucket.record.wins,
                  bucket.record.losses,
                  bucket.record.draws
                )}
              </span>
            </>
          )}
          {hasDecided && (
            <span className="text-emerald-400 font-bold w-9 text-right">
              {bucket.record.winRate}%
            </span>
          )}
        </div>
      </div>

      {/* Thin sharp horizontal bar */}
      <div className="w-full h-1.5 bg-neutral-800/80 rounded-none overflow-hidden flex">
        {hasDecided ? (
          <>
            {bucket.record.wins > 0 && (
              <div
                className="h-full bg-emerald-500/90"
                style={{
                  width: `${(bucket.record.wins / bucket.record.judgedCount) * 100}%`,
                }}
              />
            )}
            {bucket.record.draws > 0 && (
              <div
                className="h-full bg-sky-400/80"
                style={{
                  width: `${(bucket.record.draws / bucket.record.judgedCount) * 100}%`,
                }}
              />
            )}
            {bucket.record.losses > 0 && (
              <div
                className="h-full bg-red-500/75"
                style={{
                  width: `${(bucket.record.losses / bucket.record.judgedCount) * 100}%`,
                }}
              />
            )}
          </>
        ) : (
          <div
            className="h-full bg-neutral-500/70"
            style={{ width: `${Math.max(4, fillPct)}%` }}
          />
        )}
      </div>
    </div>
  );
}

interface StatsTabProps {
  profile: EmceeProfileData;
  stats: EmceeCareerStats;
  onSelectYear: (year: string) => void;
}

export function StatsTab({ profile, stats, onSelectYear }: StatsTabProps) {
  const prefersReducedMotion = useReducedMotion();
  const [viewsSort, setViewsSort] = useState<ViewsTrendSort>("date");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEWS_TREND_SORT_STORAGE_KEY);
      if (saved === "date" || saved === "views") {
        setViewsSort(saved);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const handleViewsSortChange = (next: ViewsTrendSort) => {
    setViewsSort(next);
    try {
      window.localStorage.setItem(VIEWS_TREND_SORT_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };

  const {
    formatSplits,
    viewsTrend,
    decisionMargins,
    careerExtremes,
    careerFirsts,
    avgViews,
    medianViews,
  } = stats;

  const orderedViewsTrend = useMemo(() => {
    if (viewsSort === "views") {
      return [...viewsTrend].sort((a, b) => {
        if (b.viewCount !== a.viewCount) return b.viewCount - a.viewCount;
        return b.effectiveDateMs - a.effectiveDateMs;
      });
    }
    return viewsTrend;
  }, [viewsTrend, viewsSort]);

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

  // Build only meaningful contrast splits (no 100%/0% noise)
  const splitRows: EmceeSplitBucket[] = [];
  if (formatSplits.solo1v1.count > 0 && formatSplits.multiFormat.count > 0) {
    splitRows.push(formatSplits.solo1v1, formatSplits.multiFormat);
  }
  if (formatSplits.tournament.count > 0 && formatSplits.standard.count > 0) {
    splitRows.push(formatSplits.tournament, formatSplits.standard);
  }
  if (formatSplits.vocalStyles.length >= 2) {
    splitRows.push(...formatSplits.vocalStyles.slice(0, 2));
  }
  const maxSplitCount = splitRows.reduce(
    (max, row) => Math.max(max, row.count),
    0
  );

  const showViewsTrend = viewsTrend.length >= 3;
  const maxViewsInTrend = showViewsTrend
    ? Math.max(...viewsTrend.map((b) => b.viewCount))
    : 0;
  const avgLinePct =
    maxViewsInTrend > 0 && avgViews > 0
      ? Math.min(96, Math.max(4, Math.round((avgViews / maxViewsInTrend) * 100)))
      : null;

  const firstTrendYear = viewsTrend[0]?.yearInt ?? null;
  const lastTrendYear = viewsTrend[viewsTrend.length - 1]?.yearInt ?? null;

  // Build qualifying tiles for Records & Pace (2-4 column adaptive strip)
  const {
    longestWinStreak,
    longestUnbeatenStreak,
    clutchRecord,
    busiestYear,
    longestLayoff,
    viewTiers,
  } = careerExtremes;

  interface ExtremeTile {
    key: string;
    label: string;
    badge?: string | null;
    tooltip?: string;
    value: string;
    valueMuted?: string | null;
    valueAccent?: string | null;
    valueAccentClass?: string;
    sublabel: string;
    onClick?: () => void;
    ariaLabel?: string;
  }

  const extremeTiles: ExtremeTile[] = [];

  if (longestWinStreak) {
    const streakSpan = formatYearRange(
      longestWinStreak.startYear,
      longestWinStreak.endYear
    );
    const unbeatenExtra =
      longestUnbeatenStreak &&
      longestUnbeatenStreak.count > longestWinStreak.count
        ? `${longestUnbeatenStreak.count} unbeaten`
        : null;
    extremeTiles.push({
      key: "win-streak",
      label: "Best Win Streak",
      badge: longestWinStreak.isActive ? "Active" : null,
      value: `${longestWinStreak.count} Wins`,
      sublabel:
        [streakSpan, unbeatenExtra].filter(Boolean).join(" · ") ||
        "Consecutive wins",
    });
  }

  if (clutchRecord.count >= 1) {
    extremeTiles.push({
      key: "clutch",
      label: "Close Decisions",
      tooltip:
        "Record in close battles decided by a single judge's vote (e.g. 3–2, 4–3, 5–4).",
      value: `${clutchRecord.wins}W–${clutchRecord.losses}L`,
      valueAccent:
        clutchRecord.winRate !== null ? `${clutchRecord.winRate}%` : null,
      valueAccentClass:
        clutchRecord.winRate !== null && clutchRecord.winRate >= 50
          ? "text-emerald-400"
          : "text-red-400",
      sublabel: `${clutchRecord.count} ${clutchRecord.count === 1 ? "battle" : "battles"} decided by 1 vote`,
    });
  }

  if (busiestYear) {
    const yearRecord =
      busiestYear.wins + busiestYear.losses + busiestYear.draws > 0
        ? formatRecordShort(
            busiestYear.wins,
            busiestYear.losses,
            busiestYear.draws
          )
        : null;
    extremeTiles.push({
      key: "busiest-year",
      label: "Busiest Year",
      value: `${busiestYear.count} Battles`,
      sublabel: [`in ${busiestYear.year}`, yearRecord]
        .filter(Boolean)
        .join(" · "),
      onClick: () => onSelectYear(String(busiestYear.year)),
      ariaLabel: `Filter battles in ${busiestYear.year} (${busiestYear.count} battles)`,
    });
  }

  if (viewTiers.over1MCount >= 1) {
    const highTier =
      viewTiers.over10MCount > 0
        ? `${viewTiers.over10MCount} over 10M`
        : viewTiers.over5MCount > 0
          ? `${viewTiers.over5MCount} over 5M`
          : null;
    extremeTiles.push({
      key: "view-tiers",
      label: "1M+ Battles",
      value: String(viewTiers.over1MCount),
      valueMuted:
        viewTiers.uploadedCount > viewTiers.over1MCount
          ? `/${viewTiers.uploadedCount}`
          : null,
      sublabel:
        [
          viewTiers.over1MPct !== null
            ? `${viewTiers.over1MPct}% of uploads`
            : null,
          highTier,
        ]
          .filter(Boolean)
          .join(" · ") || "Million-view battles",
    });
  }

  const showExtremes = extremeTiles.length >= 2;
  const showDecisionMargins =
    decisionMargins.scoredCount >= 3 && decisionMargins.buckets.length > 0;
  const showFirsts = groupCareerFirsts(careerFirsts).length >= 2;

  if (
    !showExtremes &&
    !showViewsTrend &&
    splitRows.length === 0 &&
    !showDecisionMargins &&
    !showFirsts
  ) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center">
          <Activity className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            Not Enough Data Yet
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            Detailed stats and splits unlock as more battles are archived for{" "}
            {profile.stageName}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <BattleTooltipProvider>
      <div
        data-testid="emcee-stats-tab"
        className="flex flex-col gap-10 px-4 sm:px-8 md:px-0 pt-6 md:pt-0"
      >
        {/* 1. Records & Pace (Career Extremes & Close Decisions) */}
        {showExtremes && (
          <section
            data-testid="emcee-career-extremes"
            className="flex flex-col gap-3"
          >
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Records &amp; Pace
            </h2>
            <div
              className={cn(
                "grid grid-cols-2 bg-card/50 border border-border/40 divide-y sm:divide-y-0 sm:divide-x divide-border/40 rounded-none",
                extremeTiles.length === 2
                  ? "sm:grid-cols-2"
                  : extremeTiles.length === 3
                    ? "sm:grid-cols-3"
                    : "sm:grid-cols-4"
              )}
            >
              {extremeTiles.map((tile) => {
                const tileInner = (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground truncate">
                          {tile.label}
                        </span>
                        {tile.tooltip && !tile.onClick && (
                          <TooltipPrimitive.Root>
                            <TooltipPrimitive.Trigger asChild>
                              <button
                                type="button"
                                aria-label={`About ${tile.label}`}
                                data-testid={`extreme-tile-info-${tile.key}`}
                                className="inline-flex items-center justify-center text-muted-foreground/70 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground rounded-none shrink-0 transition-colors"
                              >
                                <Info
                                  aria-hidden="true"
                                  className="w-3 h-3"
                                />
                              </button>
                            </TooltipPrimitive.Trigger>
                            <TooltipPrimitive.Portal>
                              <TooltipPrimitive.Content
                                side="top"
                                align="center"
                                sideOffset={6}
                                avoidCollisions
                                collisionPadding={{
                                  top: 100,
                                  left: 12,
                                  right: 12,
                                  bottom: 16,
                                }}
                                data-testid="extreme-tile-tooltip"
                                className={cn(
                                  "z-[60] pointer-events-none select-none w-max max-w-[min(240px,calc(100vw-24px))] bg-neutral-900 border border-neutral-700/90 rounded-none px-2.5 py-1.5 font-sans text-[11px] leading-snug text-neutral-200 text-left",
                                  "animate-in fade-in-0 duration-100 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
                                )}
                                style={{
                                  filter:
                                    "drop-shadow(0 8px 18px rgba(0, 0, 0, 0.85)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.75))",
                                }}
                              >
                                {tile.tooltip}
                                <TooltipPrimitive.Arrow
                                  asChild
                                  width={10}
                                  height={6}
                                >
                                  <svg
                                    aria-hidden="true"
                                    viewBox="0 0 12 7"
                                    className="block overflow-visible -mt-px"
                                  >
                                    <path
                                      d="M0 0 L12 0 L6 6.5 Z"
                                      className="fill-neutral-900"
                                    />
                                    <path
                                      d="M0.5 0.5 L6 6 L11.5 0.5"
                                      fill="none"
                                      className="stroke-neutral-700/90"
                                      strokeWidth="1"
                                    />
                                  </svg>
                                </TooltipPrimitive.Arrow>
                              </TooltipPrimitive.Content>
                            </TooltipPrimitive.Portal>
                          </TooltipPrimitive.Root>
                        )}
                      </div>
                      {tile.badge && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.12em] text-emerald-400 leading-none shrink-0">
                          <span
                            aria-hidden="true"
                            className="inline-block w-1.5 h-1.5 rounded-none bg-emerald-500 shrink-0"
                          />
                          <span>{tile.badge}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-lg font-black text-foreground tracking-tight leading-tight">
                        {tile.value}
                      </span>
                      {tile.valueMuted && (
                        <span className="text-xs font-mono text-muted-foreground">
                          {tile.valueMuted}
                        </span>
                      )}
                      {tile.valueAccent && (
                        <span
                          className={cn(
                            "text-xs font-mono font-bold",
                            tile.valueAccentClass
                          )}
                        >
                          {tile.valueAccent}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {tile.sublabel}
                    </p>
                  </>
                );

                return tile.onClick ? (
                  <button
                    key={tile.key}
                    type="button"
                    onClick={tile.onClick}
                    aria-label={tile.ariaLabel}
                    data-testid={`extreme-tile-${tile.key}`}
                    className="group p-4 flex flex-col gap-1 text-left hover:bg-card/80 transition-colors min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-foreground"
                  >
                    {tileInner}
                  </button>
                ) : (
                  <div
                    key={tile.key}
                    data-testid={`extreme-tile-${tile.key}`}
                    className="p-4 flex flex-col gap-1 min-w-0"
                  >
                    {tileInner}
                  </div>
                );
              })}
            </div>

            {longestLayoff && (
              <p
                data-testid="career-longest-layoff"
                className="text-[11px] text-muted-foreground/75 leading-relaxed"
              >
                Longest layoff:{" "}
                <span className="font-mono font-semibold text-foreground/85 tabular-nums">
                  {formatLayoffDuration(longestLayoff.gapDays)}
                </span>
                {formatYearRange(
                  longestLayoff.fromYear,
                  longestLayoff.toYear
                ) && (
                  <span className="font-mono tabular-nums">
                    {" "}
                    (
                    {formatYearRange(
                      longestLayoff.fromYear,
                      longestLayoff.toYear
                    )}
                    )
                  </span>
                )}
                {" · "}Returned{" "}
                <Link
                  href={`/battle/${longestLayoff.toBattleSlug}`}
                  className="text-foreground/90 hover:text-white underline underline-offset-4 decoration-border hover:decoration-foreground transition-colors"
                >
                  vs {longestLayoff.toOpponentsLabel}
                </Link>
              </p>
            )}
          </section>
        )}

        {/* 2. Views Per Battle Trend Sparkline */}
        {showViewsTrend && (
          <section
            data-testid="emcee-views-trend"
            data-sort-mode={viewsSort}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-3">
                <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                  Views Per Battle
                </h2>
                <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground/75 tabular-nums">
                  <span>Avg {formatViews(avgViews)}</span>
                  {medianViews > 0 && (
                    <>
                      <span className="text-muted-foreground/40">·</span>
                      <span>Median {formatViews(medianViews)}</span>
                    </>
                  )}
                  <span className="text-muted-foreground/40">·</span>
                  <span>Peak {formatViews(maxViewsInTrend)}</span>
                </div>
              </div>

              <div
                role="group"
                aria-label="Views per battle ordering"
                className="flex items-center gap-1.5 -mr-1"
              >
                <button
                  type="button"
                  onClick={() => handleViewsSortChange("date")}
                  aria-pressed={viewsSort === "date"}
                  aria-label="Arrange views chronologically"
                  title="Chronological order"
                  className={cn(
                    "p-1 transition-colors rounded-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                    viewsSort === "date"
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
                  aria-label="Arrange battles by views"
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
              <LayoutGroup id="emcee-views-trend">
                <div className="relative flex items-end gap-[3px] h-16">
                  {/* Subtle Average Reference Line */}
                  {avgLinePct !== null && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-neutral-700/75"
                      style={{ bottom: `${avgLinePct}%` }}
                    />
                  )}
                  {orderedViewsTrend.map((battle) => {
                    const rawPct =
                      maxViewsInTrend > 0
                        ? (battle.viewCount / maxViewsInTrend) * 100
                        : 0;
                    const heightPct = Math.max(6, Math.round(rawPct));
                    const isAboveAvg =
                      avgViews > 0 && battle.viewCount >= avgViews;

                    return (
                      <motion.div
                        key={battle.id}
                        layout="position"
                        layoutId={`views-bar-${battle.id}`}
                        transition={barTransition}
                        className="flex-1 min-w-[4px] max-w-[22px] h-full flex items-end"
                      >
                        <BattleSquareTooltip battle={battle} emphasizeViews>
                          <Link
                            href={`/battle/${battle.slug}`}
                            data-testid="views-trend-bar"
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
                        </BattleSquareTooltip>
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>

              {viewsSort === "views" ? (
                <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-muted-foreground/60">
                  <span>Highest</span>
                  <span>Lowest</span>
                </div>
              ) : (
                (firstTrendYear || lastTrendYear) && (
                  <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-muted-foreground/60 tabular-nums">
                    <span>{firstTrendYear ?? ""}</span>
                    <span>
                      {lastTrendYear && lastTrendYear !== firstTrendYear
                        ? lastTrendYear
                        : `${viewsTrend.length} uploaded`}
                    </span>
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* 3. Competitive Splits (1v1 vs Multi, Tournament vs Standard, Vocal Style) */}
        {splitRows.length > 0 && (
          <section
            data-testid="emcee-competitive-splits"
            className="flex flex-col gap-3.5"
          >
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Competitive Splits
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              {splitRows.map((row) => (
                <SplitRow key={row.key} bucket={row} maxCount={maxSplitCount} />
              ))}
            </div>
          </section>
        )}

        {/* 4. Decision Margins */}
        {showDecisionMargins && (
          <DecisionMarginBreakdown summary={decisionMargins} />
        )}

        {/* 5. Career Firsts */}
        <CareerFirstsSection profile={profile} firsts={careerFirsts} />
      </div>
    </BattleTooltipProvider>
  );
}

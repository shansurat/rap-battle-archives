"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ChartBarsDescSolid, ChartBarsSolid } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EmceeCareerStats, EmceeSplitBucket } from "../types";
import {
  BattleSquareTooltip,
  BattleTooltipProvider,
  OUTCOME_STYLES,
  toContribBucket,
} from "./BattleSquareTooltip";

type ViewsTrendSort = "date" | "views";

const VIEWS_TREND_SORT_STORAGE_KEY = "emcee.viewsTrendSort";

function formatRecordShort(wins: number, losses: number, draws: number): string {
  const base = `${wins}W–${losses}L`;
  return draws > 0 ? `${base}–${draws}D` : base;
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

export function CareerAnalyticsSections({
  stats,
}: {
  stats: EmceeCareerStats;
}) {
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
    overallRecord,
    streak,
    recentForm,
    judgeVotes,
    formatSplits,
    viewsTrend,
    judgingCoverage,
    avgViews,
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

  const hasJudged = overallRecord.judgedCount > 0;
  const showFullJudging = overallRecord.judgedCount >= 3;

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

  const hasScoredWins =
    overallRecord.unanimousWins > 0 || overallRecord.splitWins > 0;

  if (!hasJudged && splitRows.length === 0 && !showViewsTrend) {
    return null;
  }

  return (
    <BattleTooltipProvider delayDuration={60} skipDelayDuration={150}>
      <div className="flex flex-col gap-10">
        {/* 1. Judging & Form Profile */}
        {hasJudged && (
          <section
            data-testid="emcee-judging-profile"
            className="flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                  Judging Profile
                </h2>
                {showFullJudging && streak && streak.count >= 2 && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-none border",
                      streak.type === "win"
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/35"
                        : "bg-red-500/15 text-red-400 border-red-500/35"
                    )}
                  >
                    {streak.type === "win" ? "W" : "L"}
                    {streak.count} Streak
                  </span>
                )}
              </div>

              {/* Last 5 Form Squares */}
              {recentForm.length > 0 && (
                <div
                  data-testid="emcee-recent-form"
                  className="flex items-center gap-2"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground/70">
                    Form
                  </span>
                  <div className="flex items-center gap-1">
                    {recentForm.map((battle) => {
                      const bucket = toContribBucket(battle.outcome);
                      const style = OUTCOME_STYLES[bucket];
                      return (
                        <BattleSquareTooltip key={battle.id} battle={battle}>
                          <Link
                            href={`/battle/${battle.slug}`}
                            data-testid="recent-form-square"
                            aria-label={`${battle.matchupLabel} — ${style.label}`}
                            className={cn(
                              "w-[18px] h-[18px] rounded-none flex items-center justify-center text-[9px] font-black text-white/95 transition-transform duration-150 hover:scale-110 hover:ring-1 hover:ring-white/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                              style.squareClass
                            )}
                          >
                            {style.shortCode}
                          </Link>
                        </BattleSquareTooltip>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {showFullJudging ? (
              <>
                {/* Segmented W / D / L Proportion Bar */}
                <div
                  data-testid="judging-proportion-bar"
                  className="w-full h-2 bg-neutral-900 rounded-none overflow-hidden flex gap-px"
                  role="img"
                  aria-label={`Judged record: ${overallRecord.wins} wins, ${overallRecord.losses} losses${overallRecord.draws > 0 ? `, ${overallRecord.draws} draws` : ""}`}
                >
                  {overallRecord.wins > 0 && (
                    <div
                      className="h-full bg-emerald-500"
                      style={{
                        width: `${(overallRecord.wins / overallRecord.judgedCount) * 100}%`,
                      }}
                    />
                  )}
                  {overallRecord.draws > 0 && (
                    <div
                      className="h-full bg-sky-400/85"
                      style={{
                        width: `${(overallRecord.draws / overallRecord.judgedCount) * 100}%`,
                      }}
                    />
                  )}
                  {overallRecord.losses > 0 && (
                    <div
                      className="h-full bg-red-500/85"
                      style={{
                        width: `${(overallRecord.losses / overallRecord.judgedCount) * 100}%`,
                      }}
                    />
                  )}
                </div>

                {/* Clean 4-column typographic strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 pt-1">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight">
                      {formatRecordShort(
                        overallRecord.wins,
                        overallRecord.losses,
                        overallRecord.draws
                      )}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {overallRecord.judgedCount} Judged
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight">
                      {overallRecord.winRate !== null
                        ? `${overallRecord.winRate}%`
                        : "—"}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Win Rate
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight">
                      {hasScoredWins ? overallRecord.unanimousWins : "—"}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {hasScoredWins
                        ? `Unanimous · ${overallRecord.splitWins} Split`
                        : "Clean Wins"}
                    </span>
                  </div>

                  {judgeVotes.voteSharePct !== null ? (
                    <div className="flex flex-col gap-0.5">
                      <span
                        data-testid="judge-vote-share"
                        className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight"
                      >
                        {judgeVotes.voteSharePct}%
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold tabular-nums">
                        Judge Votes ({judgeVotes.votesFor}–
                        {judgeVotes.votesAgainst})
                      </span>
                    </div>
                  ) : avgViews > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight">
                        {formatViews(avgViews)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                        Avg Views
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xl font-black text-foreground tracking-tight tabular-nums leading-tight">
                        —
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                        Judge Votes
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Compact rookie / small-sample fallback (< 3 judged battles) */
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="font-bold text-foreground tabular-nums">
                  {formatRecordShort(
                    overallRecord.wins,
                    overallRecord.losses,
                    overallRecord.draws
                  )}
                </span>
                <span>
                  across {overallRecord.judgedCount} judged{" "}
                  {overallRecord.judgedCount === 1 ? "battle" : "battles"}
                </span>
                {judgeVotes.voteSharePct !== null && (
                  <span className="font-mono text-[11px] tabular-nums">
                    · {judgeVotes.votesFor}–{judgeVotes.votesAgainst} judge
                    votes
                  </span>
                )}
              </div>
            )}

            {judgingCoverage.missingResultCount > 0 && (
              <p className="text-[11px] text-muted-foreground/65 leading-relaxed">
                {judgingCoverage.missingResultCount} judged{" "}
                {judgingCoverage.missingResultCount === 1
                  ? "battle does"
                  : "battles do"}{" "}
                not have recorded results yet.
              </p>
            )}
          </section>
        )}

        {/* 2. Competitive Splits (1v1 vs Multi, Tournament vs Standard, Vocal Style) */}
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

        {/* 3. Views Per Battle Trend Sparkline */}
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
      </div>
    </BattleTooltipProvider>
  );
}

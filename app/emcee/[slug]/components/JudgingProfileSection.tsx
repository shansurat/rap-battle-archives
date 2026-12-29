"use client";

import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EmceeCareerStats } from "../types";
import {
  BattleSquareTooltip,
  BattleTooltipProvider,
  OUTCOME_STYLES,
  toContribBucket,
} from "./BattleSquareTooltip";

function formatRecordShort(wins: number, losses: number, draws: number): string {
  const base = `${wins}W–${losses}L`;
  return draws > 0 ? `${base}–${draws}D` : base;
}

interface JudgingProfileSectionProps {
  stats: EmceeCareerStats;
  onViewFullStats?: () => void;
}

export function JudgingProfileSection({
  stats,
  onViewFullStats,
}: JudgingProfileSectionProps) {
  const {
    overallRecord,
    streak,
    recentForm,
    judgeVotes,
    judgingCoverage,
    avgViews,
  } = stats;

  const hasJudged = overallRecord.judgedCount > 0;
  if (!hasJudged) return null;

  const showFullJudging = overallRecord.judgedCount >= 3;
  const hasScoredWins =
    overallRecord.unanimousWins > 0 || overallRecord.splitWins > 0;

  return (
    <BattleTooltipProvider>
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
                  "inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] leading-none",
                  streak.type === "win" ? "text-emerald-400" : "text-red-400"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-block w-1.5 h-1.5 rounded-none shrink-0",
                    streak.type === "win" ? "bg-emerald-500" : "bg-red-500"
                  )}
                />
                <span>
                  {streak.type === "win" ? "W" : "L"}
                  {streak.count} Streak
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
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
                            "w-[18px] h-[18px] rounded-none flex items-center justify-center text-[9px] font-black leading-none transition-transform duration-150 hover:scale-110 hover:ring-1 hover:ring-white/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                            style.squareClass,
                            style.squareTextClass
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

            {onViewFullStats && (
              <button
                type="button"
                onClick={onViewFullStats}
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
              >
                Full Stats <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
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
                · {judgeVotes.votesFor}–{judgeVotes.votesAgainst} judge votes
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
    </BattleTooltipProvider>
  );
}

"use client";

import Link from "next/link";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { ArrowRight, Info, Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type {
  EmceeBattleItem,
  EmceeDecisionMarginBucket,
  EmceeDecisionMarginSummary,
  EmceeTournamentStageBreakdown,
} from "../types";
import {
  BattleSquareTooltip,
  OUTCOME_STYLES,
  toContribBucket,
} from "./BattleSquareTooltip";

const MAX_INLINE_SQUARES = 8;

function formatRecordShort(wins: number, losses: number, draws: number): string {
  const base = `${wins}W–${losses}L`;
  return draws > 0 ? `${base}–${draws}D` : base;
}

function getMarginBarClass(bucket: EmceeDecisionMarginBucket): string {
  if (bucket.tone === "win") {
    if (bucket.intensity === "high") return "bg-emerald-500";
    if (bucket.intensity === "medium") return "bg-emerald-500/75";
    return "bg-emerald-400/50";
  }
  if (bucket.tone === "draw") {
    return "bg-sky-400/80";
  }
  if (bucket.intensity === "high") return "bg-red-500";
  if (bucket.intensity === "medium") return "bg-red-500/75";
  return "bg-red-400/50";
}

function formatScorelinesPreview(
  scorelines: Array<{ label: string; count: number }>
): string | null {
  if (scorelines.length === 0) return null;
  return scorelines
    .slice(0, 3)
    .map((s) => (s.count > 1 ? `${s.label} ×${s.count}` : s.label))
    .join(" · ");
}

function MiniBattleSquares({
  battles,
  highlightFinalsWin = false,
}: {
  battles: EmceeBattleItem[];
  highlightFinalsWin?: boolean;
}) {
  if (battles.length === 0) return null;
  const visible = battles.slice(0, MAX_INLINE_SQUARES);
  const overflow = battles.length - visible.length;

  return (
    <div className="flex items-center gap-1 pt-0.5 flex-wrap">
      {visible.map((battle) => {
        const bucket = toContribBucket(battle.outcome);
        const style = OUTCOME_STYLES[bucket];
        const isFinalsWin =
          highlightFinalsWin &&
          battle.outcome === "win" &&
          Boolean(battle.tournament?.stage?.match(/^finals?$|^championship$/i));

        return (
          <BattleSquareTooltip key={battle.id} battle={battle} side="top">
            <Link
              href={`/battle/${battle.slug}`}
              aria-label={`${battle.matchupLabel} — ${style.label}`}
              data-testid="breakdown-battle-square"
              className={cn(
                "w-3.5 h-3.5 rounded-none flex items-center justify-center text-[7px] font-black leading-none hover:scale-110 hover:ring-1 hover:ring-white/80 transition-transform focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground",
                isFinalsWin
                  ? "bg-amber-400 border border-amber-300/60 text-neutral-950"
                  : cn(style.squareClass, style.squareTextClass)
              )}
            >
              {style.shortCode}
            </Link>
          </BattleSquareTooltip>
        );
      })}
      {overflow > 0 && (
        <span className="text-[9px] font-mono text-muted-foreground/70 tabular-nums pl-0.5">
          +{overflow}
        </span>
      )}
    </div>
  );
}

export function DecisionMarginBreakdown({
  summary,
}: {
  summary: EmceeDecisionMarginSummary;
}) {
  if (summary.scoredCount < 3 || summary.buckets.length === 0) {
    return null;
  }

  const maxCount = summary.buckets.reduce(
    (max, b) => Math.max(max, b.count),
    0
  );

  return (
    <section
      data-testid="emcee-decision-margins"
      className="flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Decision Margins
          </h2>
          <TooltipPrimitive.Root>
            <TooltipPrimitive.Trigger asChild>
              <button
                type="button"
                aria-label="About Decision Margins"
                data-testid="decision-margins-info"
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
                avoidCollisions
                collisionPadding={{ top: 100, left: 12, right: 12, bottom: 16 }}
                className={cn(
                  "z-[60] pointer-events-none select-none w-max max-w-[min(260px,calc(100vw-24px))] bg-neutral-900 border border-neutral-700/90 rounded-none px-2.5 py-1.5 font-sans text-[11px] leading-snug text-neutral-200 text-left",
                  "animate-in fade-in-0 duration-100 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
                )}
                style={{
                  filter:
                    "drop-shadow(0 8px 18px rgba(0, 0, 0, 0.85)) drop-shadow(0 1px 2px rgba(0, 0, 0, 0.75))",
                }}
              >
                Groups scored battles by panel margin: Unanimous (shutout),
                Clear Split (2+ vote margin), and 1-Vote (e.g. 3–2, 4–3).
                <TooltipPrimitive.Arrow asChild width={10} height={6}>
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
        </div>

        <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
          {summary.scoredCount} scored
        </span>
      </div>

      <div className="flex flex-col gap-3.5">
        {summary.buckets.map((bucket) => {
          const widthPct =
            maxCount > 0
              ? Math.max(6, Math.round((bucket.count / maxCount) * 100))
              : 0;
          const scorelineText = formatScorelinesPreview(bucket.scorelines);

          return (
            <div
              key={bucket.key}
              data-testid="decision-margin-row"
              data-margin-key={bucket.key}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="font-bold text-foreground truncate">
                    {bucket.label}
                  </span>
                  {scorelineText && (
                    <span className="font-mono text-[10px] text-muted-foreground/75 truncate tabular-nums">
                      {scorelineText}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-2 shrink-0 font-mono text-[11px] tabular-nums">
                  <span className="text-foreground/90 font-semibold">
                    {bucket.count}
                  </span>
                  <span className="text-muted-foreground w-8 text-right">
                    {bucket.pct}%
                  </span>
                </div>
              </div>

              <div className="w-full h-1.5 bg-neutral-800/80 rounded-none overflow-hidden flex">
                <div
                  className={cn("h-full", getMarginBarClass(bucket))}
                  style={{ width: `${widthPct}%` }}
                />
              </div>

              <MiniBattleSquares battles={bucket.battles} />
            </div>
          );
        })}
      </div>

      {summary.unscoredDecidedCount > 0 && (
        <p className="text-[11px] text-muted-foreground/65 leading-relaxed">
          {summary.unscoredDecidedCount} decided{" "}
          {summary.unscoredDecidedCount === 1 ? "battle does" : "battles do"}{" "}
          not have full judge scorecards recorded.
        </p>
      )}
    </section>
  );
}

export function TournamentStageBreakdown({
  breakdown,
  onViewAllTournaments,
}: {
  breakdown: EmceeTournamentStageBreakdown;
  onViewAllTournaments?: () => void;
}) {
  if (breakdown.totalStagedBattles < 2 || breakdown.stages.length === 0) {
    return null;
  }

  const maxStageCount = breakdown.stages.reduce(
    (max, s) => Math.max(max, s.count),
    0
  );

  return (
    <section
      data-testid="emcee-tournament-stages"
      className="flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground shrink-0">
            Tournament Stages
          </h2>
          {breakdown.overallRecord.judgedCount > 0 && (
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75 truncate">
              {formatRecordShort(
                breakdown.overallRecord.wins,
                breakdown.overallRecord.losses,
                breakdown.overallRecord.draws
              )}
              {breakdown.overallRecord.winRate !== null
                ? ` · ${breakdown.overallRecord.winRate}%`
                : ""}
            </span>
          )}
        </div>

        {onViewAllTournaments && breakdown.runsCount > 0 && (
          <button
            type="button"
            onClick={onViewAllTournaments}
            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            All Runs ({breakdown.runsCount}) <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3.5">
        {breakdown.stages.map((stage) => {
          const hasDecided = stage.record.winRate !== null;
          const fallbackFillPct =
            maxStageCount > 0
              ? Math.max(6, Math.round((stage.count / maxStageCount) * 100))
              : 0;
          const isFinalsWithTitle =
            stage.key === "finals" && breakdown.championshipsCount > 0;

          return (
            <div
              key={stage.key}
              data-testid="tournament-stage-row"
              data-stage-key={stage.key}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  {isFinalsWithTitle && (
                    <Trophy
                      solid
                      aria-hidden="true"
                      className="w-3 h-3 text-amber-400/90 shrink-0"
                    />
                  )}
                  <span className="font-bold text-foreground truncate">
                    {stage.label}
                  </span>
                  {stage.upcomingCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.12em] text-neutral-200 leading-none shrink-0">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-block w-1.5 h-1.5 rounded-none shrink-0",
                          OUTCOME_STYLES.upcoming.dotClass
                        )}
                      />
                      <span>Upcoming</span>
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-2 shrink-0 font-mono text-[11px] tabular-nums">
                  <span className="text-muted-foreground">
                    {stage.count} {stage.count === 1 ? "battle" : "battles"}
                  </span>
                  {stage.record.judgedCount > 0 && (
                    <>
                      <span className="text-muted-foreground/40">·</span>
                      <span className="text-foreground/90 font-semibold">
                        {formatRecordShort(
                          stage.record.wins,
                          stage.record.losses,
                          stage.record.draws
                        )}
                      </span>
                    </>
                  )}
                  {hasDecided && (
                    <span
                      className={cn(
                        "font-bold w-9 text-right",
                        stage.record.winRate! >= 50
                          ? "text-emerald-400"
                          : "text-red-400"
                      )}
                    >
                      {stage.record.winRate}%
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full h-1.5 bg-neutral-800/80 rounded-none overflow-hidden flex">
                {stage.record.judgedCount > 0 ? (
                  <>
                    {stage.record.wins > 0 && (
                      <div
                        className="h-full bg-emerald-500/90"
                        style={{
                          width: `${(stage.record.wins / stage.record.judgedCount) * 100}%`,
                        }}
                      />
                    )}
                    {stage.record.draws > 0 && (
                      <div
                        className="h-full bg-sky-400/80"
                        style={{
                          width: `${(stage.record.draws / stage.record.judgedCount) * 100}%`,
                        }}
                      />
                    )}
                    {stage.record.losses > 0 && (
                      <div
                        className="h-full bg-red-500/75"
                        style={{
                          width: `${(stage.record.losses / stage.record.judgedCount) * 100}%`,
                        }}
                      />
                    )}
                  </>
                ) : (
                  <div
                    className="h-full bg-neutral-500/70"
                    style={{ width: `${fallbackFillPct}%` }}
                  />
                )}
              </div>

              <MiniBattleSquares
                battles={stage.battles}
                highlightFinalsWin={stage.key === "finals"}
              />
            </div>
          );
        })}
      </div>

      {breakdown.unstagedBattlesCount > 0 && (
        <p className="text-[11px] text-muted-foreground/65 leading-relaxed">
          {breakdown.unstagedBattlesCount} tournament{" "}
          {breakdown.unstagedBattlesCount === 1 ? "battle does" : "battles do"}{" "}
          not have a round stage recorded.
        </p>
      )}
    </section>
  );
}

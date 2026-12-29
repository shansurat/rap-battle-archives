"use client";

import Link from "next/link";
import Image from "next/image";
import { Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { OUTCOME_STYLES } from "@/lib/utils/outcome-styles";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type {
  EmceeBattleItem,
  EmceeTournamentRun,
  EmceeTournamentStageBreakdown,
} from "../types";
import { OutcomeBadge } from "./OutcomeBadge";
import { OpponentMatchupText } from "./MatchupText";
import {
  BattleSquareTooltip,
  BattleTooltipProvider,
} from "./BattleSquareTooltip";
import { TournamentStageBreakdown } from "./DecisionAndStageBreakdowns";

interface TournamentsTabProps {
  runs: EmceeTournamentRun[];
  stageName?: string;
  stageBreakdown?: EmceeTournamentStageBreakdown;
}

function isTournamentFinalsBattle(battle: EmceeBattleItem): boolean {
  const stage = battle.tournament?.stage?.trim();
  if (!stage) return false;
  return /^finals?$|^championship$/i.test(stage);
}

function getRunStatusMeta(run: EmceeTournamentRun): {
  label: string;
  className: string;
  showTrophy: boolean;
} | null {
  if (run.isChampion) {
    return {
      label: "Champion",
      className: "text-amber-400/95 font-bold",
      showTrophy: true,
    };
  }
  if (run.isRunnerUp) {
    return {
      label: "Runner-Up",
      className: "text-neutral-300 font-semibold",
      showTrophy: false,
    };
  }
  if (run.placement === 3) {
    return {
      label: "3rd Place",
      className: "text-neutral-300 font-semibold",
      showTrophy: false,
    };
  }
  if (run.isOngoing) {
    return {
      label: run.furthestStage ? `Ongoing · ${run.furthestStage}` : "Ongoing",
      className: "text-amber-400/85 font-mono",
      showTrophy: false,
    };
  }
  if (run.furthestStage) {
    return {
      label: run.furthestStage,
      className: "text-muted-foreground font-mono",
      showTrophy: false,
    };
  }
  return null;
}

function getRunSquareColor(battle: EmceeBattleItem): string {
  if (battle.outcome === "win") {
    return isTournamentFinalsBattle(battle)
      ? "bg-amber-400"
      : OUTCOME_STYLES.win.dotClass;
  }
  if (battle.outcome === "loss") return OUTCOME_STYLES.loss.dotClass;
  if (battle.outcome === "draw") return OUTCOME_STYLES.draw.dotClass;
  if (battle.outcome === "upcoming") {
    return OUTCOME_STYLES.upcoming.squareClass;
  }
  return "bg-neutral-600/80";
}

export function TournamentsTab({
  runs,
  stageName,
  stageBreakdown,
}: TournamentsTabProps) {
  if (runs.length === 0) {
    return (
      <div className="px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <div className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center">
          <Trophy className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            No Tournament Runs
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            No tournament appearances have been archived yet.
          </p>
        </div>
      </div>
    );
  }

  const showStageBreakdown =
    Boolean(stageBreakdown) &&
    stageBreakdown!.totalStagedBattles >= 2 &&
    stageBreakdown!.stages.length > 0;

  return (
    <BattleTooltipProvider>
      <div
        data-testid="emcee-tournaments-tab"
        className="flex flex-col gap-8 px-4 sm:px-8 md:px-0 pt-6 md:pt-0"
      >
        {showStageBreakdown && stageBreakdown && (
          <div className="pb-6 border-b border-border/40">
            <TournamentStageBreakdown breakdown={stageBreakdown} />
          </div>
        )}
        {runs.map((run) => {
          const status = getRunStatusMeta(run);
          return (
            <article
              key={run.tournamentId}
              data-testid="tournament-run-section"
              className="flex flex-col"
            >
              {/* Minimalist Borderless Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-border/40">
                <Link
                  href={`/tournament/${run.slug}`}
                  className="group flex items-center gap-3 min-w-0 flex-1"
                >
                  <div className="relative w-10 h-10 shrink-0 overflow-hidden bg-neutral-950 border border-border/50 rounded-none flex items-center justify-center">
                    {run.logoUrl || run.posterUrl ? (
                      <Image
                        src={run.logoUrl || run.posterUrl!}
                        alt={run.name}
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    ) : (
                      <Trophy
                        solid={run.isChampion}
                        className={cn(
                          "w-4 h-4",
                          run.isChampion
                            ? "text-amber-400/90"
                            : "text-neutral-600"
                        )}
                      />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold text-foreground group-hover:text-neutral-300 transition-colors truncate">
                      {run.name}
                    </h3>
                    {(run.organizationName || run.year) && (
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate tabular-nums">
                        {[
                          run.organizationName,
                          run.year ? String(run.year) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                </Link>

                {/* Plain Right-Aligned Status + Mini Run-Depth Squares (No Chips) */}
                {(run.battles.length > 0 || status) && (
                  <div className="flex items-center gap-3 shrink-0">
                    {run.battles.length > 0 && (
                      <div
                        data-testid="tournament-run-squares"
                        className="flex items-center gap-1"
                      >
                        {run.battles.map((battle) => (
                          <BattleSquareTooltip key={battle.id} battle={battle}>
                            <Link
                              href={`/battle/${battle.slug}`}
                              aria-label={`${battle.tournament?.stage || "Match"}: ${battle.matchupLabel}`}
                              className={cn(
                                "block w-2.5 h-2.5 rounded-none transition-transform duration-150 hover:scale-125 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                                getRunSquareColor(battle)
                              )}
                            />
                          </BattleSquareTooltip>
                        ))}
                      </div>
                    )}

                    {status && (
                      <span
                        data-testid="tournament-run-status"
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[11px] tracking-wide shrink-0",
                          status.className
                        )}
                      >
                        {status.showTrophy && (
                          <Trophy
                            solid
                            aria-hidden="true"
                            className="w-3 h-3 shrink-0"
                          />
                        )}
                        <span>{status.label}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Stage-by-Stage Bracket Path */}
              {run.battles.length > 0 && (
                <div className="divide-y divide-border/30 border-b border-border/30">
                  {run.battles.map((battle) => {
                    const isFinalsWin =
                      isTournamentFinalsBattle(battle) &&
                      battle.outcome === "win";

                    return (
                      <Link
                        key={battle.id}
                        href={`/battle/${battle.slug}`}
                        data-row-accent={isFinalsWin ? "finals-win" : "default"}
                        className={cn(
                          "group flex items-center justify-between gap-3 px-3 py-2.5 border-l-2 transition-colors",
                          isFinalsWin
                            ? "border-l-amber-400/80 bg-amber-500/[0.045] hover:bg-amber-500/[0.08]"
                            : "border-l-transparent hover:bg-card/50"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span
                            className={cn(
                              "w-24 sm:w-28 shrink-0 text-[10px] font-bold uppercase tracking-wider truncate",
                              isFinalsWin
                                ? "text-amber-400/90"
                                : "text-muted-foreground"
                            )}
                          >
                            {battle.tournament?.stage || "Match"}
                          </span>
                          <div className="w-14 shrink-0 flex items-center">
                            <OutcomeBadge
                              outcome={battle.outcome}
                              scoreLabel={battle.scoreLabel}
                            />
                          </div>
                          <span className="text-xs sm:text-sm font-bold text-foreground group-hover:text-neutral-200 truncate">
                            <OpponentMatchupText
                              opponentsLabel={battle.opponentsLabel}
                              teammatesLabel={battle.teammatesLabel}
                              billedAs={battle.billedAs}
                              primaryStageName={stageName}
                            />
                          </span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-[11px] text-muted-foreground">
                          {battle.eventName && (
                            <span className="hidden md:inline truncate max-w-[160px]">
                              {battle.eventName}
                            </span>
                          )}
                          {battle.viewCount > 0 && (
                            <span className="font-mono text-neutral-400 tabular-nums">
                              {formatViews(battle.viewCount)}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </BattleTooltipProvider>
  );
}

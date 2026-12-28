"use client";

import Link from "next/link";
import Image from "next/image";
import { Calendar, Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type { EmceeTournamentRun } from "../types";
import { OutcomeBadge } from "./OverviewTab";
import { OpponentMatchupText } from "./MatchupText";

interface TournamentsTabProps {
  runs: EmceeTournamentRun[];
}

function getRunStatusBadge(run: EmceeTournamentRun) {
  if (run.isChampion) {
    return {
      label: "Champion",
      className:
        "bg-amber-500/15 text-amber-400 border-amber-500/40 font-black",
      showTrophy: true,
    };
  }
  if (run.isRunnerUp) {
    return {
      label: "Runner-Up",
      className: "bg-neutral-200/10 text-neutral-200 border-neutral-500/40",
      showTrophy: false,
    };
  }
  if (run.placement === 3) {
    return {
      label: "3rd Place",
      className: "bg-orange-500/10 text-orange-300 border-orange-500/30",
      showTrophy: false,
    };
  }
  if (run.isOngoing) {
    return {
      label: run.furthestStage ? `Ongoing · ${run.furthestStage}` : "Ongoing",
      className: "bg-amber-500/10 text-amber-300 border-amber-500/30",
      showTrophy: false,
    };
  }
  if (run.furthestStage) {
    return {
      label: run.furthestStage,
      className: "bg-card text-muted-foreground border-border",
      showTrophy: false,
    };
  }
  return null;
}

export function TournamentsTab({ runs }: TournamentsTabProps) {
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

  return (
    <div className="flex flex-col gap-5 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {runs.map((run) => {
        const badge = getRunStatusBadge(run);
        return (
          <article
            key={run.tournamentId}
            className={cn(
              "border bg-card/40 rounded-none overflow-hidden",
              run.isChampion ? "border-amber-500/40" : "border-border/50"
            )}
          >
            {/* Tournament Header */}
            <div className="flex items-center justify-between gap-4 p-4 bg-neutral-950/80 border-b border-border/40">
              <Link
                href={`/tournament/${run.slug}`}
                className="group flex items-center gap-3.5 min-w-0 flex-1"
              >
                <div className="relative w-12 h-12 shrink-0 overflow-hidden bg-neutral-900 border border-border/60 rounded-none flex items-center justify-center">
                  {run.logoUrl || run.posterUrl ? (
                    <Image
                      src={run.logoUrl || run.posterUrl!}
                      alt={run.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : (
                    <Trophy
                      solid={run.isChampion}
                      className={cn(
                        "w-5 h-5",
                        run.isChampion ? "text-amber-400" : "text-neutral-600"
                      )}
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-foreground group-hover:text-neutral-300 transition-colors truncate">
                    {run.name}
                  </h3>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                    {run.organizationName && (
                      <span className="truncate">{run.organizationName}</span>
                    )}
                    {run.organizationName && run.year && (
                      <span
                        aria-hidden="true"
                        className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
                      />
                    )}
                    {run.year && (
                      <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                        <Calendar aria-hidden="true" className="w-3 h-3 opacity-65" />
                        <span>{run.year}</span>
                      </span>
                    )}
                  </div>
                </div>
              </Link>

              {badge && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border rounded-none shrink-0",
                    badge.className
                  )}
                >
                  {badge.showTrophy && (
                    <Trophy solid aria-hidden="true" className="w-3 h-3" />
                  )}
                  <span>{badge.label}</span>
                </span>
              )}
            </div>

            {/* Stage-by-Stage Bracket Path */}
            {run.battles.length > 0 && (
              <div className="divide-y divide-border/30">
                {run.battles.map((battle) => (
                  <Link
                    key={battle.id}
                    href={`/battle/${battle.slug}`}
                    className="group flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-card/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="w-24 sm:w-28 shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                        {battle.tournament?.stage || "Match"}
                      </span>
                      <OutcomeBadge
                        outcome={battle.outcome}
                        scoreLabel={battle.scoreLabel}
                      />
                      <span className="text-xs sm:text-sm font-bold text-foreground group-hover:text-neutral-200 truncate">
                        <OpponentMatchupText
                          opponentsLabel={battle.opponentsLabel}
                          teammatesLabel={battle.teammatesLabel}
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
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

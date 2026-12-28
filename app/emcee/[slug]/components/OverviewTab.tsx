"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Clock,
  Play,
  SquareUser,
  Trophy,
} from "@/components/ui/icons";
import { cn, formatDate } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type {
  EmceeBattleItem,
  EmceeBattleOutcome,
  EmceeCareerStats,
  EmceeProfileData,
} from "../types";
import { BattleContribGrid } from "./BattleContribGrid";
import { CareerAnalyticsSections } from "./CareerAnalyticsSections";
import { MatchupText, OpponentMatchupText } from "./MatchupText";

interface OverviewTabProps {
  profile: EmceeProfileData;
  battles: EmceeBattleItem[];
  stats: EmceeCareerStats;
  onSelectYear: (year: string) => void;
  onViewAllTournaments: () => void;
}

export function OutcomeBadge({
  outcome,
  scoreLabel,
}: {
  outcome: EmceeBattleOutcome;
  scoreLabel?: string | null;
}) {
  if (outcome === "win") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-none shrink-0">
        <span>W</span>
        {scoreLabel && (
          <span className="font-mono font-bold text-emerald-300/90">
            {scoreLabel}
          </span>
        )}
      </span>
    );
  }
  if (outcome === "loss") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/30 rounded-none shrink-0">
        <span>L</span>
        {scoreLabel && (
          <span className="font-mono font-bold text-red-300/80">
            {scoreLabel}
          </span>
        )}
      </span>
    );
  }
  if (outcome === "draw") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-neutral-700/40 text-neutral-200 border border-neutral-600/50 rounded-none shrink-0">
        <span>Draw</span>
        {scoreLabel && <span className="font-mono">{scoreLabel}</span>}
      </span>
    );
  }
  if (outcome === "upcoming") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded-none shrink-0">
        Upcoming
      </span>
    );
  }
  if (outcome === "promo") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-neutral-800/80 text-neutral-300 border border-neutral-700/70 rounded-none shrink-0">
        Promo
      </span>
    );
  }
  if (outcome === "tryout") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-none shrink-0">
        Tryout
      </span>
    );
  }
  if (outcome === "unofficial") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-neutral-800/80 text-neutral-400 border border-neutral-700/60 rounded-none shrink-0">
        Unofficial
      </span>
    );
  }
  return null;
}

interface CareerMilestoneEntry {
  key: string;
  label: string;
  battle: EmceeBattleItem;
  sublabel: string;
}

export function OverviewTab({
  profile,
  battles,
  stats,
  onSelectYear,
  onViewAllTournaments,
}: OverviewTabProps) {
  // Deduplicated Career Milestones (Debut, Most Viewed, Latest)
  const milestones: CareerMilestoneEntry[] = [];
  const seenMilestoneIds = new Set<string>();

  if (stats.debutBattle) {
    seenMilestoneIds.add(stats.debutBattle.id);
    milestones.push({
      key: "debut",
      label: "Debut",
      battle: stats.debutBattle,
      sublabel: [
        stats.debutBattle.eventName || stats.debutBattle.primaryLeagueName,
        stats.debutBattle.yearInt ? String(stats.debutBattle.yearInt) : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  if (
    stats.topBattle &&
    stats.topBattle.viewCount > 0 &&
    !seenMilestoneIds.has(stats.topBattle.id)
  ) {
    seenMilestoneIds.add(stats.topBattle.id);
    milestones.push({
      key: "top",
      label: "Most Viewed",
      battle: stats.topBattle,
      sublabel: [
        `${formatViews(stats.topBattle.viewCount)} views`,
        stats.topBattle.yearInt ? String(stats.topBattle.yearInt) : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  if (stats.latestBattle && !seenMilestoneIds.has(stats.latestBattle.id)) {
    seenMilestoneIds.add(stats.latestBattle.id);
    milestones.push({
      key: "latest",
      label: "Latest",
      battle: stats.latestBattle,
      sublabel: [
        stats.latestBattle.eventName || stats.latestBattle.primaryLeagueName,
        stats.latestBattle.yearInt ? String(stats.latestBattle.yearInt) : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  return (
    <div className="flex flex-col gap-10 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Upcoming Matchup Banner */}
      {stats.upcomingBattle && (
        <Link
          href={`/battle/${stats.upcomingBattle.slug}`}
          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-amber-500/10 border border-amber-500/40 hover:border-amber-400/80 rounded-none transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400 rounded-none">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400 block">
                Upcoming Matchup
              </span>
              <p className="text-sm sm:text-base font-extrabold text-foreground truncate">
                <MatchupText text={stats.upcomingBattle.matchupLabel} />
              </p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {[
                  stats.upcomingBattle.primaryLeagueName,
                  stats.upcomingBattle.eventName,
                  stats.upcomingBattle.effectiveDate
                    ? formatDate(stats.upcomingBattle.effectiveDate)
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-400 group-hover:text-amber-300 shrink-0">
            View Matchup <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      )}

      {/* GitHub Contributions-Style Battle Activity Grid */}
      <BattleContribGrid
        battles={battles}
        activityByYear={stats.activityByYear}
        onSelectYear={onSelectYear}
      />

      {/* Prioritized Career Analytics (Judging Profile · Splits · Views Trend) */}
      <CareerAnalyticsSections stats={stats} />

      {/* Career Milestones (Debut · Most Viewed · Latest) */}
      {milestones.length >= 2 && (
        <section
          data-testid="emcee-career-milestones"
          className="flex flex-col gap-3"
        >
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Milestones
          </h2>
          <div
            className={cn(
              "grid grid-cols-1 bg-card/50 border border-border/40 divide-y sm:divide-y-0 sm:divide-x divide-border/40 rounded-none",
              milestones.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
            )}
          >
            {milestones.map((m) => (
              <Link
                key={m.key}
                href={`/battle/${m.battle.slug}`}
                className="group p-4 flex flex-col gap-1.5 hover:bg-card/80 transition-colors min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    {m.label}
                  </span>
                  <OutcomeBadge outcome={m.battle.outcome} />
                </div>
                <p className="text-sm font-extrabold text-foreground group-hover:text-neutral-200 truncate">
                  <OpponentMatchupText
                    opponentsLabel={m.battle.opponentsLabel}
                    teammatesLabel={m.battle.teammatesLabel}
                  />
                </p>
                {m.sublabel && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    {m.sublabel}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Championship Honors Strip */}
      {stats.championships.length > 0 && (
        <section
          data-testid="emcee-championships"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Titles
            </h2>
            {stats.tournamentRuns.length > stats.championships.length && (
              <button
                type="button"
                onClick={onViewAllTournaments}
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
              >
                All Runs ({stats.tournamentRuns.length}){" "}
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="flex flex-col divide-y divide-border/30 border-y border-border/30">
            {stats.championships.map((champ) => (
              <Link
                key={champ.tournamentId}
                href={`/tournament/${champ.slug}`}
                className="group flex items-center justify-between gap-4 py-2.5 -mx-2 px-2 hover:bg-card/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Trophy
                    solid
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-amber-400/85 shrink-0"
                  />
                  <span className="text-sm font-bold text-foreground group-hover:text-white truncate transition-colors">
                    {champ.name}
                  </span>
                </div>
                {(champ.organizationName || champ.year) && (
                  <span className="text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                    {[
                      champ.organizationName,
                      champ.year ? String(champ.year) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Leagues Breakdown Box */}
      {stats.leagueBreakdown.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Leagues
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-card/50 border border-border/40 p-5 rounded-none">
            {stats.leagueBreakdown.map((league) => {
              const leagueInner = (
                <>
                  <div className="relative w-12 h-12 shrink-0 overflow-hidden rounded-none border border-border bg-neutral-950 flex items-center justify-center">
                    {league.logoUrl ? (
                      <Image
                        src={league.logoUrl}
                        alt={league.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="font-black text-base text-neutral-500">
                        {league.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground group-hover:text-neutral-300 transition-colors truncate">
                        {league.name}
                      </span>
                      {league.isActive === false && (
                        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                          Former
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground flex-wrap">
                      {league.battlesCount > 0 && (
                        <span>
                          <strong className="text-foreground/90 font-semibold">
                            {league.battlesCount}
                          </strong>{" "}
                          {league.battlesCount === 1 ? "battle" : "battles"}
                        </span>
                      )}
                      {league.wins + league.losses > 0 && (
                        <>
                          <span
                            aria-hidden="true"
                            className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
                          />
                          <span className="font-mono text-[10px]">
                            {league.wins}W–{league.losses}L
                          </span>
                        </>
                      )}
                      {league.divisionName && (
                        <>
                          <span
                            aria-hidden="true"
                            className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
                          />
                          <span className="truncate">{league.divisionName}</span>
                        </>
                      )}
                      {league.debutYear && (
                        <>
                          <span
                            aria-hidden="true"
                            className="w-1 h-1 rounded-none bg-neutral-600 shrink-0"
                          />
                          <span className="tabular-nums">
                            Since {league.debutYear}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </>
              );

              return league.slug ? (
                <Link
                  key={league.organizationId}
                  href={`/league/${league.slug}`}
                  className="group flex items-center gap-3.5 min-w-0"
                >
                  {leagueInner}
                </Link>
              ) : (
                <div
                  key={league.organizationId}
                  className="flex items-center gap-3.5 min-w-0"
                >
                  {leagueInner}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Rematches & Tag-Team Partners */}
      {(stats.frequentOpponents.length > 0 ||
        stats.tagTeamPartners.length > 0) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {stats.frequentOpponents.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                Rematches
              </h2>
              <div className="flex flex-col gap-2">
                {stats.frequentOpponents.slice(0, 4).map((opp) => {
                  const rowInner = (
                    <>
                      <div className="relative w-9 h-9 shrink-0 overflow-hidden rounded-none border border-border bg-neutral-950 flex items-center justify-center">
                        {opp.avatarUrl ? (
                          <Image
                            src={opp.avatarUrl}
                            alt={opp.stageName}
                            fill
                            sizes="36px"
                            className="object-cover"
                          />
                        ) : (
                          <SquareUser
                            size={14}
                            className="text-muted-foreground"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-foreground group-hover:text-neutral-300 truncate">
                          {opp.stageName}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {opp.battlesCount} battles
                          {opp.wins + opp.losses > 0
                            ? ` · ${opp.wins}W–${opp.losses}L`
                            : ""}
                        </p>
                      </div>
                    </>
                  );

                  return opp.slug ? (
                    <Link
                      key={opp.emceeId || opp.stageName}
                      href={`/emcee/${opp.slug}`}
                      className="group flex items-center gap-3 p-2.5 bg-card/40 border border-border/40 hover:border-border rounded-none transition-colors"
                    >
                      {rowInner}
                    </Link>
                  ) : (
                    <div
                      key={opp.emceeId || opp.stageName}
                      className="flex items-center gap-3 p-2.5 bg-card/40 border border-border/40 rounded-none"
                    >
                      {rowInner}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {stats.tagTeamPartners.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                Tag-Team Partners
              </h2>
              <div className="flex flex-col gap-2">
                {stats.tagTeamPartners.slice(0, 4).map((partner) => {
                  const rowInner = (
                    <>
                      <div className="relative w-9 h-9 shrink-0 overflow-hidden rounded-none border border-border bg-neutral-950 flex items-center justify-center">
                        {partner.avatarUrl ? (
                          <Image
                            src={partner.avatarUrl}
                            alt={partner.stageName}
                            fill
                            sizes="36px"
                            className="object-cover"
                          />
                        ) : (
                          <SquareUser
                            size={14}
                            className="text-muted-foreground"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-foreground group-hover:text-neutral-300 truncate">
                          {partner.stageName}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {partner.battlesCount}{" "}
                          {partner.battlesCount === 1 ? "battle" : "battles"}
                          {partner.wins + partner.losses > 0
                            ? ` · ${partner.wins}W–${partner.losses}L`
                            : ""}
                        </p>
                      </div>
                    </>
                  );

                  return partner.slug ? (
                    <Link
                      key={partner.emceeId || partner.stageName}
                      href={`/emcee/${partner.slug}`}
                      className="group flex items-center gap-3 p-2.5 bg-card/40 border border-border/40 hover:border-border rounded-none transition-colors"
                    >
                      {rowInner}
                    </Link>
                  ) : (
                    <div
                      key={partner.emceeId || partner.stageName}
                      className="flex items-center gap-3 p-2.5 bg-card/40 border border-border/40 rounded-none"
                    >
                      {rowInner}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Crews */}
      {profile.crews.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Crews
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {profile.crews.map((crew) => {
              const content = (
                <>
                  {crew.logoUrl && (
                    <div className="relative w-5 h-5 overflow-hidden rounded-none shrink-0 bg-neutral-900">
                      <Image
                        src={crew.logoUrl}
                        alt={crew.name}
                        fill
                        sizes="20px"
                        className="object-cover"
                      />
                    </div>
                  )}
                  <span>{crew.name}</span>
                  {!crew.isActiveMember && (
                    <span className="text-[9px] text-muted-foreground/70">
                      (Former)
                    </span>
                  )}
                </>
              );

              return crew.slug ? (
                <Link
                  key={crew.id}
                  href={`/crew/${crew.slug}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-card border border-border hover:border-foreground/40 text-xs font-bold uppercase tracking-wider text-foreground transition-colors rounded-none"
                >
                  {content}
                </Link>
              ) : (
                <span
                  key={crew.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-card border border-border text-xs font-bold uppercase tracking-wider text-foreground rounded-none"
                >
                  {content}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty Fallback when no battles & no leagues */}
      {stats.totalBattles === 0 && stats.leagueBreakdown.length === 0 && (
        <div className="flex flex-col items-center justify-center p-12 border border-border/50 bg-card/40 rounded-none text-center">
          <Play className="w-7 h-7 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-bold uppercase tracking-wider text-foreground">
            Archive In Progress
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            No battles have been published for {profile.stageName} yet.
          </p>
        </div>
      )}
    </div>
  );
}

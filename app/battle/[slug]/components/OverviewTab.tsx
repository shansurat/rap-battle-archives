"use client";

import { useState } from "react";
import { BattleData } from "./types";
import { formatMatchFormat, cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { SquareUser, Trophy } from "@/components/ui/icons";

interface OverviewTabProps {
  battle: BattleData;
  teamList: any[];
  matchupString: string;
  scoreDisplay: string | null;
  hasJudgments: boolean;
  winnerDisplay: string | null;
}

export function OverviewTab({
  battle,
  teamList,
  matchupString,
  scoreDisplay,
  hasJudgments,
  winnerDisplay,
}: OverviewTabProps) {
  const [hoveredTeam, setHoveredTeam] = useState<number | null>(null);

  // Extract all emcees from teamList to show in the "Cast" section
  const allEmcees = teamList.flat().filter(p => p.emcee);

  const getNaturalSynopsis = () => {
    const isPromo = battle.is_promo;
    const isTryout = battle.is_tryout;
    const isNoShow = false; // We can't access `status` easily unless we add it, but we can check if winner is "No Show" or "Cancelled"
    const isViral = battle.view_count && battle.view_count > 1000000;
    const isClassic = battle.effective_date && (new Date().getFullYear() - new Date(battle.effective_date).getFullYear()) >= 10;
    const language = battle.primary_language ? `${battle.primary_language}-language` : "";
    const format = battle.match_format ? formatMatchFormat(battle.match_format) : "1v1";
    const vocal = battle.vocal_format ? ` (${battle.vocal_format.replace('_', ' ').toLowerCase()})` : "";

    const adjectives = [
      isClassic ? "classic archival" : "",
      isViral ? "viral" : "",
      isPromo ? "promotional" : "",
      isTryout ? "tryout" : "",
      language,
      format
    ].filter(Boolean).join(" ");

    const league = battle.event?.organization?.name;
    const event = battle.event?.event_name;
    const venue = battle.event?.venue_name;
    const locationStr = league && event ? ` at ${league}'s ${event}` : (event ? ` at ${event}` : "");
    const venueStr = venue ? `, held at ${venue}` : "";

    const tournament = battle.tournament;
    const division = battle.division;
    let tournamentStr = "";
    if (tournament) {
      const stage = battle.tournament_stage ? `${battle.tournament_stage} matchup` : "matchup";
      tournamentStr = ` This was a ${stage} in the ${tournament.name} ${tournament.year || ""} tournament`;
      if (division) {
        tournamentStr += ` (${division.name} Division)`;
      }
      tournamentStr += ".";
    } else if (division) {
      tournamentStr = ` This was a ${division.name} Division matchup.`;
    }

    if (!winnerDisplay || winnerDisplay === "Unjudged") {
      return (
        <>The {adjectives} rap battle between <span className="font-semibold text-foreground">{matchupString}</span>{vocal}{locationStr}{venueStr}.{tournamentStr}</>
      );
    }

    if (winnerDisplay === "Draw") {
      return (
        <><span className="font-semibold text-foreground">A Draw</span> between <span className="font-semibold text-foreground">{matchupString}</span> in a {adjectives} rap battle{vocal}{locationStr}{venueStr}.{tournamentStr}</>
      );
    }

    const allEmceesNames = teamList.flat().map(p => p.emcee?.stage_name || p.billed_as);
    const winners = winnerDisplay.split(" / ");
    const losers = allEmceesNames.filter(name => !winners.includes(name));

    if (winners.length > 0 && losers.length > 0) {
      return (
        <><span className="font-semibold text-foreground">{winnerDisplay}</span> defeated <span className="font-semibold text-foreground">{losers.join(" and ")}</span> in a {adjectives} rap battle{vocal}{locationStr}{venueStr}.{tournamentStr}</>
      );
    }

    return (
      <>The {adjectives} rap battle between <span className="font-semibold text-foreground">{matchupString}</span>{vocal}{locationStr}{venueStr}.{tournamentStr}</>
    );
  };

  return (
    <div className="flex flex-col gap-10">
      {/* Synopsis Section */}
      <section className="flex flex-col gap-3">
        <p className="text-base text-muted-foreground leading-relaxed max-w-3xl">
          {getNaturalSynopsis()}
          {hasJudgments && scoreDisplay ? <span className="ml-2 font-medium">Result: {scoreDisplay}</span> : ""}
        </p>
      </section>

      {/* Featured Emcees (Cast) */}
      {teamList.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground border-b border-border/50 pb-2">
            Emcees
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {teamList.map((team: any, tIdx: number) => (
              <div key={tIdx} className="space-y-4">
                {team.map((p: any, pIdx: number) => {
                  const isWinner = battle.winner && Array.isArray(battle.winner) && battle.winner.includes(p.team_side);
                  const isTeam1 = tIdx === 0;
                  const isTeam2 = tIdx === 1;
                  const isTeammateHovered = hoveredTeam === tIdx;

                  // Border and Hover-specific styles (only applies to the exact card hovered)
                  const cardHoverClasses = isTeam1
                    ? "hover:border-blue-500/30"
                    : isTeam2
                    ? "hover:border-red-500/30"
                    : "hover:border-foreground/30";

                  // Background tint (applies to ALL cards in the team if ANY card in the team is hovered)
                  const teamBgClass = isTeammateHovered
                    ? (isTeam1 ? "bg-blue-500/5" : isTeam2 ? "bg-red-500/5" : "bg-muted")
                    : "bg-card";

                  const nameTintClasses = isTeam1
                    ? "group-hover:text-blue-400"
                    : isTeam2
                    ? "group-hover:text-red-400"
                    : "group-hover:text-foreground";

                  return (
                    <Link
                      key={pIdx}
                      href={`/emcee/${p.emcee?.slug}`}
                      onMouseEnter={() => setHoveredTeam(tIdx)}
                      onMouseLeave={() => setHoveredTeam(null)}
                      className={cn(
                        "group relative flex items-center gap-4 p-3 border border-border/50 rounded-md transition-all",
                        cardHoverClasses,
                        teamBgClass
                      )}
                    >
                      <div className="relative w-14 h-14 flex-shrink-0 rounded-sm overflow-hidden border border-border bg-black/50">
                        {p.emcee?.avatar?.storage_path ? (
                          <Image
                            src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${p.emcee.avatar.storage_path}`}
                            alt={p.emcee.stage_name}
                            fill
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                            <SquareUser className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col flex-1 min-w-0 justify-center">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-base font-bold text-foreground truncate transition-colors tracking-tight",
                            nameTintClasses
                          )}>
                            {p.emcee?.stage_name}
                          </span>
                          {isWinner && (
                            <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                          )}
                        </div>
                        {p.billed_as && (
                          <div className="text-[10px] text-muted-foreground italic truncate mt-0.5">
                            Billed as {p.billed_as}
                          </div>
                        )}
                        {p.battle_participant_crews && p.battle_participant_crews.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {p.battle_participant_crews.map((c: any) => (
                              <span key={c.crew?.id} className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest bg-background border border-border/50 px-1.5 py-0.5 rounded-sm">
                                {c.crew?.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Key Details (Crew) */}
      <section className="flex flex-col gap-3">
        <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground border-b border-border/50 pb-2">
          Details
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {battle.event?.organization && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">League</span>
              <Link href={`/leagues/${battle.event.organization.slug}`} className="text-sm font-medium text-foreground hover:text-blue-400 transition-colors">
                {battle.event.organization.name}
              </Link>
            </div>
          )}

          {battle.event && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Event</span>
              <Link href={`/events/${battle.event.slug}`} className="text-sm font-medium text-foreground hover:text-blue-400 transition-colors truncate">
                {battle.event.event_name || "Official Event"}
              </Link>
            </div>
          )}

          {battle.event?.venue_name && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Venue</span>
              <span className="text-sm font-medium text-foreground truncate">
                {battle.event.venue_name}
              </span>
            </div>
          )}

          {battle.division && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Division</span>
              <span className="text-sm font-medium text-foreground">
                {battle.division.name}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

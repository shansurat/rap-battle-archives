"use client";

import { useState } from "react";
import { BattleData } from "./types";
import { formatMatchFormat, cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { SquareUser, Trophy, Swords, Gavel } from "@/components/ui/icons";

interface OverviewTabProps {
  battle: BattleData;
  teamList: any[];
  matchupString: string;
  scoreDisplay: string | null;
  hasJudgments: boolean;
  winnerDisplay: string | null;
  judgments?: any[];
  judgeStats?: Record<string, { fought: number; judged: number }>;
}

export function OverviewTab({
  battle,
  teamList,
  matchupString,
  scoreDisplay,
  hasJudgments,
  winnerDisplay,
  judgments = [],
  judgeStats = {}
}: OverviewTabProps) {
  const [hoveredTeam, setHoveredTeam] = useState<number | null>(null);

  // Extract all emcees from teamList to show in the "Cast" section
  const allEmcees = teamList.flat().filter(p => p.emcee);

  const judgesByTeam = judgments.reduce((acc: Record<string, any[]>, j: any) => {
    const side = String(j.voted_for_team || "Draw");
    if (!acc[side]) acc[side] = [];
    acc[side].push(j);
    return acc;
  }, {});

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

      {/* Judges (Decision) */}
      {judgments.length > 0 && (() => {
        // Find the winning side to display the winner's image
        let winningSide: string | null = null;
        const scoreCounts: Record<string, number> = {};
        judgments.forEach((j: any) => {
          const side = String(j.voted_for_team);
          if (side !== "Draw" && side !== "null" && side !== "Unjudged" && side !== "undefined") {
            scoreCounts[side] = (scoreCounts[side] || 0) + 1;
          }
        });

        let maxVotes = 0;
        let isTie = false;
        for (const side in scoreCounts) {
          if (scoreCounts[side] > maxVotes) {
            maxVotes = scoreCounts[side];
            winningSide = side;
            isTie = false;
          } else if (scoreCounts[side] === maxVotes) {
            isTie = true;
          }
        }
        if (isTie) winningSide = null;

        let winningTeam: any[] = [];
        if (winningSide) {
          winningTeam = teamList.find(t => t.length > 0 && String(t[0].team_side) === winningSide) || [];
        }

        return (
          <section className="flex flex-col gap-3 mt-4">
            <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground border-b border-border/50 pb-2">
              Verdict
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-2">
              {/* Column 1: Final Verdict */}
              {scoreDisplay && (
                <div className="flex flex-col justify-center items-center p-8 bg-card/50 border border-border/50 rounded-sm text-center h-full">
                  {winningTeam.length > 0 ? (
                    <div className="flex justify-center -space-x-3 mb-4 relative">
                      {winningTeam.map((p: any, idx: number) => {
                        const avatarPath = p.emcee?.avatar?.storage_path;
                        return (
                          <div
                            key={idx}
                            className="relative w-20 h-20 rounded-none overflow-hidden border-2 border-background bg-card shrink-0"
                            style={{ zIndex: winningTeam.length - idx }}
                          >
                            {avatarPath ? (
                              <Image
                                src={`https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${avatarPath}`}
                                alt={p.emcee?.stage_name || p.billed_as || "Winner"}
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <SquareUser className="w-8 h-8 text-muted-foreground/30" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {/* Floating tiny trophy over the winner image */}
                      <div className="absolute -bottom-2 -right-2 bg-background border border-border p-1.5 rounded-sm z-20">
                        <Trophy className="w-4 h-4 text-yellow-500" />
                      </div>
                    </div>
                  ) : (
                    <Trophy className="w-10 h-10 text-yellow-500 mb-4" />
                  )}

                  <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-3">
                    {winnerDisplay && winnerDisplay !== "Draw" ? "Winner" : "Final Verdict"}
                  </div>
                  <div className="text-3xl font-black tracking-tighter text-foreground leading-none mb-2">
                    {winnerDisplay || "Draw"}
                  </div>
                  <div className="text-sm font-bold text-muted-foreground tracking-widest">
                    {scoreDisplay}
                  </div>
                </div>
              )}

              {/* Column 2: Judges Breakdown */}
              <div className={cn("flex flex-col justify-center gap-8 min-w-0", !scoreDisplay && "md:col-span-2")}>
                {teamList.map((team, tIdx) => {
                  const side = String(team[0]?.team_side || tIdx + 1);
                  const teamName = team.map((p: any) => p.emcee?.stage_name || p.billed_as || "Unknown").join(" / ");
                  const judgesForSide = judgments.filter((j: any) => String(j.voted_for_team) === side);

                  return (
                    <div key={side} className="space-y-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground border-b border-border/50 pb-2">
                        <span className="text-foreground">{judgesForSide.length}</span> voted for <span className="text-foreground normal-case ml-1 font-bold text-sm tracking-tight">{teamName}</span>
                      </div>

                      {judgesForSide.length > 0 && (
                        <div className="flex flex-wrap gap-x-4 gap-y-4">
                          {judgesForSide.map((j: any, jIdx: number) => {
                            const judgeName = j.judge?.emcee?.stage_name || j.judge?.guest_name || "Official Judge";
                            const avatarPath = j.judge?.emcee?.avatar?.storage_path;
                            const guestImg = j.judge?.guest_image_url;
                            const isEmcee = !!j.judge?.emcee;
                            const stats = judgeStats?.[j.judge?.id] || { fought: 0, judged: 0 };

                            const cardContent = (
                              <>
                                <div className="relative w-14 h-14 md:w-16 md:h-16 rounded-none overflow-hidden border border-border group-hover:border-neutral-500 shrink-0 bg-card transition-colors">
                                  {avatarPath || guestImg ? (
                                    <Image
                                      src={avatarPath ? `https://aylxknwqjoxkmqmysocb.supabase.co/storage/v1/object/public/images/${avatarPath}` : guestImg}
                                      alt={judgeName}
                                      fill
                                      className="object-cover transition-all duration-300 group-hover:scale-105 grayscale group-hover:grayscale-0"
                                      unoptimized={!avatarPath}
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-muted-foreground/30 text-[10px] font-black uppercase">
                                      {judgeName.charAt(0)}
                                    </div>
                                  )}
                                </div>
                                <div className="flex flex-col items-center text-center">
                                  <span className="text-xs font-bold text-foreground group-hover:text-foreground transition-colors tracking-tight line-clamp-1">
                                    {judgeName}
                                  </span>
                                  <div className="flex items-center gap-2.5 text-[10px] font-bold font-mono text-muted-foreground mt-1 select-none opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                    {isEmcee && (
                                      <div className="flex items-center gap-1" title={`${stats.fought} battles fought`}>
                                        <Swords className="w-3 h-3 text-muted-foreground" />
                                        <span>{stats.fought}</span>
                                      </div>
                                    )}
                                    <div className="flex items-center gap-1" title={`${stats.judged} battles judged`}>
                                      <Gavel className="w-3 h-3 text-muted-foreground" />
                                      <span>{stats.judged}</span>
                                    </div>
                                  </div>
                                </div>
                              </>
                            );

                            if (isEmcee && j.judge.emcee.slug) {
                              return (
                                <Link
                                  key={jIdx}
                                  href={`/emcee/${j.judge.emcee.slug}`}
                                  className="group flex flex-col items-center gap-3 transition-all"
                                >
                                  {cardContent}
                                </Link>
                              );
                            }

                            return (
                              <div
                                key={jIdx}
                                className="group flex flex-col items-center gap-3 transition-all"
                              >
                                {cardContent}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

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

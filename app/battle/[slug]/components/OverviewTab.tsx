"use client";

import { useState } from "react";
import { BattleData } from "./types";
import { formatMatchFormat, cn, getStorageUrl } from "@/lib/utils";
import { resolveEventOrganizers } from "@/lib/utils/event-organizers";
import Link from "next/link";
import Image from "next/image";
import { SquareUser, Trophy, Swords, Gavel, Shield } from "@/components/ui/icons";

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

// Helper for ordinal numbers with superscript
function formatOrdinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  const suffix = (s[(v - 20) % 10] || s[v] || s[0]);
  return (
    <>{n}<sup>{suffix}</sup></>
  );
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

  const organizers = resolveEventOrganizers(battle.event);

  return (
    <div className="flex flex-col gap-10 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Key Details */}
      <section className="flex flex-col gap-6">
        {/* League, Event, Tournament, Division Box */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 bg-card/60 p-6 rounded-md">
          {organizers.length > 0 && (
            <div className="flex items-center gap-4">
              {organizers.some((o) => o.logoUrl) && (
                organizers.length === 1 ? (
                  <div className="relative w-14 h-14 rounded-full overflow-hidden shrink-0 border border-border bg-card">
                    <img src={organizers[0].logoUrl!} alt={organizers[0].name} className="absolute inset-0 w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="flex items-center -space-x-3 shrink-0">
                    {organizers.slice(0, 3).map((org, idx) => (
                      <div
                        key={org.id}
                        style={{ zIndex: 10 - idx }}
                        className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-card bg-card flex items-center justify-center"
                      >
                        {org.logoUrl ? (
                          <img src={org.logoUrl} alt={org.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-muted-foreground">{org.name.charAt(0)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )
              )}
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  {organizers.length > 1 ? "Leagues" : "League"}
                </span>
                <div className="flex items-center flex-wrap gap-x-1.5 text-sm font-bold text-foreground">
                  {organizers.map((org, idx) => (
                    <span key={org.id} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-muted-foreground font-normal">×</span>}
                      {org.slug ? (
                        <Link href={`/league/${org.slug}`} className="hover:text-muted-foreground transition-colors">
                          {org.name}
                        </Link>
                      ) : (
                        <span>{org.name}</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {battle.event && (
            <div className="flex items-center gap-4">
              {(battle.event.logo?.storage_path || battle.event.parent_event?.logo?.storage_path || battle.event.poster?.storage_path) && (
                <div className="relative w-14 h-14 rounded-md overflow-hidden shrink-0 border border-border bg-card">
                  {battle.event?.logo?.storage_path || battle.event?.parent_event?.logo?.storage_path ? (
                    <Image
                      src={getStorageUrl(battle.event.logo?.storage_path || battle.event.parent_event?.logo?.storage_path)}
                      alt={battle.event.event_name || "Event"}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <Image
                      src={getStorageUrl(battle.event.poster?.storage_path)}
                      alt={battle.event.event_name || "Event"}
                      fill
                      className="object-cover"
                    />
                  )}
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Event</span>
                <Link href={`/events/${battle.event.slug}`} className="text-sm font-bold text-foreground hover:text-blue-400 transition-colors truncate max-w-[200px] md:max-w-[250px]">
                  {battle.event.event_name || "Official Event"}
                </Link>
              </div>
            </div>
          )}

          {battle.tournament && (
            <div className="flex items-center gap-4">
              {battle.tournament.logo?.storage_path && (
                <div className="relative w-14 h-14 rounded-md overflow-hidden shrink-0 border border-border bg-card">
                  <Image src={getStorageUrl(battle.tournament.logo.storage_path)} alt={battle.tournament.name} fill className="object-cover" />
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Tournament</span>
                <Link href={`/tournaments/${battle.tournament.slug}`} className="text-sm font-bold text-foreground hover:text-blue-400 transition-colors truncate max-w-[200px] md:max-w-[250px]">
                  {battle.tournament.name} {battle.tournament_stage && <span className="text-muted-foreground font-normal">({battle.tournament_stage})</span>}
                </Link>
              </div>
            </div>
          )}

          {battle.division && (
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-md border border-border bg-card flex items-center justify-center text-muted-foreground shrink-0">
                <Shield className="w-6 h-6 text-muted-foreground" />
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Division</span>
                <span className="text-sm font-bold text-foreground">
                  {battle.division.name}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Venue, Host Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 px-2">
          {(battle.event?.venue_name || battle.event?.parent_event?.venue_name) && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Venue</span>
              <span className="text-sm font-medium text-foreground truncate">
                {battle.event?.venue_name || battle.event?.parent_event?.venue_name}
              </span>
            </div>
          )}

          {(battle.event?.city || battle.event?.country || battle.event?.parent_event?.city || battle.event?.parent_event?.country) && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Location</span>
              <span className="text-sm font-medium text-foreground truncate">
                {[
                  battle.event?.city || battle.event?.parent_event?.city,
                  battle.event?.country || battle.event?.parent_event?.country
                ].filter(Boolean).join(", ")}
              </span>
            </div>
          )}

          {(battle.host || battle.guest_host_name) && (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Host</span>
              {battle.host?.slug ? (
                <Link href={`/emcee/${battle.host.slug}`} className="text-sm font-medium text-foreground hover:text-blue-400 transition-colors truncate">
                  {battle.host.stage_name}
                </Link>
              ) : (
                <span className="text-sm font-medium text-foreground truncate">
                  {battle.host?.stage_name || battle.guest_host_name}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Featured Emcees (Cast) */}
      {teamList.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Emcees
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teamList.map((team: any, tIdx: number) => (
              <div key={tIdx} className="space-y-4">
                {team.map((p: any, pIdx: number) => {
                  const isWinner = battle.winner && Array.isArray(battle.winner) && battle.winner.includes(p.team_side) && !p.is_unofficial;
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
                    : "bg-card/60";
                  
                  const nameTintClasses = tIdx === 0
                    ? "group-hover:text-blue-400"
                    : tIdx === 1
                      ? "group-hover:text-red-400"
                      : "group-hover:text-foreground";

                  const avatarTintClasses = isTeam1
                    ? "group-hover:bg-blue-500/20 group-hover:text-blue-400"
                    : isTeam2
                      ? "group-hover:bg-red-500/20 group-hover:text-red-400"
                      : "group-hover:bg-muted group-hover:text-foreground";

                  const displayName = p.billed_as || p.emcee?.stage_name || p.guest_name || "Guest";
                  const isGuestParticipant = !p.emcee?.slug;

                  const cardInner = (
                    <>
                      <div className={cn(
                        "relative w-14 h-14 flex-shrink-0 rounded-sm overflow-hidden bg-black/50 transition-colors",
                        p.emcee?.avatar?.storage_path && "border border-border"
                      )}>
                        {p.emcee?.avatar?.storage_path ? (
                          <Image
                            src={getStorageUrl(p.emcee.avatar.storage_path)}
                            alt={p.emcee.stage_name || displayName}
                            fill
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className={cn(
                            "w-full h-full flex items-center justify-center text-muted-foreground/30 text-xl font-black uppercase transition-colors",
                            avatarTintClasses
                          )}>
                            {displayName.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col flex-1 min-w-0 justify-center">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={cn(
                              "text-base font-bold text-foreground truncate transition-colors tracking-tight",
                              !isGuestParticipant && nameTintClasses
                            )}>
                              {displayName}
                            </span>
                            {isWinner && (
                              <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                            )}
                            {isGuestParticipant && (
                              <span className="text-[8px] font-bold font-mono text-muted-foreground uppercase tracking-widest bg-background border border-border/50 px-1.5 py-0.5 rounded-sm shrink-0">
                                Guest
                              </span>
                            )}
                            {p.is_unofficial && (
                              <span className="text-[8px] font-bold font-mono text-muted-foreground uppercase tracking-widest bg-background border border-border/50 px-1.5 py-0.5 rounded-sm shrink-0">
                                Unofficial
                              </span>
                            )}
                          </div>
                        </div>
                        {p.billed_as && p.emcee?.stage_name && p.billed_as !== p.emcee.stage_name && (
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
                    </>
                  );

                  if (isGuestParticipant) {
                    return (
                      <div
                        key={pIdx}
                        onMouseEnter={() => setHoveredTeam(tIdx)}
                        onMouseLeave={() => setHoveredTeam(null)}
                        className={cn(
                          "group relative flex items-center gap-4 p-4 rounded-md transition-all border border-transparent",
                          teamBgClass
                        )}
                      >
                        {cardInner}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={pIdx}
                      href={`/emcee/${p.emcee.slug}`}
                      onMouseEnter={() => setHoveredTeam(tIdx)}
                      onMouseLeave={() => setHoveredTeam(null)}
                      className={cn(
                        "group relative flex items-center gap-4 p-4 rounded-md transition-all cursor-pointer border border-transparent",
                        cardHoverClasses,
                        teamBgClass
                      )}
                    >
                      {cardInner}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Judges (Decision) */}
      {judgments.length > 0 ? (() => {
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
          <section className="flex flex-col gap-4">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Verdict
            </h2>

            <div className="flex items-center gap-4 border-b border-border/30 pb-4">
              <h2 className="text-sm font-black tracking-[0.2em] text-muted-foreground uppercase flex items-center gap-2">
                Overview
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Column 1: Final Verdict */}
              {(scoreDisplay || winnerDisplay) && (
                <div className="flex flex-col justify-center items-center p-8 bg-card/60 rounded-md text-center h-full">
                  {winningTeam.length > 0 ? (
                    <div className="flex justify-center -space-x-3 mb-4 relative">
                      {winningTeam.map((p: any, idx: number) => {
                        const avatarPath = p.emcee?.avatar?.storage_path;
                        return (
                            <div
                              key={idx}
                              className={cn(
                                "relative w-20 h-20 rounded-none overflow-hidden bg-card shrink-0",
                                avatarPath && "border-2 border-background"
                              )}
                              style={{ zIndex: winningTeam.length - idx }}
                            >
                            {avatarPath ? (
                              <Image
                                src={getStorageUrl(avatarPath)}
                                alt={p.billed_as || p.emcee?.stage_name || "Winner"}
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-muted-foreground/30 text-3xl font-black uppercase">
                                {(p.billed_as || p.emcee?.stage_name || "?").charAt(0)}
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
              <div className={cn("flex flex-col justify-center gap-8 min-w-0", !(scoreDisplay || winnerDisplay) && "md:col-span-2")}>
                {(() => {
                  const formatNamesList = (names: string[]) => {
                    if (!names || names.length === 0) return "";
                    if (names.length === 1) return names[0];
                    if (names.length === 2) return `${names[0]} and ${names[1]}`;
                    return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
                  };

                  const teamsWithVotes: any[] = [];
                  const teamsWithZeroVotes: string[] = [];

                  teamList.forEach((team, tIdx) => {
                    const side = String(team[0]?.team_side || tIdx + 1);
                    const teamName = team.map((p: any) => p.billed_as || p.emcee?.stage_name || "Unknown").join(" / ");
                    const judgesForSide = judgments.filter((j: any) => String(j.voted_for_team) === side);

                    if (judgesForSide.length > 0) {
                      teamsWithVotes.push({ side, teamName, judgesForSide });
                    } else {
                      teamsWithZeroVotes.push(teamName);
                    }
                  });

                  return (
                    <>
                      {teamsWithVotes.map(({ side, teamName, judgesForSide }) => (
                    <div key={side} className="space-y-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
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
                                <div className={cn(
                                  "relative w-14 h-14 md:w-16 md:h-16 rounded-md overflow-hidden shrink-0 bg-card/60 transition-colors",
                                  (avatarPath || guestImg) ? "border border-border group-hover:border-neutral-500" : "border border-transparent group-hover:border-neutral-500"
                                )}>
                                  {avatarPath || guestImg ? (
                                    <img
                                      src={avatarPath ? getStorageUrl(avatarPath) : guestImg}
                                      alt={judgeName}
                                      className="absolute inset-0 w-full h-full object-cover transition-all duration-300 group-hover:scale-105 grayscale group-hover:grayscale-0"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-muted-foreground/30 text-[10px] font-black uppercase group-hover:bg-muted group-hover:text-foreground transition-colors">
                                      {judgeName.charAt(0)}
                                    </div>
                                  )}
                                </div>
                                <div className="flex flex-col items-center text-center">
                                  <span className="text-xs font-bold text-foreground group-hover:text-foreground transition-colors tracking-tight max-w-[80px] break-words">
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
                  ))}
                      {teamsWithZeroVotes.length > 0 && (
                        <div className="space-y-4">
                          <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                            <span className="text-foreground">0</span> voted for <span className="text-foreground normal-case ml-1 font-bold text-sm tracking-tight">{formatNamesList(teamsWithZeroVotes)}</span>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </section>
        );
      })() : (
        <section className="flex flex-col gap-4">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Verdict
          </h2>
          <div className="bg-card/40 p-6 rounded-md border border-border/40 text-center flex flex-col items-center justify-center gap-3">
            <Trophy className="w-8 h-8 text-muted-foreground/30" />
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-foreground">
                {battle.is_promo ? "Promotional Match" : battle.is_tryout ? "Tryout Match" : "Unjudged Battle"}
              </span>
              <p className="text-xs text-muted-foreground max-w-md">
                {battle.is_promo 
                  ? "This battle was held as a promotional exhibition match and was not officially judged."
                  : battle.is_tryout 
                    ? "This was a tryout match to evaluate the emcees and has no official judges' verdict."
                    : "No official judges' verdicts or decision cards are recorded for this match."}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* End of OverviewTab */}
    </div>
  );
}

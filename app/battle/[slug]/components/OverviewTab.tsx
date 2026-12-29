"use client";

import { Fragment, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Gavel,
  History,
  MapPin,
  Mic2,
  Play,
  Shield,
  SquareUser,
  Swords,
  Trophy,
} from "@/components/ui/icons";
import { FallbackAvatar, formatViews } from "@/app/battles/cards/battle-card-shared";
import { MatchupText } from "@/app/emcee/[slug]/components/MatchupText";
import { cn, formatDate, formatMatchFormat } from "@/lib/utils";
import { formatOrdinalText } from "../stats";
import type { BattleDetailModel, BattleJudgeVoteItem } from "../types";

interface OverviewTabProps {
  battle: BattleDetailModel;
  showResults: boolean;
  onToggleResults: () => void;
  onJumpToTimestamp: (seconds: number) => void;
}

function getChapterTypeBadge(type: string | null): string {
  switch (type) {
    case "round":
      return "RD";
    case "coin_toss":
      return "CT";
    case "judging":
      return "JD";
    case "interview":
      return "INT";
    default:
      return "CH";
  }
}

function JudgeCard({ judge }: { judge: BattleJudgeVoteItem }) {
  const inner = (
    <>
      <div className="relative w-10 h-10 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/60 group-hover:border-foreground/40 transition-colors flex items-center justify-center">
        {judge.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={judge.avatarUrl}
            alt={judge.name}
            className="w-full h-full object-cover grayscale-[0.25] group-hover:grayscale-0 transition-all duration-200"
          />
        ) : (
          <SquareUser
            aria-hidden="true"
            className="w-4 h-4 text-muted-foreground/70"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-foreground group-hover:text-white truncate">
          {judge.name}
        </span>
        {(judge.foughtCount > 0 || judge.judgedCount > 0) && (
          <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground/75 mt-0.5 tabular-nums">
            {judge.isEmcee && judge.foughtCount > 0 && (
              <span
                className="inline-flex items-center gap-1"
                title={`${judge.foughtCount} battles fought`}
              >
                <Swords aria-hidden="true" className="w-2.5 h-2.5" />
                {judge.foughtCount}
              </span>
            )}
            {judge.judgedCount > 0 && (
              <span
                className="inline-flex items-center gap-1"
                title={`${judge.judgedCount} battles judged`}
              >
                <Gavel aria-hidden="true" className="w-2.5 h-2.5" />
                {judge.judgedCount}
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );

  if (judge.slug) {
    return (
      <Link
        href={`/emcee/${judge.slug}`}
        className="group bg-card/50 hover:bg-card px-3 py-2 flex items-center gap-2.5 transition-colors min-w-0"
      >
        {inner}
      </Link>
    );
  }

  return (
    <div className="bg-card/50 px-3 py-2 flex items-center gap-2.5 min-w-0">
      {inner}
    </div>
  );
}

export function OverviewTab({
  battle,
  showResults,
  onToggleResults,
  onJumpToTimestamp,
}: OverviewTabProps) {
  const [hoveredTeam, setHoveredTeam] = useState<number | null>(null);

  const { decision, organizers, event, division, host } = battle;

  const eventThumbUrl = event?.logoUrl || event?.poster?.url || null;
  const locationParts = [event?.city, event?.country].filter(Boolean);

  // Build adaptive top context cards (zero orphan empty cells!)
  const contextCells: Array<{ key: string; node: ReactNode }> = [];

  if (organizers.length > 0) {
    const primaryOrg = organizers[0];
    const primaryStats =
      battle.orgStats.byId[primaryOrg.id] ||
      (organizers.length === 1 ? battle.orgStats : null);
    const leagueSubline =
      primaryStats && primaryStats.battles > 0
        ? [
            `${primaryStats.battles.toLocaleString()} battles`,
            primaryStats.events > 0
              ? `${primaryStats.events.toLocaleString()} events`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")
        : null;

    const leagueAnchor = organizers.some((o) => o.logoUrl) ? (
      <div className="flex items-center -space-x-2 shrink-0">
        {organizers.slice(0, 3).map((org, idx) => (
          <div
            key={org.id}
            style={{ zIndex: 10 - idx }}
            className="relative w-9 h-9 rounded-none overflow-hidden border border-border/70 bg-neutral-950 flex items-center justify-center"
          >
            {org.logoUrl ? (
              <Image
                src={org.logoUrl}
                alt={org.name}
                fill
                sizes="36px"
                className="object-cover"
              />
            ) : (
              <span className="text-xs font-black text-muted-foreground">
                {org.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
        ))}
      </div>
    ) : (
      <div className="w-9 h-9 rounded-none border border-border/70 bg-neutral-950 flex items-center justify-center shrink-0 text-muted-foreground">
        <Swords aria-hidden="true" className="w-4 h-4" />
      </div>
    );

    contextCells.push({
      key: "league",
      node:
        organizers.length === 1 && primaryOrg.slug ? (
          <Link
            href={`/league/${primaryOrg.slug}`}
            className="group bg-card/65 hover:bg-card p-3.5 flex items-center gap-3 min-w-0 transition-colors"
          >
            {leagueAnchor}
            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                  League
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="w-3 h-3 text-muted-foreground/50 group-hover:text-foreground transition-colors shrink-0"
                />
              </div>
              <span className="text-[13px] font-bold text-foreground group-hover:text-white truncate">
                {primaryOrg.name}
              </span>
              {leagueSubline && (
                <span className="text-[11px] font-mono text-muted-foreground/80 truncate tabular-nums">
                  {leagueSubline}
                </span>
              )}
            </div>
          </Link>
        ) : (
          <div className="bg-card/65 p-3.5 flex items-center gap-3 min-w-0">
            {leagueAnchor}
            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
              <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                {organizers.length > 1 ? "Leagues" : "League"}
              </span>
              <div className="flex items-center flex-wrap gap-x-1 text-[13px] font-bold text-foreground leading-snug">
                {organizers.map((org, idx) => (
                  <Fragment key={org.id}>
                    {idx > 0 && (
                      <span className="text-muted-foreground/60 font-normal">
                        ×
                      </span>
                    )}
                    {org.slug ? (
                      <Link
                        href={`/league/${org.slug}`}
                        className="hover:text-muted-foreground transition-colors truncate"
                      >
                        {org.name}
                      </Link>
                    ) : (
                      <span className="truncate">{org.name}</span>
                    )}
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
        ),
    });
  }

  if (event) {
    const eventSubline = event.parentEvent
      ? `Part of ${event.parentEvent.eventName}`
      : [
          battle.heldDateDisplay,
          battle.orgStats.eventBattles > 0
            ? `${battle.orgStats.eventBattles} ${
                battle.orgStats.eventBattles === 1 ? "battle" : "battles"
              }`
            : null,
        ]
          .filter(Boolean)
          .join(" · ");

    contextCells.push({
      key: "event",
      node: (
        <Link
          href={`/event/${event.slug}`}
          data-testid="overview-event-link"
          className="group bg-card/65 hover:bg-card p-3.5 flex items-center gap-3 min-w-0 transition-colors"
        >
          {eventThumbUrl ? (
            <div className="relative w-9 h-9 rounded-none overflow-hidden shrink-0 border border-border/70 bg-neutral-950">
              <Image
                src={eventThumbUrl}
                alt={event.eventName}
                fill
                sizes="36px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-none border border-border/70 bg-neutral-950 flex items-center justify-center shrink-0 text-muted-foreground group-hover:text-foreground transition-colors">
              <Calendar aria-hidden="true" className="w-4 h-4" />
            </div>
          )}

          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                Event
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="w-3 h-3 text-muted-foreground/50 group-hover:text-foreground transition-colors shrink-0"
              />
            </div>
            <span className="text-[13px] font-bold text-foreground group-hover:text-white truncate">
              {event.eventName}
            </span>
            {eventSubline && (
              <span className="text-[11px] font-mono text-muted-foreground/80 truncate tabular-nums">
                {eventSubline}
              </span>
            )}
          </div>
        </Link>
      ),
    });
  }

  if (division) {
    contextCells.push({
      key: "division",
      node: (
        <div className="bg-card/65 p-3.5 flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-none border border-border/70 bg-neutral-950 flex items-center justify-center shrink-0 text-muted-foreground">
            <Shield aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
              Division
            </span>
            <span className="text-[13px] font-bold text-foreground truncate">
              {division.name}
            </span>
          </div>
        </div>
      ),
    });
  }

  if (event?.venueName || locationParts.length > 0) {
    contextCells.push({
      key: "venue",
      node: (
        <div className="bg-card/65 p-3.5 flex items-center justify-between gap-2.5 min-w-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-none border border-border/70 bg-neutral-950 flex items-center justify-center shrink-0 text-muted-foreground">
              <MapPin aria-hidden="true" className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                Venue &amp; Location
              </span>
              <span
                title={event?.venueName || locationParts.join(", ")}
                className="text-[13px] font-bold text-foreground truncate"
              >
                {event?.venueName || locationParts.join(", ")}
              </span>
              {event?.venueName && locationParts.length > 0 && (
                <span className="text-[11px] text-muted-foreground/85 truncate">
                  {locationParts.join(", ")}
                </span>
              )}
            </div>
          </div>

          {event?.googleMapsUrl && (
            <a
              href={event.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open venue on Google Maps"
              className="inline-flex items-center gap-1 px-2 py-1 border border-border/60 bg-background/60 hover:bg-background text-[9px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors shrink-0 rounded-none"
            >
              <span>Map</span>
              <ExternalLink aria-hidden="true" className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      ),
    });
  } else if (host) {
    contextCells.push({
      key: "host",
      node: host.slug ? (
        <Link
          href={`/emcee/${host.slug}`}
          className="group bg-card/65 hover:bg-card p-3.5 flex items-center gap-3 min-w-0 transition-colors"
        >
          <div className="w-9 h-9 rounded-none border border-border/70 bg-neutral-950 flex items-center justify-center shrink-0 text-muted-foreground group-hover:text-foreground transition-colors">
            <Mic2 aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
                Official Host
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="w-3 h-3 text-muted-foreground/50 group-hover:text-foreground transition-colors shrink-0"
              />
            </div>
            <span className="text-[13px] font-bold text-foreground group-hover:text-white truncate">
              {host.name}
            </span>
          </div>
        </Link>
      ) : (
        <div className="bg-card/65 p-3.5 flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-none border border-border/70 bg-neutral-950 flex items-center justify-center shrink-0 text-muted-foreground">
            <Mic2 aria-hidden="true" className="w-4 h-4" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground font-bold">
              Official Host
            </span>
            <span className="text-[13px] font-bold text-foreground truncate">
              {host.name}
            </span>
          </div>
        </div>
      ),
    });
  }

  const contextGridCols =
    contextCells.length === 1
      ? "grid-cols-1"
      : contextCells.length === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2";

  // Determine winning team members (for verdict portraits)
  const winningMembers = battle.teams
    .filter((team, idx) => {
      const side = team[0]?.teamSide || String(idx + 1);
      return decision.winnerTeamSides.includes(side);
    })
    .flat()
    .filter((p) => !p.isUnofficial);

  const currentMeeting = battle.rematches.find((r) => r.isCurrent) || null;

  return (
    <div
      data-testid="battle-overview-tab"
      className="flex flex-col gap-9 px-4 sm:px-8 md:px-0 pt-6 md:pt-0 pb-8"
    >
      {/* 1. Adaptive Top Context Ribbon (zero orphan blank space, consistent visual anchors) */}
      {contextCells.length > 0 && (
        <section
          data-testid="battle-context-strip"
          data-cell-count={contextCells.length}
          className="flex flex-col"
        >
          <div
            className={cn(
              "grid gap-px bg-border/50 border border-border/60 rounded-none overflow-hidden",
              contextGridCols
            )}
          >
            {contextCells.map((cell) => (
              <Fragment key={cell.key}>{cell.node}</Fragment>
            ))}
          </div>
        </section>
      )}

      {/* 2. Emcees — Clean Two-Zone Editorial Matchup Cards */}
      {battle.teams.length > 0 && (
        <section
          data-testid="battle-tale-of-tape"
          className="flex flex-col gap-3.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Matchup
            </h2>
            {battle.matchFormat && (
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground/75">
                {formatMatchFormat(battle.matchFormat)}
                {battle.vocalFormat
                  ? ` · ${formatMatchFormat(battle.vocalFormat)}`
                  : ""}
              </span>
            )}
          </div>

          <div
            className={cn(
              "grid grid-cols-1 gap-3",
              battle.teams.length >= 2 && "md:grid-cols-2"
            )}
          >
            {battle.teams.map((team, tIdx) => {
              const teamSide = team[0]?.teamSide || String(tIdx + 1);
              const isWinningTeam =
                showResults && decision.winnerTeamSides.includes(teamSide);
              const isTeamHovered = hoveredTeam === tIdx;

              return (
                <div
                  key={teamSide}
                  onMouseEnter={() => setHoveredTeam(tIdx)}
                  onMouseLeave={() => setHoveredTeam(null)}
                  className={cn(
                    "flex flex-col border divide-y divide-border/40 rounded-none transition-colors",
                    isWinningTeam
                      ? "border-emerald-500/40 bg-emerald-500/[0.035]"
                      : isTeamHovered
                        ? "border-foreground/35 bg-card/75"
                        : "border-border/60 bg-card/50"
                  )}
                >
                  {team.map((p) => {
                    const isParticipantWinner =
                      isWinningTeam && !p.isUnofficial;
                    const showBilledDiff =
                      Boolean(p.billedAs) &&
                      p.billedAs!.toLowerCase() !== p.stageName.toLowerCase();

                    const snap = p.snapshot;
                    const enteringRecord =
                      snap.priorDecidedCount > 0
                        ? `${snap.priorWins}W–${snap.priorLosses}L${
                            snap.priorDraws > 0 ? `–${snap.priorDraws}D` : ""
                          }`
                        : null;

                    const appearanceLabel =
                      snap.leagueBattleOrdinal === 1
                        ? "League Debut"
                        : snap.leagueBattleOrdinal &&
                            snap.leagueBattleOrdinal > 1
                          ? `${formatOrdinalText(snap.leagueBattleOrdinal)} League Battle`
                          : snap.overallBattleOrdinal &&
                              snap.overallBattleOrdinal > 1
                            ? `${formatOrdinalText(snap.overallBattleOrdinal)} Battle`
                            : null;

                    const subtitleParts = [
                      p.hometown,
                      appearanceLabel,
                    ].filter(Boolean);

                    return (
                      <div
                        key={p.id}
                        data-testid="matchup-emcee-card"
                        className="p-3.5 flex items-center justify-between gap-3 min-w-0"
                      >
                        {/* Left Zone: Portrait + Name + Clean Non-Truncating Origin/Experience */}
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {p.slug ? (
                            <Link
                              href={`/emcee/${p.slug}`}
                              className="relative w-14 h-14 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/60 hover:border-foreground/50 transition-colors"
                            >
                              {p.avatarUrl ? (
                                <Image
                                  src={p.avatarUrl}
                                  alt={p.displayName}
                                  fill
                                  sizes="56px"
                                  className="object-cover"
                                />
                              ) : (
                                <FallbackAvatar
                                  name={p.displayName}
                                  className="w-full h-full border-none text-base"
                                />
                              )}
                            </Link>
                          ) : (
                            <div className="relative w-14 h-14 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/60">
                              <FallbackAvatar
                                name={p.displayName}
                                className="w-full h-full border-none text-base"
                              />
                            </div>
                          )}

                          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {p.slug ? (
                                <Link
                                  href={`/emcee/${p.slug}`}
                                  className="text-base font-black text-foreground hover:text-neutral-300 tracking-tight truncate transition-colors"
                                >
                                  {p.displayName}
                                </Link>
                              ) : (
                                <span className="text-base font-black text-foreground tracking-tight truncate">
                                  {p.displayName}
                                </span>
                              )}

                              {isParticipantWinner && (
                                <span
                                  data-testid="emcee-winner-badge"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-none shrink-0"
                                >
                                  <Trophy
                                    solid
                                    aria-hidden="true"
                                    className="w-2.5 h-2.5"
                                  />
                                  <span>Winner</span>
                                </span>
                              )}

                              {snap.championshipsCount > 0 && (
                                <span
                                  title={`${snap.championshipsCount} tournament ${
                                    snap.championshipsCount === 1
                                      ? "title"
                                      : "titles"
                                  }`}
                                  aria-label={`${snap.championshipsCount} tournament ${
                                    snap.championshipsCount === 1
                                      ? "title"
                                      : "titles"
                                  }`}
                                  className="inline-flex items-center text-amber-400/90 shrink-0"
                                >
                                  <Trophy
                                    solid
                                    aria-hidden="true"
                                    className="w-3 h-3"
                                  />
                                </span>
                              )}

                              {p.isGuest && (
                                <span className="px-1.5 py-0.5 text-[8px] font-bold font-mono uppercase tracking-widest text-muted-foreground bg-background border border-border/50 rounded-none shrink-0">
                                  Guest
                                </span>
                              )}

                              {p.isUnofficial && (
                                <span className="px-1.5 py-0.5 text-[8px] font-bold font-mono uppercase tracking-widest text-muted-foreground bg-background border border-border/50 rounded-none shrink-0">
                                  Unofficial
                                </span>
                              )}
                            </div>

                            {showBilledDiff && (
                              <p className="text-[11px] text-muted-foreground truncate">
                                AKA {p.stageName}
                              </p>
                            )}

                            {subtitleParts.length > 0 && (
                              <p className="text-xs text-muted-foreground truncate">
                                {subtitleParts.join(" · ")}
                              </p>
                            )}

                            {(p.crews.length > 0 || p.representingOrg) && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                {p.representingOrg &&
                                  (p.representingOrg.slug ? (
                                    <Link
                                      href={`/league/${p.representingOrg.slug}`}
                                      className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-muted/50 text-foreground/85 hover:text-white border border-border/60 rounded-none transition-colors"
                                    >
                                      Rep: {p.representingOrg.name}
                                    </Link>
                                  ) : (
                                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-muted/50 text-foreground/85 border border-border/60 rounded-none">
                                      Rep: {p.representingOrg.name}
                                    </span>
                                  ))}

                                {p.crews.map((crew) =>
                                  crew.slug ? (
                                    <Link
                                      key={crew.id}
                                      href={`/crew/${crew.slug}`}
                                      className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-background hover:bg-card text-muted-foreground hover:text-foreground border border-border/50 rounded-none transition-colors"
                                    >
                                      {crew.name}
                                    </Link>
                                  ) : (
                                    <span
                                      key={crew.id}
                                      className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-background text-muted-foreground border border-border/50 rounded-none"
                                    >
                                      {crew.name}
                                    </span>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Zone: Dedicated Tabular Record Block */}
                        {enteringRecord ? (
                          <div
                            data-testid="matchup-entering-record"
                            className="shrink-0 pl-3 border-l border-border/40 flex flex-col items-end justify-center text-right"
                          >
                            <span className="text-sm font-black font-mono text-foreground tracking-tight tabular-nums leading-tight">
                              {enteringRecord}
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground/80 mt-0.5">
                              Entering
                            </span>
                          </div>
                        ) : snap.leagueBattleOrdinal === 1 ? (
                          <div
                            data-testid="matchup-entering-record"
                            className="shrink-0 pl-3 border-l border-border/40 flex flex-col items-end justify-center text-right"
                          >
                            <span className="text-[11px] font-black font-mono uppercase tracking-wider text-foreground/85 leading-tight">
                              Debut
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground/75 mt-0.5">
                              League
                            </span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Round Chapters Quick-Jump Strip (Conditional) */}
      {battle.isUploaded && battle.primaryChapters.length > 0 && (
        <section
          data-testid="battle-chapters-quickjump"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Jump to Round
            </h2>
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
              {battle.primaryChapters.length} chapters
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {battle.primaryChapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onJumpToTimestamp(ch.startSeconds)}
                className="group inline-flex items-center gap-2 px-2.5 py-1.5 border border-border/50 bg-card/40 hover:bg-card hover:border-foreground/40 rounded-none text-left transition-colors cursor-pointer"
              >
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground/70 group-hover:text-foreground">
                  {getChapterTypeBadge(ch.type)}
                </span>
                <span className="text-xs font-semibold text-foreground/90 group-hover:text-white truncate max-w-[180px]">
                  {ch.title}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums text-muted-foreground group-hover:text-foreground">
                  <Play aria-hidden="true" className="w-2.5 h-2.5" />
                  {ch.timestampStart}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. Tournament Bracket Context Card (Conditional) */}
      {battle.bracketContext && (
        <section
          data-testid="battle-bracket-context"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Tournament Bracket
            </h2>
            <Link
              href={`/tournament/${battle.bracketContext.tournamentSlug}`}
              data-testid="overview-tournament-link"
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>View Bracket</span>
              <ArrowRight aria-hidden="true" className="w-3 h-3" />
            </Link>
          </div>

          <div
            className={cn(
              "border rounded-none overflow-hidden bg-card/40",
              battle.bracketContext.isFinals
                ? "border-amber-500/35"
                : "border-purple-500/30"
            )}
          >
            {/* Tournament Banner Header */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-border/40 bg-card/50">
              <div className="flex items-center gap-3 min-w-0">
                {battle.bracketContext.logoUrl ? (
                  <div className="relative w-9 h-9 rounded-none overflow-hidden shrink-0 border border-border/60 bg-neutral-950">
                    <Image
                      src={battle.bracketContext.logoUrl}
                      alt={battle.bracketContext.tournamentName}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className={cn(
                      "w-9 h-9 rounded-none border flex items-center justify-center shrink-0",
                      battle.bracketContext.isFinals
                        ? "border-amber-500/35 bg-amber-500/10 text-amber-400"
                        : "border-purple-500/30 bg-purple-500/10 text-purple-300"
                    )}
                  >
                    <Trophy solid aria-hidden="true" className="w-4 h-4" />
                  </div>
                )}

                <div className="min-w-0">
                  <Link
                    href={`/tournament/${battle.bracketContext.tournamentSlug}`}
                    className="text-sm font-black text-foreground hover:text-neutral-300 transition-colors truncate block"
                  >
                    {battle.bracketContext.tournamentName}
                  </Link>
                  {battle.bracketContext.totalTournamentBattles > 0 && (
                    <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                      {battle.bracketContext.totalTournamentBattles} bracket
                      battles archived
                    </span>
                  )}
                </div>
              </div>

              {battle.bracketContext.stage && (
                <span
                  className={cn(
                    "px-2 py-0.5 text-[10px] font-black uppercase tracking-widest border rounded-none shrink-0",
                    battle.bracketContext.isFinals
                      ? "bg-amber-500/15 text-amber-400 border-amber-500/35"
                      : "bg-purple-500/12 text-purple-300 border-purple-500/30"
                  )}
                >
                  {battle.bracketContext.stage}
                </span>
              )}
            </div>

            {/* Feeder Matches & Next Match Path */}
            {(battle.bracketContext.feederMatches.length > 0 ||
              battle.bracketContext.nextMatch ||
              battle.bracketContext.isFinals) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border/40">
                {battle.bracketContext.feederMatches.length > 0 && (
                  <div className="bg-card/30 p-3.5 flex flex-col gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      Previous Round
                    </span>
                    <div className="flex flex-col gap-1.5">
                      {battle.bracketContext.feederMatches.map((m) => (
                        <Link
                          key={m.battleId}
                          href={`/battle/${m.slug}`}
                          className="group flex items-center justify-between gap-2 text-xs text-foreground/90 hover:text-white transition-colors"
                        >
                          <span className="font-semibold truncate">
                            <MatchupText text={m.matchupLabel} />
                          </span>
                          {m.stage && (
                            <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                              {m.stage}
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {battle.bracketContext.nextMatch ? (
                  <div
                    className={cn(
                      "bg-card/30 p-3.5 flex flex-col gap-2",
                      battle.bracketContext.feederMatches.length === 0 &&
                        "sm:col-span-2"
                    )}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      Winner Advanced To
                    </span>
                    <Link
                      href={`/battle/${battle.bracketContext.nextMatch.slug}`}
                      className="group flex items-center justify-between gap-2 text-xs text-foreground/90 hover:text-white transition-colors"
                    >
                      <span className="font-semibold truncate">
                        {showResults ? (
                          <MatchupText
                            text={battle.bracketContext.nextMatch.matchupLabel}
                          />
                        ) : (
                          `${battle.bracketContext.nextMatch.stage || "Next Round"} Matchup`
                        )}
                      </span>
                      {battle.bracketContext.nextMatch.stage && (
                        <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                          {battle.bracketContext.nextMatch.stage}
                        </span>
                      )}
                    </Link>
                  </div>
                ) : battle.bracketContext.isFinals ? (
                  <div
                    className={cn(
                      "bg-card/30 p-3.5 flex flex-col justify-center gap-1",
                      battle.bracketContext.feederMatches.length === 0 &&
                        "sm:col-span-2"
                    )}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-amber-400/90">
                      Championship Round
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Deciding match for the {battle.bracketContext.tournamentName}{" "}
                      title.
                    </span>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Head-to-Head / Rematch History Strip (Conditional) */}
      {battle.rematches.length >= 2 && (
        <section
          data-testid="battle-rematch-history"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground inline-flex items-center gap-1.5">
              <History aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Head-to-Head History</span>
            </h2>
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/75">
              {currentMeeting
                ? `Meeting ${currentMeeting.meetingNumber} of ${battle.rematches.length}`
                : `${battle.rematches.length} meetings`}
            </span>
          </div>

          <div className="flex flex-col border border-border/50 divide-y divide-border/40 bg-card/30 rounded-none">
            {battle.rematches.map((meeting) => (
              <Link
                key={meeting.id}
                href={`/battle/${meeting.slug}`}
                aria-current={meeting.isCurrent ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 px-3.5 py-2.5 border-l-2 transition-colors",
                  meeting.isCurrent
                    ? "border-l-amber-400/80 bg-amber-500/[0.045]"
                    : "border-l-transparent hover:bg-card/80"
                )}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-[10px] font-mono font-bold text-muted-foreground/70 tabular-nums w-6 shrink-0">
                    #{meeting.meetingNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-foreground truncate">
                        {meeting.eventName || meeting.matchupLabel}
                      </span>
                      {meeting.isCurrent && (
                        <span className="px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded-none shrink-0">
                          This Battle
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono tabular-nums">
                  {showResults && meeting.winnerLabel && (
                    <span className="text-emerald-400/90 font-semibold truncate max-w-[130px]">
                      {meeting.isDraw ? "Draw" : `${meeting.winnerLabel} won`}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {meeting.date
                      ? formatDate(meeting.date)
                      : meeting.year || "—"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Official Verdict & Judges Breakdown (Fixed — zero duplicate header, handles all 10 states) */}
      <section
        id="battle-verdict"
        data-testid="battle-verdict-section"
        className="flex flex-col gap-3.5 scroll-mt-28"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
            Verdict
          </h2>

          {decision.isDecided && (
            <button
              type="button"
              data-testid="overview-toggle-spoilers-btn"
              onClick={onToggleResults}
              aria-pressed={!showResults}
              className={cn(
                "inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors cursor-pointer",
                showResults
                  ? "text-muted-foreground hover:text-foreground"
                  : "text-amber-400 hover:text-amber-300"
              )}
            >
              {showResults ? (
                <>
                  <EyeOff aria-hidden="true" className="w-3 h-3" />
                  <span>Hide Spoilers</span>
                </>
              ) : (
                <>
                  <Eye aria-hidden="true" className="w-3 h-3" />
                  <span>Reveal Verdict</span>
                </>
              )}
            </button>
          )}
        </div>

        {!showResults && decision.isDecided ? (
          <div
            data-testid="verdict-spoiler-shield"
            className="border border-border/50 bg-card/40 p-8 rounded-none flex flex-col items-center justify-center text-center gap-3"
          >
            <EyeOff
              aria-hidden="true"
              className="w-6 h-6 text-muted-foreground/40"
            />
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-foreground">
                Verdict Hidden
              </span>
              <p className="text-xs text-muted-foreground max-w-sm">
                Winner and judge scorecards are hidden while spoiler-safe mode
                is active.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleResults}
              className="mt-1 px-3 py-1.5 border border-border bg-card hover:bg-accent text-[10px] font-bold uppercase tracking-widest text-foreground rounded-none transition-colors cursor-pointer"
            >
              Reveal Verdict
            </button>
          </div>
        ) : decision.isDecided ? (
          <div className="border border-border/50 bg-card/40 rounded-none overflow-hidden">
            <div
              className={cn(
                "grid grid-cols-1 divide-y md:divide-y-0 md:divide-x divide-border/40",
                battle.judges.length > 0 ? "md:grid-cols-12" : "md:grid-cols-1"
              )}
            >
              {/* Left: Winner / Verdict Summary Card */}
              <div
                className={cn(
                  "p-6 flex flex-col justify-center items-center text-center bg-card/50",
                  battle.judges.length > 0 ? "md:col-span-5" : "md:col-span-1"
                )}
              >
                {winningMembers.length > 0 ? (
                  <div className="flex justify-center -space-x-2.5 mb-4 relative">
                    {winningMembers.map((p, idx) => (
                      <div
                        key={p.id}
                        className="relative w-16 h-16 rounded-none overflow-hidden bg-neutral-950 border border-border shrink-0"
                        style={{ zIndex: winningMembers.length - idx }}
                      >
                        {p.avatarUrl ? (
                          <Image
                            src={p.avatarUrl}
                            alt={p.displayName}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : (
                          <FallbackAvatar
                            name={p.displayName}
                            className="w-full h-full border-none text-2xl"
                          />
                        )}
                      </div>
                    ))}
                    <div className="absolute -bottom-1.5 -right-1.5 bg-background border border-amber-500/40 p-1 rounded-none z-20">
                      <Trophy
                        solid
                        aria-hidden="true"
                        className="w-3.5 h-3.5 text-amber-400"
                      />
                    </div>
                  </div>
                ) : (
                  <Trophy
                    solid
                    aria-hidden="true"
                    className="w-7 h-7 text-muted-foreground/50 mb-3"
                  />
                )}

                <span
                  data-testid="verdict-headline"
                  className="text-[10px] font-black uppercase tracking-[0.22em] text-muted-foreground mb-2"
                >
                  {decision.headlineLabel}
                </span>

                <div
                  data-testid="verdict-winner-name"
                  className="text-2xl sm:text-3xl font-black tracking-tighter text-foreground leading-tight"
                >
                  {decision.winnerLabel || decision.badgeLabel}
                </div>

                {decision.scoreLabel && (
                  <div
                    data-testid="verdict-scoreline"
                    className="mt-2 inline-flex items-center gap-2 font-mono text-sm font-bold text-emerald-400 tabular-nums"
                  >
                    <span>{decision.scoreLabel}</span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-sans font-bold">
                      · {decision.badgeLabel}
                    </span>
                  </div>
                )}

                {decision.kind === "decided-unscored" && (
                  <p
                    data-testid="verdict-unscored-note"
                    className="mt-3 text-[11px] text-muted-foreground max-w-md leading-relaxed"
                  >
                    Official winner recorded. Individual judge scorecards have
                    not yet been archived for this battle.
                  </p>
                )}

                {decision.kind === "no-show" && (
                  <p className="mt-3 text-[11px] text-muted-foreground max-w-md leading-relaxed">
                    Match decided by default due to an opponent no-show.
                  </p>
                )}
              </div>

              {/* Right: Vote Margin Bar + Judges Panel Breakdown */}
              {battle.judges.length > 0 && (
                <div className="md:col-span-7 p-5 flex flex-col gap-5 bg-card/20 min-w-0">
                  {/* Horizontal Vote Margin Split Bar */}
                  {decision.totalVotes > 0 && (
                    <div
                      data-testid="verdict-vote-bar"
                      className="flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-muted-foreground">
                        <span>
                          {decision.totalVotes}{" "}
                          {decision.totalVotes === 1 ? "judge" : "judges"} voted
                        </span>
                        {decision.scoreLabel && (
                          <span className="text-foreground font-bold">
                            {decision.scoreLabel}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-2 bg-neutral-900 border border-border/40 rounded-none overflow-hidden flex">
                        {decision.teamBreakdowns.map((tb) =>
                          tb.votes > 0 ? (
                            <div
                              key={tb.teamSide}
                              style={{
                                width: `${(tb.votes / decision.totalVotes) * 100}%`,
                              }}
                              title={`${tb.teamLabel}: ${tb.votes}`}
                              className={cn(
                                "h-full",
                                tb.isWinningSide
                                  ? "bg-emerald-500"
                                  : "bg-neutral-500/75"
                              )}
                            />
                          ) : null
                        )}
                        {decision.drawJudges.length > 0 && (
                          <div
                            style={{
                              width: `${(decision.drawJudges.length / decision.totalVotes) * 100}%`,
                            }}
                            title={`Draw: ${decision.drawJudges.length}`}
                            className="h-full bg-sky-400/80"
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Grouped Judges List */}
                  <div className="flex flex-col gap-4">
                    {decision.teamBreakdowns.map((tb) => (
                      <div key={tb.teamSide} className="flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            <span className="text-foreground font-mono text-xs mr-1">
                              {tb.votes}
                            </span>
                            voted for{" "}
                            <span className="text-foreground normal-case font-bold tracking-tight ml-0.5">
                              {tb.teamLabel}
                            </span>
                          </span>
                          {tb.votes > 0 && (
                            <span className="text-[10px] font-mono text-muted-foreground/70 tabular-nums">
                              {tb.pct}%
                            </span>
                          )}
                        </div>

                        {tb.judges.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
                            {tb.judges.map((j) => (
                              <JudgeCard key={j.id} judge={j} />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {decision.drawJudges.length > 0 && (
                      <div
                        data-testid="verdict-draw-judges"
                        className="flex flex-col gap-2"
                      >
                        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          <span className="text-sky-300 font-mono text-xs mr-1">
                            {decision.drawJudges.length}
                          </span>
                          voted{" "}
                          <span className="text-sky-300 normal-case font-bold tracking-tight ml-0.5">
                            Draw / Tie
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border/40 border border-border/40 rounded-none overflow-hidden">
                          {decision.drawJudges.map((j) => (
                            <JudgeCard key={j.id} judge={j} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            data-testid="verdict-non-decided"
            className="bg-card/40 p-6 rounded-none border border-border/50 text-center flex flex-col items-center justify-center gap-2.5"
          >
            {decision.kind === "upcoming" ? (
              <Calendar
                aria-hidden="true"
                className="w-6 h-6 text-amber-400/80"
              />
            ) : (
              <Clock
                aria-hidden="true"
                className="w-6 h-6 text-muted-foreground/40"
              />
            )}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-foreground">
                {decision.headlineLabel}
              </span>
              <p className="text-xs text-muted-foreground max-w-md">
                {decision.kind === "upcoming"
                  ? `Scheduled${battle.heldDateDisplay ? ` for ${battle.heldDateDisplay}` : ""}. Official decision will be recorded after the event.`
                  : decision.kind === "promo"
                    ? "Held as a promotional exhibition match without an official judges' decision."
                    : decision.kind === "tryout"
                      ? "Held as a tryout evaluation match without an official judges' decision."
                      : "No official judges' verdict or winner has been recorded for this match."}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 7. More from This Event Strip (Conditional) */}
      {event && battle.siblingBattles.length > 0 && (
        <section
          data-testid="battle-more-from-event"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground truncate">
              More from {event.eventName}
            </h2>
            <Link
              href={`/event/${event.slug}`}
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <span>
                Full Card
                {battle.orgStats.eventBattles > 0
                  ? ` (${battle.orgStats.eventBattles})`
                  : ""}
              </span>
              <ArrowRight aria-hidden="true" className="w-3 h-3" />
            </Link>
          </div>

          <div className="flex flex-col border border-border/50 divide-y divide-border/40 bg-card/30 rounded-none">
            {battle.siblingBattles.map((sib) => (
              <Link
                key={sib.id}
                href={`/battle/${sib.slug}`}
                className={cn(
                  "group flex items-center justify-between gap-3 px-3.5 py-2.5 border-l-2 transition-colors",
                  sib.isFinals
                    ? "border-l-amber-400/80 bg-amber-500/[0.04] hover:bg-amber-500/[0.08]"
                    : sib.tournamentName
                      ? "border-l-purple-400/60 bg-purple-500/[0.025] hover:bg-purple-500/[0.06]"
                      : "border-l-transparent hover:bg-card/80"
                )}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-xs sm:text-sm font-bold text-foreground group-hover:text-white truncate">
                    <MatchupText text={sib.matchupLabel} />
                  </span>
                  {sib.tournamentStage && (
                    <span
                      className={cn(
                        "hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold shrink-0",
                        sib.isFinals ? "text-amber-400/90" : "text-purple-400/85"
                      )}
                    >
                      <Trophy solid aria-hidden="true" className="w-2.5 h-2.5" />
                      <span>{sib.tournamentStage}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono tabular-nums text-muted-foreground">
                  {showResults && sib.winnerLabel && (
                    <span className="hidden sm:inline text-emerald-400/85 truncate max-w-[120px]">
                      {sib.isDraw ? "Draw" : sib.winnerLabel}
                    </span>
                  )}
                  {sib.viewCount > 0 && (
                    <span className="text-neutral-300 font-semibold">
                      {formatViews(sib.viewCount)}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

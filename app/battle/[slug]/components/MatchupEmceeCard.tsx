"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin, Trophy } from "@/components/ui/icons";
import {
  HoverCard,
  HoverCardArrow,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { FallbackAvatar } from "@/app/battles/cards/battle-card-shared";
import { cn } from "@/lib/utils";
import {
  OUTCOME_STYLES,
  toOutcomeStyleBucket,
} from "@/lib/utils/outcome-styles";
import type { BattleParticipantItem, BattlePriorBattleRef } from "../types";
import { OrdinalText } from "./OrdinalText";

interface MatchupEmceeCardProps {
  participant: BattleParticipantItem;
  showResults: boolean;
  primaryLeagueName?: string | null;
  currentTournamentId?: string | null;
  isCurrentBattleFinals?: boolean;
}

function getOutcomeShortCode(
  outcome: BattlePriorBattleRef["outcome"]
): string {
  switch (outcome) {
    case "win":
      return "W";
    case "loss":
      return "L";
    case "draw":
      return "D";
    case "promo":
      return "P";
    default:
      return "–";
  }
}

function getFormSquareClass(outcome: "win" | "loss" | "draw"): string {
  return OUTCOME_STYLES[outcome].dotClass;
}

export function MatchupEmceeCard({
  participant: p,
  showResults,
  primaryLeagueName,
  currentTournamentId,
  isCurrentBattleFinals = false,
}: MatchupEmceeCardProps) {
  const showBilledDiff =
    Boolean(p.billedAs) &&
    p.billedAs!.toLowerCase() !== p.stageName.toLowerCase();

  const snap = p.snapshot;
  const recentPriorForm = snap.recentPriorForm || [];
  const allChampionships = snap.championships || [];

  // Spoiler hygiene: when Hide Spoilers is enabled, hide any championship from the current tournament
  const visibleChampionships = showResults
    ? allChampionships
    : allChampionships.filter(
        (c) => !currentTournamentId || c.tournamentId !== currentTournamentId
      );

  const visibleChampionshipsCount =
    allChampionships.length > 0
      ? visibleChampionships.length
      : !showResults && isCurrentBattleFinals
        ? 0
        : snap.championshipsCount;

  const enteringRecord =
    snap.priorDecidedCount > 0
      ? `${snap.priorWins}W–${snap.priorLosses}L${
          snap.priorDraws > 0 ? `–${snap.priorDraws}D` : ""
        }`
      : null;

  const appearanceNode: ReactNode =
    snap.leagueBattleOrdinal === 1 ? (
      "League Debut"
    ) : snap.leagueBattleOrdinal && snap.leagueBattleOrdinal > 1 ? (
      <>
        <OrdinalText value={snap.leagueBattleOrdinal} /> League Battle
      </>
    ) : snap.overallBattleOrdinal && snap.overallBattleOrdinal > 1 ? (
      <>
        <OrdinalText value={snap.overallBattleOrdinal} /> Battle
      </>
    ) : p.isGuest ? (
      "Guest Appearance"
    ) : null;

  const streakLabel =
    snap.enteringStreak && snap.enteringStreak.count >= 2
      ? snap.enteringStreak.type === "win"
        ? `${snap.enteringStreak.count}W Streak`
        : `${snap.enteringStreak.count}L Skid`
      : null;

  const secondaryBattleContext: ReactNode =
    !streakLabel &&
    snap.priorDecidedCount >= 3 &&
    snap.priorWinRate !== null ? (
      `${snap.priorWinRate}% Win Rate`
    ) : !streakLabel &&
      snap.overallBattleOrdinal &&
      snap.leagueBattleOrdinal &&
      snap.overallBattleOrdinal > snap.leagueBattleOrdinal ? (
      <>
        <OrdinalText value={snap.overallBattleOrdinal} /> Career
      </>
    ) : null;

  const hasBattleSubtitle = Boolean(
    appearanceNode || streakLabel || secondaryBattleContext
  );

  // Career record (only revealed in Hover Card when spoilers are visible)
  const careerDecidedCount =
    snap.careerWins + snap.careerLosses + snap.careerDraws;
  const careerRecordLabel =
    careerDecidedCount > 0
      ? `${snap.careerWins}W–${snap.careerLosses}L${
          snap.careerDraws > 0 ? `–${snap.careerDraws}D` : ""
        }`
      : null;

  const hasHoverDetails = Boolean(
    p.slug ||
      p.hometown ||
      enteringRecord ||
      recentPriorForm.length > 0 ||
      snap.lastPriorBattle ||
      snap.careerBattlesCount > 0 ||
      visibleChampionships.length > 0 ||
      p.crews.length > 0 ||
      p.representingOrg ||
      snap.debutYear
  );

  const visibleInlineCrews = p.crews.slice(0, 2);
  const extraCrewsCount = Math.max(0, p.crews.length - visibleInlineCrews.length);

  const experienceHeadline: ReactNode =
    snap.leagueBattleOrdinal === 1 ? (
      "League Debut"
    ) : snap.leagueBattleOrdinal && snap.leagueBattleOrdinal > 1 ? (
      <>
        <OrdinalText value={snap.leagueBattleOrdinal} /> League Battle
      </>
    ) : snap.overallBattleOrdinal && snap.overallBattleOrdinal > 0 ? (
      <>
        <OrdinalText value={snap.overallBattleOrdinal} /> Career Battle
      </>
    ) : null;

  const experienceSubline: ReactNode =
    snap.overallBattleOrdinal &&
    snap.leagueBattleOrdinal &&
    snap.overallBattleOrdinal > snap.leagueBattleOrdinal ? (
      <>
        <OrdinalText value={snap.overallBattleOrdinal} /> overall
      </>
    ) : (
      primaryLeagueName || null
    );

  const restingCard = (
    <div
      data-testid="matchup-emcee-card"
      className="p-3.5 flex items-center justify-between gap-3 min-w-0"
    >
      {/* Left Zone: Calm Static Portrait + Name + Battle-First Context */}
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        {p.slug ? (
          <Link
            href={`/emcee/${p.slug}`}
            data-testid="matchup-emcee-avatar"
            className="relative w-14 h-14 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/40"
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
          <div
            data-testid="matchup-emcee-avatar"
            className="relative w-14 h-14 rounded-none overflow-hidden shrink-0 bg-neutral-950 border border-border/40"
          >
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
                className="text-[15px] sm:text-base font-black text-foreground hover:text-neutral-300 tracking-tight truncate transition-colors"
              >
                {p.displayName}
              </Link>
            ) : (
              <span className="text-[15px] sm:text-base font-black text-foreground tracking-tight truncate">
                {p.displayName}
              </span>
            )}

            {visibleChampionshipsCount > 0 && (
              <span
                title={`${visibleChampionshipsCount} tournament ${
                  visibleChampionshipsCount === 1 ? "title" : "titles"
                }`}
                aria-label={`${visibleChampionshipsCount} tournament ${
                  visibleChampionshipsCount === 1 ? "title" : "titles"
                }`}
                className="inline-flex items-center gap-0.5 text-amber-400/90 shrink-0"
              >
                <Trophy solid aria-hidden="true" className="w-3 h-3" />
                {visibleChampionshipsCount > 1 && (
                  <span className="text-[10px] font-mono font-bold tabular-nums">
                    ×{visibleChampionshipsCount}
                  </span>
                )}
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
            <p className="text-[11px] text-muted-foreground/75 truncate">
              AKA {p.stageName}
            </p>
          )}

          {hasBattleSubtitle ? (
            <p
              data-testid="matchup-emcee-subtitle"
              className="text-xs text-muted-foreground truncate flex items-center gap-1.5"
            >
              {appearanceNode && (
                <span className="truncate">{appearanceNode}</span>
              )}
              {appearanceNode && (streakLabel || secondaryBattleContext) && (
                <span
                  aria-hidden="true"
                  className="text-muted-foreground/40 shrink-0"
                >
                  ·
                </span>
              )}
              {streakLabel && (
                <span
                  data-testid="matchup-entering-streak"
                  className={cn(
                    "shrink-0 tabular-nums",
                    snap.enteringStreak?.type === "win"
                      ? "text-emerald-400/90 font-semibold"
                      : "text-rose-400/80 font-medium"
                  )}
                >
                  {streakLabel}
                </span>
              )}
              {secondaryBattleContext && (
                <span className="text-muted-foreground/75 shrink-0 tabular-nums">
                  {secondaryBattleContext}
                </span>
              )}
            </p>
          ) : p.hometown ? (
            <p
              data-testid="matchup-emcee-subtitle"
              className="text-[11px] text-muted-foreground/60 truncate"
            >
              {p.hometown}
            </p>
          ) : null}

          {(visibleInlineCrews.length > 0 || p.representingOrg) && (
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

              {visibleInlineCrews.map((crew) =>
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

              {extraCrewsCount > 0 && (
                <span className="text-[9px] font-mono text-muted-foreground/70">
                  +{extraCrewsCount}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Zone: Dedicated Tabular Record + Entering Form Micro-Squares */}
      {enteringRecord ? (
        <div
          data-testid="matchup-entering-record"
          className="shrink-0 pl-3 border-l border-border/40 flex flex-col items-end justify-center text-right"
        >
          <span className="text-sm font-black font-mono text-foreground tracking-tight tabular-nums leading-tight">
            {enteringRecord}
          </span>
          {recentPriorForm.length > 0 && (
            <div
              data-testid="matchup-entering-form"
              aria-label={`Entering form: ${recentPriorForm
                .map((f) => getOutcomeShortCode(f.outcome))
                .join(", ")}`}
              className="flex items-center gap-1 mt-1"
            >
              {recentPriorForm.map((item) => (
                <span
                  key={item.battleId}
                  data-outcome={item.outcome}
                  className={cn(
                    "w-1.5 h-1.5 rounded-none",
                    getFormSquareClass(item.outcome)
                  )}
                />
              ))}
            </div>
          )}
          <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 mt-1">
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
          <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/70 mt-0.5">
            League
          </span>
        </div>
      ) : null}
    </div>
  );

  if (!hasHoverDetails) {
    return restingCard;
  }

  const showCareerRow = showResults && snap.careerBattlesCount > 0;
  const showCredentialsStrip = Boolean(
    showCareerRow ||
      visibleChampionships.length > 0 ||
      p.crews.length > 0 ||
      p.representingOrg
  );

  return (
    <HoverCard openDelay={220} closeDelay={120}>
      <HoverCardTrigger asChild>{restingCard}</HoverCardTrigger>
      <HoverCardContent
        data-testid="matchup-emcee-hover-card"
        side="top"
        align="center"
        sideOffset={8}
        avoidCollisions
        collisionPadding={{ top: 100, left: 12, right: 12, bottom: 16 }}
        className="z-[60] w-80 p-0 bg-neutral-950 border border-neutral-700/90 rounded-none shadow-none"
        style={{
          filter:
            "drop-shadow(0 12px 28px rgba(0, 0, 0, 0.9)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.75))",
        }}
      >
        {/* 1. Header: Portrait, Name, Full Hometown & Debut Year */}
        <div className="px-3.5 py-3 border-b border-border/40 flex items-start gap-3">
          <div className="relative w-10 h-10 rounded-none overflow-hidden shrink-0 bg-neutral-900 border border-border/50">
            {p.avatarUrl ? (
              <Image
                src={p.avatarUrl}
                alt={p.displayName}
                fill
                sizes="40px"
                className="object-cover"
              />
            ) : (
              <FallbackAvatar
                name={p.displayName}
                className="w-full h-full border-none text-xs"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-black text-foreground tracking-tight truncate">
                {p.displayName}
              </span>
              {snap.debutYear && (
                <span className="text-[10px] font-mono text-muted-foreground/75 tabular-nums shrink-0">
                  Since {snap.debutYear}
                </span>
              )}
            </div>
            {showBilledDiff && (
              <p className="text-[10px] text-muted-foreground/75 truncate">
                AKA {p.stageName}
              </p>
            )}
            {p.hometown && (
              <p
                data-testid="hover-emcee-hometown"
                className="mt-1 flex items-start gap-1 text-[11px] text-muted-foreground leading-snug"
              >
                <MapPin
                  aria-hidden="true"
                  className="w-3 h-3 shrink-0 mt-0.5 text-muted-foreground/70"
                />
                <span>{p.hometown}</span>
              </p>
            )}
          </div>
        </div>

        {/* 2. Entering Snapshot KPI Strip (100% Spoiler-Free) */}
        {(enteringRecord || experienceHeadline) && (
          <div
            className={cn(
              "grid gap-px bg-border/40 border-b border-border/40",
              enteringRecord && experienceHeadline
                ? "grid-cols-2"
                : "grid-cols-1"
            )}
          >
            {enteringRecord && (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Entering Record
                </span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {enteringRecord}
                </span>
                {snap.priorWinRate !== null && (
                  <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                    {snap.priorWinRate}% win rate
                  </span>
                )}
              </div>
            )}

            {experienceHeadline && (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Experience
                </span>
                <span className="text-xs font-bold text-foreground leading-snug truncate">
                  {experienceHeadline}
                </span>
                {experienceSubline && (
                  <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums truncate">
                    {experienceSubline}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. Entering Form & Last Prior Battle (100% Spoiler-Free) */}
        {(recentPriorForm.length > 0 || snap.lastPriorBattle) && (
          <div className="px-3.5 py-2.5 border-b border-border/40 space-y-2.5">
            {recentPriorForm.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                    Entering Form (Last {recentPriorForm.length})
                  </span>
                  {streakLabel && (
                    <span
                      className={cn(
                        "text-[9px] font-mono font-bold uppercase tracking-wider tabular-nums",
                        snap.enteringStreak?.type === "win"
                          ? "text-emerald-400"
                          : "text-rose-400"
                      )}
                    >
                      {streakLabel}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {recentPriorForm.map((item) => {
                    const style =
                      OUTCOME_STYLES[toOutcomeStyleBucket(item.outcome)];
                    return (
                      <Link
                        key={item.battleId}
                        href={`/battle/${item.slug}`}
                        data-testid="entering-form-square"
                        title={`${getOutcomeShortCode(item.outcome)} vs ${
                          item.opponentLabel
                        }${item.eventName ? ` · ${item.eventName}` : ""}${
                          item.year ? ` (${item.year})` : ""
                        }`}
                        className={cn(
                          "w-[18px] h-[18px] rounded-none flex items-center justify-center text-[9px] font-black leading-none transition-transform duration-150 hover:scale-110 hover:ring-1 hover:ring-white/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
                          style.squareClass,
                          style.squareTextClass
                        )}
                      >
                        {getOutcomeShortCode(item.outcome)}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {snap.lastPriorBattle && (() => {
              const lastStyle =
                OUTCOME_STYLES[
                  toOutcomeStyleBucket(snap.lastPriorBattle.outcome)
                ];
              return (
              <Link
                href={`/battle/${snap.lastPriorBattle.slug}`}
                data-testid="hover-last-prior-battle"
                className="group flex items-center justify-between gap-2 bg-neutral-900/70 hover:bg-neutral-900 border border-border/50 px-2.5 py-1.5 rounded-none transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70 shrink-0">
                    Last
                  </span>
                  <span className="inline-flex items-center gap-1 leading-none shrink-0 select-none">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-block w-1.5 h-1.5 rounded-none shrink-0",
                        lastStyle.dotClass
                      )}
                    />
                    <span
                      className={cn(
                        "text-[10px] font-black uppercase",
                        lastStyle.tooltipMetaClass
                      )}
                    >
                      {getOutcomeShortCode(snap.lastPriorBattle.outcome)}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-foreground group-hover:text-white truncate">
                      vs {snap.lastPriorBattle.opponentLabel}
                    </span>
                    {(snap.lastPriorBattle.eventName ||
                      snap.lastPriorBattle.year) && (
                      <span className="block text-[9px] font-mono text-muted-foreground/75 truncate tabular-nums">
                        {[
                          snap.lastPriorBattle.eventName,
                          snap.lastPriorBattle.year,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                </div>
                <ArrowUpRight
                  aria-hidden="true"
                  className="w-3 h-3 text-muted-foreground/50 group-hover:text-foreground shrink-0 transition-colors"
                />
              </Link>
              );
            })()}
          </div>
        )}

        {/* 4. Career Summary, Titles & Crews (Spoiler-Aware) */}
        {showCredentialsStrip && (
          <div className="px-3.5 py-2.5 border-b border-border/40 space-y-2">
            {showCareerRow && (
              <div
                data-testid="hover-career-record"
                className="flex items-baseline justify-between gap-2 text-[11px]"
              >
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0">
                  Career
                </span>
                <span className="font-mono text-foreground/90 tabular-nums text-right">
                  {snap.careerBattlesCount}{" "}
                  {snap.careerBattlesCount === 1 ? "battle" : "battles"}
                  {careerRecordLabel ? ` · ${careerRecordLabel}` : ""}
                  {snap.careerWinRate !== null ? ` (${snap.careerWinRate}%)` : ""}
                </span>
              </div>
            )}

            {visibleChampionships.length > 0 && (
              <div
                data-testid="hover-titles-list"
                className="flex items-start justify-between gap-3"
              >
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0 mt-1">
                  {visibleChampionships.length === 1 ? "Title" : "Titles"}
                </span>
                <div className="flex flex-wrap justify-end gap-x-2.5 gap-y-1">
                  {visibleChampionships.map((title) =>
                    title.slug ? (
                      <Link
                        key={title.tournamentId}
                        href={`/tournament/${title.slug}`}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400/95 hover:text-amber-300 transition-colors"
                      >
                        <Trophy
                          solid
                          aria-hidden="true"
                          className="w-2.5 h-2.5 shrink-0"
                        />
                        <span>{title.name}</span>
                      </Link>
                    ) : (
                      <span
                        key={title.tournamentId}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400/95"
                      >
                        <Trophy
                          solid
                          aria-hidden="true"
                          className="w-2.5 h-2.5 shrink-0"
                        />
                        <span>{title.name}</span>
                      </span>
                    )
                  )}
                </div>
              </div>
            )}

            {(p.crews.length > 0 || p.representingOrg) && (
              <div className="flex items-start justify-between gap-3">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0 mt-1">
                  Crews
                </span>
                <div className="flex flex-wrap justify-end gap-1">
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
                        className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-card/60 hover:bg-card text-muted-foreground hover:text-foreground border border-border/50 rounded-none transition-colors"
                      >
                        {crew.name}
                      </Link>
                    ) : (
                      <span
                        key={crew.id}
                        className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-card/60 text-muted-foreground border border-border/50 rounded-none"
                      >
                        {crew.name}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Footer Profile Link */}
        {p.slug && (
          <Link
            href={`/emcee/${p.slug}`}
            data-testid="hover-view-profile-link"
            className="px-3.5 py-2 bg-neutral-950 hover:bg-neutral-900 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>View Emcee Profile</span>
            <ArrowUpRight aria-hidden="true" className="w-3 h-3" />
          </Link>
        )}

        <HoverCardArrow asChild width={12} height={7}>
          <svg
            aria-hidden="true"
            data-testid="matchup-hover-card-caret"
            viewBox="0 0 12 7"
            className="block overflow-visible -mt-px"
          >
            <path d="M0 0 L12 0 L6 6.5 Z" className="fill-neutral-950" />
            <path
              d="M0.5 0.5 L6 6 L11.5 0.5"
              fill="none"
              className="stroke-neutral-700/90"
              strokeWidth="1"
            />
          </svg>
        </HoverCardArrow>
      </HoverCardContent>
    </HoverCard>
  );
}

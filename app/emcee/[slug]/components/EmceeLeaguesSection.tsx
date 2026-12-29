"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Trophy } from "@/components/ui/icons";
import {
  HoverCard,
  HoverCardArrow,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import { cn } from "@/lib/utils";
import type { EmceeBattleOutcome, EmceeLeagueSummary } from "../types";

interface EmceeLeaguesSectionProps {
  leagues: EmceeLeagueSummary[];
  onSelectLeague?: (leagueName: string) => void;
}

function formatLeagueSpan(league: EmceeLeagueSummary): string | null {
  if (league.battlesCount === 0 && league.debutYear) {
    return `Since ${league.debutYear}`;
  }
  if (league.firstYear && league.lastYear) {
    return league.firstYear === league.lastYear
      ? String(league.firstYear)
      : `${league.firstYear}–${league.lastYear}`;
  }
  if (league.debutYear) {
    return `Since ${league.debutYear}`;
  }
  return null;
}

function getFormSquareClass(outcome: "win" | "loss" | "draw"): string {
  switch (outcome) {
    case "win":
      return "bg-emerald-500";
    case "loss":
      return "bg-rose-500/80";
    case "draw":
      return "bg-sky-400/80";
  }
}

function getFormTileClass(outcome: EmceeBattleOutcome): string {
  switch (outcome) {
    case "win":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/35 hover:border-emerald-400/70";
    case "loss":
      return "bg-rose-500/15 text-rose-400 border-rose-500/35 hover:border-rose-400/70";
    case "draw":
      return "bg-sky-500/15 text-sky-300 border-sky-500/35 hover:border-sky-400/70";
    default:
      return "bg-muted/35 text-muted-foreground border-border/50 hover:border-foreground/40";
  }
}

function getOutcomeShortCode(outcome: EmceeBattleOutcome): string {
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

function EmceeLeagueCard({
  league,
  isMultiLeague,
  onSelectLeague,
}: {
  league: EmceeLeagueSummary;
  isMultiLeague: boolean;
  onSelectLeague?: (leagueName: string) => void;
}) {
  const hasRecord = league.wins + league.losses + league.draws > 0;
  const recordLabel = hasRecord
    ? `${league.wins}W–${league.losses}L${
        league.draws > 0 ? `–${league.draws}D` : ""
      }`
    : null;
  const spanLabel = formatLeagueSpan(league);
  const recentForm = league.recentForm || [];
  const championships = league.championships || [];

  const subtitleParts = [
    spanLabel,
    league.totalViews > 0 ? `${formatViews(league.totalViews)} views` : null,
    league.divisionName,
  ].filter(Boolean);

  const showTopBattle = Boolean(
    league.topBattle &&
      league.topBattle.viewCount > 0 &&
      league.topBattle.slug !== league.debutBattle?.slug
  );

  const hasHoverDetails = Boolean(
    league.battlesCount > 0 ||
      league.slug ||
      championships.length > 0 ||
      league.divisionName
  );

  const logoBox = (
    <div
      data-testid="emcee-league-logo"
      className="relative w-10 h-10 shrink-0 overflow-hidden rounded-none border border-border/40 bg-neutral-950 flex items-center justify-center"
    >
      {league.logoUrl ? (
        <Image
          src={league.logoUrl}
          alt={league.name}
          fill
          sizes="40px"
          className="object-cover"
        />
      ) : (
        <span className="font-black text-sm text-neutral-500">
          {league.name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );

  const restingInner = (
    <>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {logoBox}

        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-bold text-foreground group-hover:text-white transition-colors truncate">
              {league.name}
            </span>
            {championships.length > 0 && (
              <span
                title={`${championships.length} ${
                  championships.length === 1 ? "title" : "titles"
                } in ${league.name}`}
                className="inline-flex items-center gap-0.5 text-amber-400/90 shrink-0"
              >
                <Trophy solid aria-hidden="true" className="w-3 h-3" />
                {championships.length > 1 && (
                  <span className="text-[10px] font-mono font-bold tabular-nums">
                    ×{championships.length}
                  </span>
                )}
              </span>
            )}
            {league.isActive === false && (
              <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/75 shrink-0">
                Former
              </span>
            )}
          </div>

          {subtitleParts.length > 0 && (
            <p className="text-[11px] text-muted-foreground truncate tabular-nums">
              {subtitleParts.join(" · ")}
            </p>
          )}
        </div>
      </div>

      {/* Right Zone: Tabular Record + Form Squares (or Battle Count when unjudged) */}
      {(recordLabel || league.battlesCount > 0) && (
        <div
          data-testid="emcee-league-right-stat"
          className="shrink-0 pl-3 border-l border-border/40 flex flex-col items-end justify-center text-right"
        >
          {recordLabel ? (
            <>
              <span className="text-sm font-black font-mono text-foreground tracking-tight tabular-nums leading-tight">
                {recordLabel}
              </span>
              {recentForm.length > 0 && (
                <div
                  data-testid="emcee-league-form-squares"
                  aria-label={`Recent form in ${league.name}: ${recentForm
                    .map((f) => getOutcomeShortCode(f.outcome))
                    .join(", ")}`}
                  className="flex items-center gap-1 mt-1"
                >
                  {recentForm.map((item) => (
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
              <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground/75 mt-1 tabular-nums">
                {league.battlesCount}{" "}
                {league.battlesCount === 1 ? "Battle" : "Battles"}
              </span>
            </>
          ) : (
            <>
              <span className="text-base font-black font-mono text-foreground tracking-tight tabular-nums leading-tight">
                {league.battlesCount}
              </span>
              <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground/75 mt-0.5">
                {league.battlesCount === 1 ? "Battle" : "Battles"}
              </span>
            </>
          )}
        </div>
      )}
    </>
  );

  const cellClasses =
    "group bg-card/45 hover:bg-card p-3.5 sm:p-4 flex items-center justify-between gap-3 min-w-0 transition-colors last:odd:sm:col-span-2";

  const restingCard = league.slug ? (
    <Link
      href={`/league/${league.slug}`}
      data-testid="emcee-league-card"
      className={cellClasses}
    >
      {restingInner}
    </Link>
  ) : (
    <div data-testid="emcee-league-card" className={cellClasses}>
      {restingInner}
    </div>
  );

  if (!hasHoverDetails) {
    return restingCard;
  }

  const showSecondKpiRecord = Boolean(recordLabel);
  const showSecondKpiViews = !showSecondKpiRecord && league.totalViews > 0;
  const showViewsRowInStrip = showSecondKpiRecord && league.totalViews > 0;
  const hasVotes = league.votesFor + league.votesAgainst > 0;
  const showDetailsStrip = Boolean(
    showViewsRowInStrip || hasVotes || championships.length > 0
  );
  const canFilterBattles = Boolean(onSelectLeague && league.battlesCount > 0);
  const hasFooter = Boolean(canFilterBattles || league.slug);

  const headerMetaParts = [
    league.divisionName,
    spanLabel,
    league.isActive === false ? "Former" : null,
  ].filter(Boolean);

  return (
    <HoverCard openDelay={220} closeDelay={120}>
      <HoverCardTrigger asChild>{restingCard}</HoverCardTrigger>
      <HoverCardContent
        data-testid="emcee-league-hover-card"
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
        {/* 1. Header */}
        <div className="px-3.5 py-3 border-b border-border/40 flex items-center gap-3">
          <div className="relative w-10 h-10 shrink-0 overflow-hidden rounded-none border border-border/50 bg-neutral-900 flex items-center justify-center">
            {league.logoUrl ? (
              <Image
                src={league.logoUrl}
                alt={league.name}
                fill
                sizes="40px"
                className="object-cover"
              />
            ) : (
              <span className="font-black text-xs text-neutral-500">
                {league.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-sm font-black text-foreground tracking-tight truncate">
              {league.name}
            </span>
            {headerMetaParts.length > 0 && (
              <span className="block text-[10px] font-mono text-muted-foreground/80 mt-0.5 truncate tabular-nums">
                {headerMetaParts.join(" · ")}
              </span>
            )}
          </div>
        </div>

        {/* 2. 2-Column KPI Strip */}
        {league.battlesCount > 0 && (
          <div
            className={cn(
              "grid gap-px bg-border/40 border-b border-border/40",
              showSecondKpiRecord || showSecondKpiViews
                ? "grid-cols-2"
                : "grid-cols-1"
            )}
          >
            <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5">
              <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                Battles
              </span>
              <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                {league.battlesCount}
              </span>
              {isMultiLeague && league.sharePct !== null ? (
                <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                  {league.sharePct}% of career
                </span>
              ) : league.totalViews > 0 && !showSecondKpiViews ? (
                <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                  {formatViews(league.totalViews)} views
                </span>
              ) : null}
            </div>

            {showSecondKpiRecord ? (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Record
                </span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {recordLabel}
                </span>
                {league.winRate !== null && (
                  <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                    {league.winRate}% win rate
                    {league.unanimousWins > 0
                      ? ` · ${league.unanimousWins} unan.`
                      : ""}
                  </span>
                )}
              </div>
            ) : showSecondKpiViews ? (
              <div className="bg-neutral-950 px-3.5 py-2.5 flex flex-col gap-0.5">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Views
                </span>
                <span className="text-sm font-black font-mono text-foreground tabular-nums leading-tight">
                  {formatViews(league.totalViews)}
                </span>
                {league.avgViews > 0 && (
                  <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                    avg {formatViews(league.avgViews)}/battle
                  </span>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* 3. Recent Form + League Debut / Most Viewed */}
        {(recentForm.length > 0 || league.debutBattle || showTopBattle) && (
          <div className="px-3.5 py-2.5 border-b border-border/40 space-y-2">
            {recentForm.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75">
                  Recent Form (Last {recentForm.length})
                </span>
                <div className="flex items-center gap-1">
                  {recentForm.map((item) => (
                    <Link
                      key={item.battleId}
                      href={`/battle/${item.slug}`}
                      title={`${getOutcomeShortCode(item.outcome)} vs ${
                        item.opponentLabel
                      }${item.eventName ? ` · ${item.eventName}` : ""}${
                        item.year ? ` (${item.year})` : ""
                      }`}
                      className={cn(
                        "w-6 h-5 border rounded-none flex items-center justify-center text-[10px] font-mono font-black transition-colors",
                        getFormTileClass(item.outcome)
                      )}
                    >
                      {getOutcomeShortCode(item.outcome)}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {league.debutBattle && (
              <Link
                href={`/battle/${league.debutBattle.slug}`}
                data-testid="hover-league-debut-battle"
                className="group/item flex items-center justify-between gap-2 bg-neutral-900/70 hover:bg-neutral-900 border border-border/50 px-2.5 py-1.5 rounded-none transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70 shrink-0 w-9">
                    Debut
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-foreground group-hover/item:text-white truncate">
                      vs {league.debutBattle.opponentLabel}
                    </span>
                    {(league.debutBattle.eventName ||
                      league.debutBattle.year) && (
                      <span className="block text-[9px] font-mono text-muted-foreground/75 truncate tabular-nums">
                        {[league.debutBattle.eventName, league.debutBattle.year]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                </div>
                <ArrowUpRight
                  aria-hidden="true"
                  className="w-3 h-3 text-muted-foreground/50 group-hover/item:text-foreground shrink-0 transition-colors"
                />
              </Link>
            )}

            {showTopBattle && league.topBattle && (
              <Link
                href={`/battle/${league.topBattle.slug}`}
                data-testid="hover-league-top-battle"
                className="group/item flex items-center justify-between gap-2 bg-neutral-900/70 hover:bg-neutral-900 border border-border/50 px-2.5 py-1.5 rounded-none transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground/70 shrink-0 w-9">
                    Top
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-foreground group-hover/item:text-white truncate">
                      vs {league.topBattle.opponentLabel}
                    </span>
                    <span className="block text-[9px] font-mono text-muted-foreground/75 truncate tabular-nums">
                      {formatViews(league.topBattle.viewCount)} views
                      {league.topBattle.year
                        ? ` · ${league.topBattle.year}`
                        : ""}
                    </span>
                  </div>
                </div>
                <ArrowUpRight
                  aria-hidden="true"
                  className="w-3 h-3 text-muted-foreground/50 group-hover/item:text-foreground shrink-0 transition-colors"
                />
              </Link>
            )}
          </div>
        )}

        {/* 4. Views, Judge Votes & League Titles */}
        {showDetailsStrip && (
          <div className="px-3.5 py-2.5 border-b border-border/40 space-y-2 text-[11px]">
            {showViewsRowInStrip && (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0">
                  Views
                </span>
                <span className="font-mono text-foreground/90 tabular-nums text-right">
                  {formatViews(league.totalViews)} total
                  {league.avgViews > 0
                    ? ` · ${formatViews(league.avgViews)} avg`
                    : ""}
                </span>
              </div>
            )}

            {hasVotes && (
              <div
                data-testid="hover-league-votes"
                className="flex items-baseline justify-between gap-2"
              >
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0">
                  Votes
                </span>
                <span className="font-mono text-foreground/90 tabular-nums text-right">
                  {league.votesFor}–{league.votesAgainst}
                  {league.voteSharePct !== null
                    ? ` (${league.voteSharePct}%)`
                    : ""}
                </span>
              </div>
            )}

            {championships.length > 0 && (
              <div
                data-testid="hover-league-titles"
                className="flex items-start justify-between gap-3"
              >
                <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground/75 shrink-0 mt-1">
                  {championships.length === 1 ? "Title" : "Titles"}
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {championships.map((title) => (
                    <Link
                      key={title.tournamentId}
                      href={`/tournament/${title.slug}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-none transition-colors"
                    >
                      <Trophy
                        solid
                        aria-hidden="true"
                        className="w-2.5 h-2.5 shrink-0"
                      />
                      <span>{title.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Dual Footer Bar (seamless bg-neutral-950 match with Pulso caret) */}
        {hasFooter && (
          <div
            className={cn(
              "grid gap-px bg-border/40",
              canFilterBattles && league.slug ? "grid-cols-2" : "grid-cols-1"
            )}
          >
            {canFilterBattles && (
              <button
                type="button"
                data-testid="hover-league-filter-battles"
                onClick={() => onSelectLeague?.(league.name)}
                className="bg-neutral-950 hover:bg-neutral-900 px-3 py-2 inline-flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <span>
                  Filter {league.battlesCount}{" "}
                  {league.battlesCount === 1 ? "Battle" : "Battles"}
                </span>
              </button>
            )}
            {league.slug && (
              <Link
                href={`/league/${league.slug}`}
                data-testid="hover-league-page-link"
                className="bg-neutral-950 hover:bg-neutral-900 px-3 py-2 inline-flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>League Page</span>
                <ArrowUpRight aria-hidden="true" className="w-3 h-3 shrink-0" />
              </Link>
            )}
          </div>
        )}

        <HoverCardArrow asChild width={12} height={7}>
          <svg
            aria-hidden="true"
            data-testid="emcee-league-hover-caret"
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

export function EmceeLeaguesSection({
  leagues,
  onSelectLeague,
}: EmceeLeaguesSectionProps) {
  if (leagues.length === 0) return null;

  const isMultiLeague = leagues.length >= 2;

  return (
    <section
      data-testid="emcee-leagues-section"
      className="flex flex-col gap-3"
    >
      <div className="flex items-baseline gap-2.5">
        <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
          Leagues
        </h2>
        {leagues.length > 1 && (
          <span className="text-[10px] font-mono tabular-nums text-muted-foreground/70">
            {leagues.length}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border/40 border border-border/50 rounded-none overflow-hidden">
        {leagues.map((league) => (
          <EmceeLeagueCard
            key={league.organizationId}
            league={league}
            isMultiLeague={isMultiLeague}
            onSelectLeague={onSelectLeague}
          />
        ))}
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, SquareUser, Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { formatViews } from "@/app/battles/cards/battle-card-shared";
import type {
  EmceeBattleItem,
  EmceeOpponentStat,
  EmceePartnerStat,
} from "../types";
import {
  BattleSquareTooltip,
  BattleTooltipProvider,
  OUTCOME_STYLES,
  toContribBucket,
} from "./BattleSquareTooltip";
import { OpponentMatchupText } from "./MatchupText";
import { OutcomeBadge } from "./OutcomeBadge";

const INITIAL_VISIBLE_COUNT = 4;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatShortDate(
  effectiveDate: string | null,
  yearInt: number | null
): string | null {
  if (effectiveDate) {
    const parsed = new Date(effectiveDate.replace(" ", "T"));
    if (!Number.isNaN(parsed.getTime())) {
      return `${SHORT_MONTHS[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
    }
  }
  if (yearInt && yearInt > 0) return String(yearInt);
  return null;
}

function formatYearSpan(
  firstYear: number | null,
  lastYear: number | null
): string | null {
  if (!firstYear) return null;
  if (!lastYear || firstYear === lastYear) return String(firstYear);
  return `${firstYear}–${lastYear}`;
}

function formatRecordShort(wins: number, losses: number, draws: number): string {
  const base = `${wins}W–${losses}L`;
  return draws > 0 ? `${base}–${draws}D` : base;
}

function formatSeriesStatus(
  wins: number,
  losses: number,
  draws: number
): { label: string; tone: "win" | "loss" | "neutral" } | null {
  if (wins + losses === 0 && draws === 0) return null;
  const score = `${wins}–${losses}${draws > 0 ? `–${draws}` : ""}`;
  if (wins + losses === 0) {
    return { label: `Draw ${score}`, tone: "neutral" };
  }
  if (wins > losses) return { label: `Leads ${score}`, tone: "win" };
  if (wins < losses) return { label: `Trails ${score}`, tone: "loss" };
  return { label: `Tied ${score}`, tone: "neutral" };
}

function MeetingSquares({ battles }: { battles: EmceeBattleItem[] }) {
  if (battles.length === 0) return null;

  return (
    <div
      data-testid="relationship-battle-squares"
      className="flex items-center gap-1 shrink-0"
    >
      {battles.map((battle, idx) => {
        const bucket = toContribBucket(battle.outcome);
        const style = OUTCOME_STYLES[bucket];
        return (
          <BattleSquareTooltip key={battle.id} battle={battle} side="top">
            <Link
              href={`/battle/${battle.slug}`}
              aria-label={`Meeting ${idx + 1}: ${battle.matchupLabel}`}
              data-outcome={bucket}
              className={cn(
                "w-4 h-4 rounded-none flex items-center justify-center text-[8px] font-black leading-none hover:scale-110 hover:ring-1 hover:ring-white/80 transition-transform focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground",
                style.squareClass,
                style.squareTextClass
              )}
            >
              {style.shortCode}
            </Link>
          </BattleSquareTooltip>
        );
      })}
    </div>
  );
}

function formatPartnerFormats(formats: string[]): string | null {
  const hasNon2v2 = formats.some((f) => f.trim().toLowerCase() !== "2v2");
  return hasNon2v2 ? formats.join(", ") : null;
}

function stripPartnerFromTeammates(
  teammatesLabel: string | null,
  partnerName?: string | null
): string | null {
  if (!teammatesLabel) return null;
  if (!partnerName) return teammatesLabel;
  const target = partnerName.trim().toLowerCase();
  const remaining = teammatesLabel
    .split(/\s*\/\s*/)
    .map((m) => m.trim())
    .filter((m) => Boolean(m) && m.toLowerCase() !== target);
  return remaining.length > 0 ? remaining.join(" / ") : null;
}

function MeetingsDrawer({
  battles,
  stageName,
  showMeetingNumber,
  excludePartnerName,
  testId,
}: {
  battles: EmceeBattleItem[];
  stageName: string;
  showMeetingNumber: boolean;
  excludePartnerName?: string;
  testId: string;
}) {
  const isPartnerDrawer = Boolean(excludePartnerName);

  return (
    <div
      data-testid={testId}
      className="pb-3 pt-1 ml-0 sm:ml-[52px] border-l border-border/50 pl-3 flex flex-col divide-y divide-border/25"
    >
      {battles.map((battle, idx) => {
        const dateLabel = formatShortDate(battle.effectiveDate, battle.yearInt);
        const tournamentPart = battle.tournament
          ? [battle.tournament.name, battle.tournament.stage]
              .filter(Boolean)
              .join(" · ")
          : null;
        const formatPart = isPartnerDrawer
          ? battle.matchFormat &&
            battle.matchFormat.trim().toLowerCase() !== "2v2"
            ? battle.matchFormat
            : null
          : battle.matchFormat;
        const eventOrTournamentParts = isPartnerDrawer
          ? [tournamentPart || battle.eventName || battle.primaryLeagueName]
          : [battle.eventName || battle.primaryLeagueName, tournamentPart];
        const metaParts = [
          formatPart,
          ...eventOrTournamentParts,
          battle.viewCount > 0 ? `${formatViews(battle.viewCount)} views` : null,
        ].filter(Boolean);

        const displayedTeammates = isPartnerDrawer
          ? stripPartnerFromTeammates(
              battle.teammatesLabel,
              excludePartnerName
            )
          : battle.teammatesLabel;

        return (
          <Link
            key={battle.id}
            href={`/battle/${battle.slug}`}
            data-testid="relationship-battle-item"
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 py-2 -mr-2 pr-2 hover:bg-card/40 transition-colors"
          >
            <div className="flex items-baseline gap-2.5 min-w-0 flex-1">
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground shrink-0">
                {showMeetingNumber ? `#${idx + 1}` : null}
                {showMeetingNumber && dateLabel ? " · " : null}
                {dateLabel}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground group-hover:text-white truncate transition-colors">
                  <OpponentMatchupText
                    opponentsLabel={battle.opponentsLabel}
                    teammatesLabel={displayedTeammates}
                    billedAs={isPartnerDrawer ? null : battle.billedAs}
                    primaryStageName={stageName}
                  />
                </p>
                {metaParts.length > 0 && (
                  <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                    {metaParts.join(" · ")}
                  </p>
                )}
              </div>
            </div>

            <div className="shrink-0 sm:min-w-[58px] sm:flex sm:justify-end">
              <OutcomeBadge
                outcome={battle.outcome}
                scoreLabel={battle.scoreLabel}
              />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

interface RematchesSectionProps {
  stageName: string;
  opponents: EmceeOpponentStat[];
}

export function RematchesSection({
  stageName,
  opponents,
}: RematchesSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  if (opponents.length === 0) return null;

  const hasOverflow = opponents.length > INITIAL_VISIBLE_COUNT;
  const visible =
    hasOverflow && !showAll
      ? opponents.slice(0, INITIAL_VISIBLE_COUNT)
      : opponents;

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <BattleTooltipProvider>
      <section data-testid="emcee-rematches" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Rematches
            </h2>
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/70">
              {opponents.length}
            </span>
          </div>
          {hasOverflow && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
            >
              {showAll ? "Show fewer" : `Show all ${opponents.length}`}
            </button>
          )}
        </div>

        <div className="flex flex-col divide-y divide-border/30 border-y border-border/30">
          {visible.map((opp) => {
            const rowKey = opp.emceeId || `guest:${opp.stageName}`;
            const isExpanded = expandedKeys.has(rowKey);
            const seriesStatus = formatSeriesStatus(
              opp.wins,
              opp.losses,
              opp.draws
            );
            const showSoloSplit =
              opp.solo1v1Count > 0 &&
              opp.solo1v1Count < opp.battlesCount &&
              opp.solo1v1Wins + opp.solo1v1Losses + opp.solo1v1Draws > 0;
            const totalVotes = opp.votesFor + opp.votesAgainst;
            const yearSpan = formatYearSpan(opp.firstYear, opp.lastYear);

            const metaParts = [
              `${opp.battlesCount} battles`,
              yearSpan,
              opp.formats.length > 0 ? opp.formats.join(", ") : null,
              opp.totalViews > 0
                ? `${formatViews(opp.totalViews)} views`
                : null,
            ].filter(Boolean);

            const avatarNode = (
              <div className="relative w-10 h-10 shrink-0 overflow-hidden rounded-none border border-border bg-neutral-950 flex items-center justify-center">
                {opp.avatarUrl ? (
                  <Image
                    src={opp.avatarUrl}
                    alt={opp.stageName}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                ) : (
                  <SquareUser size={15} className="text-muted-foreground" />
                )}
              </div>
            );

            const canExpand = opp.battles.length > 0;

            return (
              <div
                key={rowKey}
                data-testid="rematch-row"
                className="flex flex-col"
              >
                <div
                  data-testid="rematch-row-header"
                  onClick={
                    canExpand
                      ? (e) => {
                          if (
                            (e.target as HTMLElement).closest("a, button")
                          ) {
                            return;
                          }
                          toggleExpanded(rowKey);
                        }
                      : undefined
                  }
                  className={cn(
                    "group/row -mx-2 px-2 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 transition-colors",
                    canExpand && "cursor-pointer hover:bg-card/60",
                    isExpanded && "bg-card/30"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {opp.slug ? (
                      <Link
                        href={`/emcee/${opp.slug}`}
                        aria-label={`View ${opp.stageName} profile`}
                        className="shrink-0 hover:opacity-90 transition-opacity"
                      >
                        {avatarNode}
                      </Link>
                    ) : (
                      avatarNode
                    )}

                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {opp.slug ? (
                          <Link
                            href={`/emcee/${opp.slug}`}
                            className="text-sm font-extrabold text-foreground hover:text-neutral-300 transition-colors truncate"
                          >
                            {opp.stageName}
                          </Link>
                        ) : (
                          <span className="text-sm font-extrabold text-foreground truncate">
                            {opp.stageName}
                          </span>
                        )}

                        {seriesStatus && (
                          <span
                            className={cn(
                              "font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums",
                              seriesStatus.tone === "win" && "text-emerald-400",
                              seriesStatus.tone === "loss" && "text-red-400",
                              seriesStatus.tone === "neutral" &&
                                "text-sky-300/90"
                            )}
                          >
                            {seriesStatus.label}
                          </span>
                        )}

                        {showSoloSplit && (
                          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            (1v1: {opp.solo1v1Wins}–{opp.solo1v1Losses}
                            {opp.solo1v1Draws > 0 ? `–${opp.solo1v1Draws}` : ""}
                            )
                          </span>
                        )}

                        {totalVotes > 0 && (
                          <span className="font-mono text-[10px] text-muted-foreground/80 tabular-nums">
                            {opp.votesFor}–{opp.votesAgainst} votes
                          </span>
                        )}

                        {opp.hasUpcoming && (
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

                      <p className="text-[11px] text-muted-foreground truncate">
                        {metaParts.join(" · ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-[52px] sm:pl-0">
                    <MeetingSquares battles={opp.battles} />

                    {canExpand && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(rowKey)}
                        aria-expanded={isExpanded}
                        aria-label={`Toggle meetings with ${opp.stageName}`}
                        className="w-7 h-7 inline-flex items-center justify-center text-muted-foreground/65 group-hover/row:text-foreground hover:text-foreground rounded-none transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                      >
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "w-3.5 h-3.5 transition-transform duration-200",
                            isExpanded && "rotate-180"
                          )}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && canExpand && (
                  <MeetingsDrawer
                    battles={opp.battles}
                    stageName={stageName}
                    showMeetingNumber={true}
                    testId="rematch-battles-list"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </BattleTooltipProvider>
  );
}

interface PartnersSectionProps {
  stageName: string;
  partners: EmceePartnerStat[];
}

export function PartnersSection({
  stageName,
  partners,
}: PartnersSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  if (partners.length === 0) return null;

  const hasOverflow = partners.length > INITIAL_VISIBLE_COUNT;
  const visible =
    hasOverflow && !showAll
      ? partners.slice(0, INITIAL_VISIBLE_COUNT)
      : partners;

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <BattleTooltipProvider>
      <section data-testid="emcee-partners" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
              Tag-Team Partners
            </h2>
            <span className="text-[10px] font-mono tabular-nums text-muted-foreground/70">
              {partners.length}
            </span>
          </div>
          {hasOverflow && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
            >
              {showAll ? "Show fewer" : `Show all ${partners.length}`}
            </button>
          )}
        </div>

        <div className="flex flex-col divide-y divide-border/30 border-y border-border/30">
          {visible.map((partner) => {
            const rowKey = partner.emceeId || `guest:${partner.stageName}`;
            const isExpanded = expandedKeys.has(rowKey);
            const hasRecord =
              partner.wins + partner.losses + partner.draws > 0;
            const totalVotes = partner.votesFor + partner.votesAgainst;
            const yearSpan = formatYearSpan(
              partner.firstYear,
              partner.lastYear
            );

            const partnerFormatLabel = formatPartnerFormats(partner.formats);
            const metaParts = [
              `${partner.battlesCount} ${partner.battlesCount === 1 ? "battle" : "battles"}`,
              yearSpan,
              partnerFormatLabel,
              partner.totalViews > 0
                ? `${formatViews(partner.totalViews)} views`
                : null,
            ].filter(Boolean);

            const avatarNode = (
              <div className="relative w-10 h-10 shrink-0 overflow-hidden rounded-none border border-border bg-neutral-950 flex items-center justify-center">
                {partner.avatarUrl ? (
                  <Image
                    src={partner.avatarUrl}
                    alt={partner.stageName}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                ) : (
                  <SquareUser size={15} className="text-muted-foreground" />
                )}
              </div>
            );

            const canExpand = partner.battles.length > 0;

            return (
              <div
                key={rowKey}
                data-testid="partner-row"
                className="flex flex-col"
              >
                <div
                  data-testid="partner-row-header"
                  onClick={
                    canExpand
                      ? (e) => {
                          if (
                            (e.target as HTMLElement).closest("a, button")
                          ) {
                            return;
                          }
                          toggleExpanded(rowKey);
                        }
                      : undefined
                  }
                  className={cn(
                    "group/row -mx-2 px-2 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 transition-colors",
                    canExpand && "cursor-pointer hover:bg-card/60",
                    isExpanded && "bg-card/30"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {partner.slug ? (
                      <Link
                        href={`/emcee/${partner.slug}`}
                        aria-label={`View ${partner.stageName} profile`}
                        className="shrink-0 hover:opacity-90 transition-opacity"
                      >
                        {avatarNode}
                      </Link>
                    ) : (
                      avatarNode
                    )}

                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {partner.slug ? (
                          <Link
                            href={`/emcee/${partner.slug}`}
                            className="text-sm font-extrabold text-foreground hover:text-neutral-300 transition-colors truncate"
                          >
                            {partner.stageName}
                          </Link>
                        ) : (
                          <span className="text-sm font-extrabold text-foreground truncate">
                            {partner.stageName}
                          </span>
                        )}

                        {hasRecord && (
                          <span className="font-mono text-[10px] font-bold text-foreground/90 tabular-nums">
                            {formatRecordShort(
                              partner.wins,
                              partner.losses,
                              partner.draws
                            )}
                            {partner.winRate !== null && (
                              <span
                                className={cn(
                                  "ml-1",
                                  partner.winRate >= 50
                                    ? "text-emerald-400"
                                    : "text-red-400"
                                )}
                              >
                                ({partner.winRate}%)
                              </span>
                            )}
                          </span>
                        )}

                        {totalVotes > 0 && (
                          <span className="font-mono text-[10px] text-muted-foreground/80 tabular-nums">
                            {partner.votesFor}–{partner.votesAgainst} votes
                          </span>
                        )}

                        {partner.hasUpcoming && (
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

                      {partner.championshipsTogether.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          {partner.championshipsTogether.map((champ) => (
                            <Link
                              key={champ.tournamentId}
                              href={`/tournament/${champ.slug}`}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400/90 hover:text-amber-300 transition-colors"
                            >
                              <Trophy
                                solid
                                aria-hidden="true"
                                className="w-3 h-3 shrink-0"
                              />
                              <span>{champ.name}</span>
                            </Link>
                          ))}
                        </div>
                      )}

                      <p className="text-[11px] text-muted-foreground truncate">
                        {metaParts.join(" · ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-[52px] sm:pl-0">
                    <MeetingSquares battles={partner.battles} />

                    {canExpand && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(rowKey)}
                        aria-expanded={isExpanded}
                        aria-label={`Toggle battles with ${partner.stageName}`}
                        className="w-7 h-7 inline-flex items-center justify-center text-muted-foreground/65 group-hover/row:text-foreground hover:text-foreground rounded-none transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground"
                      >
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "w-3.5 h-3.5 transition-transform duration-200",
                            isExpanded && "rotate-180"
                          )}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && canExpand && (
                  <MeetingsDrawer
                    battles={partner.battles}
                    stageName={stageName}
                    showMeetingNumber={false}
                    excludePartnerName={partner.stageName}
                    testId="partner-battles-list"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </BattleTooltipProvider>
  );
}
